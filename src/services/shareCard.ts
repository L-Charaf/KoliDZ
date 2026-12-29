import QRCode from 'qrcode';
import { APP_CONFIG } from '../config/app.config';
import { formatDaysOnWay, getDaysSince, isRTL, Language, TranslationDict } from '../i18n';
import { JourneyStage, Parcel } from '../types/parcel';

const STAGE_ORDER: JourneyStage[] = ['china', 'transit', 'algeria', 'delivered'];

/**
 * Generates an offline QR code PNG data URL for a parcel tracking code.
 */
export async function generateTrackingQrDataUrl(trackingNumber: string): Promise<string> {
  return QRCode.toDataURL(trackingNumber, {
    width: 360,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'M',
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Renders a crisp high-resolution shareable parcel card PNG entirely on device.
 */
export async function renderParcelShareCardDataUrl(
  parcel: Parcel,
  lang: Language,
  t: TranslationDict,
  accentHex = '#0d9488'
): Promise<string> {
  const w = 1080;
  const h = 620;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready.catch(() => {}),
      new Promise<void>((resolve) => setTimeout(resolve, 600)),
    ]);
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const rtl = isRTL(lang);
  ctx.direction = rtl ? 'rtl' : 'ltr';

  // Rich slate gradient background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#070b11');
  bg.addColorStop(1, '#0e1b29');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Accent radial glow
  const glow = ctx.createRadialGradient(w * 0.2, h * 0.1, 20, w * 0.2, h * 0.1, 520);
  glow.addColorStop(0, `${accentHex}55`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Glass card frame
  drawRoundedRect(ctx, 48, 48, w - 96, h - 96, 36);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const textX = rtl ? w - 96 : 96;
  ctx.textAlign = rtl ? 'right' : 'left';

  // Embedded scannable QR code in the top outer corner
  const qrSize = 148;
  const qrX = rtl ? 96 : w - 96 - qrSize;
  const qrY = 96;
  try {
    const qrDataUrl = await generateTrackingQrDataUrl(parcel.trackingNumber);
    const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = qrDataUrl;
    });
    drawRoundedRect(ctx, qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
  } catch {
    // Keep rendering card cleanly if QR fails
  }

  // Brand wordmark
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 34px "Cairo", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(t.brand, textX, 126);

  // Parcel name (clamped cleanly so it never collides with QR box)
  const displayName = parcel.name;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px "Cairo", "Plus Jakarta Sans", sans-serif';
  const trimmedName = displayName.length > 26 ? `${displayName.slice(0, 25)}…` : displayName;
  ctx.fillText(trimmedName, textX, 200);

  // Tracking number (always LTR monospace)
  ctx.save();
  ctx.direction = 'ltr';
  ctx.textAlign = rtl ? 'right' : 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText(parcel.trackingNumber, textX, 254);
  ctx.restore();

  // Status + days on way
  const statusInfo = t.statuses[parcel.statusKey];
  const days = getDaysSince(parcel.orderDate);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 30px "Cairo", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${statusInfo.label}  ·  ${formatDaysOnWay(days, lang)}`, textX, 326);

  // Journey progress rail
  const railX = 96;
  const railW = w - 192;
  const railY = 408;
  const activeIdx = STAGE_ORDER.indexOf(parcel.stage);
  const ratio = activeIdx / (STAGE_ORDER.length - 1);

  drawRoundedRect(ctx, railX, railY, railW, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();

  const fillW = Math.max(40, railW * ratio);
  const fillX = rtl ? railX + railW - fillW : railX;
  drawRoundedRect(ctx, fillX, railY, fillW, 14, 7);
  ctx.fillStyle = accentHex;
  ctx.fill();

  // Stage labels
  ctx.font = '600 24px "Cairo", "Plus Jakarta Sans", sans-serif';
  STAGE_ORDER.forEach((st, idx) => {
    const frac = idx / (STAGE_ORDER.length - 1);
    const pos = rtl ? railX + railW - railW * frac : railX + railW * frac;
    ctx.textAlign = idx === 0 ? (rtl ? 'right' : 'left') : idx === 3 ? (rtl ? 'left' : 'right') : 'center';
    ctx.fillStyle = idx <= activeIdx ? '#f8fafc' : '#64748b';
    ctx.fillText(t.stages[st], pos, railY + 54);
  });

  // Credit footer
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(APP_CONFIG.credit, 96, h - 84);

  return canvas.toDataURL('image/png');
}

export async function downloadDataUrl(dataUrl: string, filename: string): Promise<void> {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
