import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, Package, ShieldAlert } from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { isParcelStale } from '../../hooks/useParcels';
import {
  formatDaysCount,
  formatDaysOnWay,
  formatNoUpdateAlert,
  formatRelativeDay,
  getDaysSince,
  Language,
  TranslationDict,
} from '../../i18n';
import { triggerHaptic } from '../../services/haptics';
import { Parcel } from '../../types/parcel';
import { JourneyTimeline } from './JourneyTimeline';

interface ParcelCardProps {
  parcel: Parcel;
  lang: Language;
  t: TranslationDict;
  staleAlertDays: number;
  reducedMotion: boolean;
  onSelect: (parcel: Parcel) => void;
}

export function extractLocalTrackingInfo(parcel: Parcel): {
  activeCode: string;
  originalCode: string | null;
  localCarrier: 'EMS' | 'Algérie Poste' | null;
} {
  let nextCode = parcel.nextTrackingNumber?.trim().toUpperCase() || '';

  if (!nextCode) {
    const matchInCarrier = parcel.carrierName?.match(/\(([A-Z0-9]{10,20})\)/i);
    if (matchInCarrier) {
      nextCode = matchInCarrier[1].toUpperCase();
    } else {
      for (const ev of parcel.events || []) {
        const m = ev.rawDescription?.match(/\b([A-Z]{2}\d{9}[A-Z]{2})\b/i);
        if (m && m[1].toUpperCase() !== parcel.trackingNumber.toUpperCase()) {
          nextCode = m[1].toUpperCase();
          break;
        }
      }
    }
  }

  const mainUpper = parcel.trackingNumber.trim().toUpperCase();

  // Case 1: Secondary tracking number exists (e.g. AP... -> EY...DZ or EV...DZ or RB...SG)
  if (nextCode && nextCode !== mainUpper) {
    const isEms = /^E[A-Z]\d{9}DZ$/.test(nextCode);
    return {
      activeCode: nextCode,
      originalCode: parcel.trackingNumber,
      localCarrier: isEms ? 'EMS' : 'Algérie Poste',
    };
  }

  // Case 2: Main tracking number is a standard UPU 13-character postal code (e.g. EV...DZ, RB...SG, UX...CN)
  if (/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(mainUpper)) {
    const isEms = /^E[A-Z]\d{9}DZ$/.test(mainUpper);
    return {
      activeCode: mainUpper,
      originalCode: null,
      localCarrier: isEms ? 'EMS' : 'Algérie Poste',
    };
  }

  // Case 3: Carrier name explicitly mentions Algeria Post / EMS
  const carrierLower = (parcel.carrierName || '').toLowerCase();
  if (carrierLower.includes('ems')) {
    return { activeCode: parcel.trackingNumber, originalCode: null, localCarrier: 'EMS' };
  }
  if (
    carrierLower.includes('algerie') ||
    carrierLower.includes('algérie') ||
    carrierLower.includes('poste') ||
    carrierLower.includes('بريد')
  ) {
    return { activeCode: parcel.trackingNumber, originalCode: null, localCarrier: 'Algérie Poste' };
  }

  return { activeCode: parcel.trackingNumber, originalCode: null, localCarrier: null };
}

export const CarrierLogoBadge: React.FC<{ carrier: 'EMS' | 'Algérie Poste' }> = ({ carrier }) => {
  if (carrier === 'EMS') {
    return (
      <span
        title="EMS Champion Post Algeria"
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-gradient-to-r from-orange-500/15 to-blue-600/15 border border-orange-500/35 shrink-0"
      >
        <svg viewBox="0 0 36 16" className="w-6 h-3 shrink-0" aria-hidden="true">
          <path d="M1 3h11l-2 2.5H1V3zm2 4h10l-2 2.5H3V7zm2 4h9l-2 2.5H5V11z" fill="#F97316" />
          <path d="M15 3l6 5-6 5v-3.2L17.5 8 15 6.2V3z" fill="#2563EB" />
          <path d="M22 3l6 5-6 5v-3.2L24.5 8 22 6.2V3z" fill="#F97316" />
        </svg>
        <span className="text-[10px] font-black italic tracking-wider text-orange-600 dark:text-orange-400">
          EMS
        </span>
      </span>
    );
  }
  return (
    <span
      title="Algérie Poste"
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-500/40 shrink-0"
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="10.5" fill="#FACC15" stroke="#1E3A8A" strokeWidth="1.8" />
        <path
          d="M6.5 13.5L13 8.5v3.2h4.5v3.6H13v3.2l-6.5-5z"
          fill="#1E3A8A"
        />
        <path d="M15.5 7.5l2.5 2-2.5 2V7.5z" fill="#1E3A8A" />
      </svg>
      <span className="text-[10px] font-extrabold text-blue-900 dark:text-amber-300">
        Algérie Poste
      </span>
    </span>
  );
};

export const ParcelCard: React.FC<ParcelCardProps> = ({
  parcel,
  lang,
  t,
  staleAlertDays,
  reducedMotion,
  onSelect,
}) => {
  const [imgError, setImgError] = useState(false);
  const [copied, setCopied] = useState(false);

  const daysOnWay = getDaysSince(parcel.orderDate);
  const daysSinceUpdate = getDaysSince(parcel.lastUpdated);
  const isStale = isParcelStale(parcel, staleAlertDays);
  const statusInfo = t.statuses[parcel.statusKey];
  const isDelivered = parcel.statusKey === 'delivered';
  const displayName = parcel.name;

  const { activeCode, originalCode, localCarrier } = extractLocalTrackingInfo(parcel);

  const protectionRemaining =
    APP_CONFIG.features.buyerProtectionTimer &&
    !isDelivered &&
    typeof parcel.protectionDays === 'number' &&
    parcel.protectionDays > 0
      ? parcel.protectionDays - daysOnWay
      : null;
  const showProtectionAlert = protectionRemaining !== null && protectionRemaining <= 10;

  const storeLabel =
    parcel.store === 'aliexpress'
      ? 'AliExpress'
      : parcel.store === 'temu'
      ? 'Temu'
      : t.filters.other;

  const protectionLabel =
    protectionRemaining === null
      ? ''
      : protectionRemaining <= 0
      ? lang === 'ar'
        ? 'انتهت حماية المشتري'
        : lang === 'fr'
        ? 'Protection acheteur expirée'
        : 'Buyer protection expired'
      : lang === 'ar'
      ? `حماية المشتري: متبقي ${formatDaysCount(protectionRemaining, 'ar', 'nominative')}`
      : lang === 'fr'
      ? `Protection : ${formatDaysCount(protectionRemaining, 'fr')} ${protectionRemaining === 1 ? 'restant' : 'restants'}`
      : `Protection: ${formatDaysCount(protectionRemaining, 'en')} left`;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(activeCode).catch(() => {});
    setCopied(true);
    triggerHaptic('light', !reducedMotion);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <article
      onClick={() => onSelect(parcel)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(parcel);
        }
      }}
      role="button"
      tabIndex={0}
      className="group glass-panel rounded-3xl p-4 sm:p-5 text-start transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--accent)]/40 focus-visible:border-[var(--accent)] cursor-pointer flex flex-col gap-4 animate-card-in"
    >
      {/* Top row: photo + main info */}
      <div className="flex items-start gap-3.5 min-w-0">
        {parcel.photoUrl && !imgError ? (
          <img
            src={parcel.photoUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            loading="lazy"
            className="w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-2xl object-cover bg-slate-200/70 dark:bg-slate-800/70 shrink-0"
          />
        ) : (
          <div className="w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-2xl bg-gradient-to-br from-[var(--accent-soft)] to-sky-500/10 flex items-center justify-center text-[var(--accent)] shrink-0">
            <Package className="w-7 h-7" />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-1">
          {/* Unboxed typographic metadata line */}
          <div className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-300">{storeLabel}</span>
            {localCarrier && (
              <>
                <span aria-hidden="true">·</span>
                <CarrierLogoBadge carrier={localCarrier} />
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {formatDaysOnWay(daysOnWay, lang)}
            </span>
          </div>

          <h3
            dir="auto"
            className="text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-[var(--accent)] transition-colors [unicode-bidi:plaintext]"
          >
            {displayName}
          </h3>

          {/* Active tracking number (new DZ code takes main spot) + copy affordance */}
          <div className="space-y-0.5 pt-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`font-mono text-xs tabular-nums truncate ${
                  originalCode
                    ? 'font-bold text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
                dir="ltr"
              >
                {activeCode}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                aria-label={t.card.copyNumber}
                title={copied ? t.card.copied : t.card.copyNumber}
                className="min-w-[26px] min-h-[26px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[var(--accent)] hover:bg-[var(--accent-soft)] transition shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            {originalCode && (
              <div className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums truncate" dir="ltr">
                {originalCode}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact animated journey bar */}
      <JourneyTimeline stage={parcel.stage} t={t} compact />

      {/* Bottom line: explicit status label + stale alert or last update date */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/70 text-xs">
        <span
          className={`font-bold ${
            isDelivered
              ? 'text-emerald-600 dark:text-emerald-400'
              : isStale
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-[var(--accent)]'
          }`}
        >
          {statusInfo.label}
        </span>

        {isStale ? (
          <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            {formatNoUpdateAlert(daysSinceUpdate, lang)}
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            {formatRelativeDay(parcel.lastUpdated, lang, t)}
          </span>
        )}
      </div>

      {showProtectionAlert && (
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400 -mt-2 tabular-nums">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>{protectionLabel}</span>
        </div>
      )}

      {/* Unboxed tags metadata if any */}
      {parcel.tags.length > 0 && (
        <div dir="auto" className="text-[11px] text-slate-500 dark:text-slate-400 -mt-2 truncate [unicode-bidi:plaintext]">
          {parcel.tags.join(' · ')}
        </div>
      )}
    </article>
  );
};
