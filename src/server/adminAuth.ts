import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { getMeta, insertMetaOnce, checkDatabaseHealth } from './db.js';

const ADMIN_META_KEY = 'admin_passcode_hash';
// Ephemeral fallback secret keeps tokens safe without hardcoded literals.
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_REVOKED_JTIS = 5_000;

// In-memory revocation list for logged-out Bearer tokens (auto-pruned by expiry).
const revokedTokens = new Map<string, number>();

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(jti);
  }
}

function scryptAsync(passcode: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(passcode, salt, 32, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });
}

async function hashPasscode(passcode: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(passcode, salt);
  return `${salt}:${derived.toString('hex')}`;
}

async function verifyScryptHash(passcode: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = await scryptAsync(passcode, salt);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

export async function getAdminAuthStatus(): Promise<{
  configured: boolean;
  needsSetup: boolean;
  envOverride: boolean;
}> {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return { configured: true, needsSetup: false, envOverride: true };
  }

  // In production, /api/admin/setup is disabled: admin access requires ADMIN_PASSCODE.
  if (isProductionEnv()) {
    return { configured: false, needsSetup: false, envOverride: false };
  }

  const dbStatus = await checkDatabaseHealth();
  if (dbStatus !== 'connected') {
    return { configured: false, needsSetup: false, envOverride: false };
  }

  try {
    const hash = await getMeta(ADMIN_META_KEY);
    return {
      configured: Boolean(hash),
      needsSetup: !hash,
      envOverride: false,
    };
  } catch {
    return { configured: false, needsSetup: false, envOverride: false };
  }
}

export async function claimInitialAdminPasscode(passcode: string): Promise<boolean> {
  if (isProductionEnv()) return false;
  if (process.env.ADMIN_PASSCODE?.trim()) return false;
  if (typeof passcode !== 'string') return false;
  const trimmed = passcode.trim();
  if (trimmed.length < 8 || trimmed.length > 128) return false;
  try {
    const hash = await hashPasscode(trimmed);
    return await insertMetaOnce(ADMIN_META_KEY, hash);
  } catch {
    return false;
  }
}

export async function verifyAdminPasscode(passcode: string): Promise<boolean> {
  if (!passcode || typeof passcode !== 'string' || passcode.length > 256) return false;

  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return safeCompareStrings(passcode, envPass);
  }

  // In production, never fall back to a database-stored passcode.
  if (isProductionEnv()) {
    return false;
  }

  try {
    const hash = await getMeta(ADMIN_META_KEY);
    if (!hash) return false;
    return await verifyScryptHash(passcode, hash);
  } catch {
    return false;
  }
}

export function issueAdminToken(): string {
  const exp = Date.now() + TOKEN_TTL_MS;
  const jti = crypto.randomBytes(16).toString('hex');
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp, jti })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function decodeVerifiedToken(token: string): { role: string; exp: number; jti?: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (!safeCompareStrings(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
      jti?: string;
    };
    if (parsed.role !== 'admin' || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    if (parsed.jti && revokedTokens.has(parsed.jti)) {
      return null;
    }
    return { role: parsed.role, exp: parsed.exp, jti: parsed.jti };
  } catch {
    return null;
  }
}

export function verifyAdminToken(token: string): boolean {
  return decodeVerifiedToken(token) !== null;
}

export function revokeAdminToken(token: string): void {
  const parsed = decodeVerifiedToken(token);
  if (!parsed?.jti) return;
  pruneRevokedTokens();
  if (revokedTokens.size >= MAX_REVOKED_JTIS) {
    const oldest = revokedTokens.keys().next().value;
    if (oldest) revokedTokens.delete(oldest);
  }
  revokedTokens.set(parsed.jti, parsed.exp);
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  return match ? match[1].trim() : null;
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  next();
}
