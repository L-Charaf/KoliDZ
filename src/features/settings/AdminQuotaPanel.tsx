import React, { useEffect, useState } from 'react';
import { Lock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { Language } from '../../i18n';

interface AdminStatus {
  configured: boolean;
  needsSetup: boolean;
  envOverride: boolean;
}

interface QuotaData {
  monthKey: string;
  requestsUsed: number;
  monthlyLimit: number;
  remaining: number;
  cachedTrackings: number;
  pushSubscribers: number;
  database: string;
  liveTrackingEnabled: boolean;
  pushEnabled: boolean;
}

export const AdminQuotaPanel: React.FC<{ lang: Language }> = ({ lang }) => {
  const [status, setStatus] = useState<AdminStatus | null>(null);
  // Session Bearer token lives ONLY in React memory (never localStorage).
  const [token, setToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [quota, setQuota] = useState<QuotaData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const labels = {
    ar: {
      title: 'لوحة حصة التتبع (للمشرف)',
      disabled: 'تتفعّل هذه اللوحة بعد تعيين ADMIN_PASSCODE أو ربط DATABASE_URL على الخادم.',
      setupHint: 'أول تشغيل: اختر كلمة مرور مشرف (8 أحرف على الأقل) لحماية عرض الحصة.',
      enterPass: 'كلمة مرور المشرف',
      login: 'دخول',
      setup: 'تعيين كلمة المرور',
      logout: 'تسجيل خروج',
      remaining: 'الحصة المتبقية',
      used: 'المستخدم هذا الشهر',
      cached: 'أرقام محفوظة بالكاش',
      pushSubs: 'مشتركو الإشعارات',
      invalid: 'كلمة المرور غير صحيحة.',
      setupError: 'تعذر تعيين كلمة المرور.',
    },
    fr: {
      title: 'Quota de suivi (Admin)',
      disabled: 'Activez ce panneau en configurant ADMIN_PASSCODE ou DATABASE_URL sur le serveur.',
      setupHint: 'Premier lancement : choisissez un mot de passe admin (8 caractères minimum).',
      enterPass: 'Mot de passe admin',
      login: 'Connexion',
      setup: 'Définir le mot de passe',
      logout: 'Déconnexion',
      remaining: 'Quota restant',
      used: 'Utilisé ce mois',
      cached: 'Numéros en cache',
      pushSubs: 'Abonnés push',
      invalid: 'Mot de passe invalide.',
      setupError: 'Impossible de définir le mot de passe.',
    },
    en: {
      title: 'Tracking Quota (Admin)',
      disabled: 'This panel activates once ADMIN_PASSCODE or DATABASE_URL is configured on the server.',
      setupHint: 'First-run setup: choose an admin passcode (min 8 characters) to protect quota stats.',
      enterPass: 'Admin passcode',
      login: 'Sign in',
      setup: 'Set passcode',
      logout: 'Sign out',
      remaining: 'Remaining quota',
      used: 'Used this month',
      cached: 'Cached trackings',
      pushSubs: 'Push subscribers',
      invalid: 'Invalid passcode.',
      setupError: 'Could not save passcode.',
    },
  }[lang];

  useEffect(() => {
    fetch('/api/admin/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AdminStatus | null) => d && setStatus(d))
      .catch(() => setStatus({ configured: false, needsSetup: false, envOverride: false }));
  }, []);

  const fetchQuota = async (authToken: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/quota', {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setToken(null);
        setQuota(null);
        return;
      }
      if (res.ok) {
        setQuota((await res.json()) as QuotaData);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !passcode.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const endpoint = status?.needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      if (!res.ok) {
        setError(status?.needsSetup ? labels.setupError : labels.invalid);
        return;
      }
      const data = (await res.json()) as { token?: string };
      if (data.token) {
        setToken(data.token);
        setPasscode('');
        setStatus((prev) => (prev ? { ...prev, configured: true, needsSetup: false } : prev));
        fetchQuota(data.token);
      }
    } catch {
      setError(status?.needsSetup ? labels.setupError : labels.invalid);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    const activeToken = token;
    setToken(null);
    setQuota(null);
    if (activeToken) {
      fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${activeToken}` },
      }).catch(() => {});
    }
  };

  if (!status || (!status.configured && !status.needsSetup)) {
    return null;
  }

  return (
    <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {token ? (
            <ShieldCheck className="w-5 h-5 text-[var(--accent)]" />
          ) : (
            <Lock className="w-5 h-5 text-slate-400" />
          )}
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{labels.title}</h2>
        </div>

        {token && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fetchQuota(token)}
              disabled={loading}
              className="p-2 rounded-xl text-slate-500 hover:text-[var(--accent)] cursor-pointer"
              aria-label="Refresh quota"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-rose-500 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {labels.logout}
            </button>
          </div>
        )}
      </div>

      {!token ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          {status.needsSetup && (
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{labels.setupHint}</p>
          )}
          <div className="flex gap-2">
            <input
              type="password"
              maxLength={256}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={labels.enterPass}
              className="flex-1 h-10 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={loading}
              className="h-10 px-4 rounded-xl bg-[var(--accent)] text-white text-xs font-bold whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              {status.needsSetup ? labels.setup : labels.login}
            </button>
          </div>
          {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
        </form>
      ) : quota ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 p-3">
            <div className="text-xl font-extrabold tabular-nums text-[var(--accent)]">{quota.remaining}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">{labels.remaining}</div>
          </div>
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 p-3">
            <div className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {quota.requestsUsed}/{quota.monthlyLimit}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{labels.used}</div>
          </div>
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 p-3">
            <div className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {quota.cachedTrackings}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{labels.cached}</div>
          </div>
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 p-3">
            <div className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {quota.pushSubscribers}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{labels.pushSubs}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
