import React, { lazy, Suspense, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Info,
  MessageSquareText,
  Package,
  RefreshCw,
  Share2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { isParcelStale } from '../../hooks/useParcels';
import {
  formatDateTime,
  formatDaysCount,
  formatDaysOnWay,
  formatNoUpdateAlert,
  formatShortDate,
  getDaysSince,
  Language,
  TranslationDict,
} from '../../i18n';
import { downloadParcelReminderIcs } from '../../services/calendar';
import { triggerHaptic } from '../../services/haptics';
import { subscribeParcelPush, unsubscribeParcelPush } from '../../services/pushClient';
import { AccentId, Parcel } from '../../types/parcel';
import { JourneyTimeline } from './JourneyTimeline';
import { CarrierLogoBadge, extractLocalTrackingInfo } from './ParcelCard';

const ShareParcelModal = lazy(() =>
  import('./ShareParcelModal').then((m) => ({ default: m.ShareParcelModal }))
);
const TemplatesModal = lazy(() =>
  import('./TemplatesModal').then((m) => ({ default: m.TemplatesModal }))
);

interface ParcelDetailSheetProps {
  parcel: Parcel;
  lang: Language;
  t: TranslationDict;
  accent: AccentId;
  staleAlertDays: number;
  reducedMotion: boolean;
  pushAvailable: boolean;
  liveTrackingAvailable?: boolean;
  onRefreshOne?: (id: string) => Promise<{ updated: boolean; quotaExceeded?: boolean; delivered?: boolean }>;
  onClose: () => void;
  onUpdate: (
    id: string,
    patch: Partial<Pick<Parcel, 'name' | 'tags' | 'notes' | 'protectionDays' | 'pushEnabled'>>
  ) => void;
  onMarkDelivered: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onDelete: (id: string) => void;
  onToast?: (msg: string) => void;
}

export const ParcelDetailSheet: React.FC<ParcelDetailSheetProps> = ({
  parcel,
  lang,
  t,
  accent,
  staleAlertDays,
  reducedMotion,
  pushAvailable,
  liveTrackingAvailable = false,
  onRefreshOne,
  onClose,
  onUpdate,
  onMarkDelivered,
  onToggleArchive,
  onDelete,
  onToast,
}) => {
  const [imgError, setImgError] = useState(false);
  const [copiedActive, setCopiedActive] = useState(false);
  const [copiedOriginal, setCopiedOriginal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [quotaNotice, setQuotaNotice] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [refreshingOne, setRefreshingOne] = useState(false);
  const pushLoadingRef = useRef(false);
  const refreshingOneRef = useRef(false);

  useEscapeKey(onClose, !showShare && !showTemplates);

  const displayName = parcel.name;
  const displayNotes = parcel.notes;
  const [editName, setEditName] = useState(displayName);
  const [editTags, setEditTags] = useState(parcel.tags.join(', '));
  const [editNotes, setEditNotes] = useState(displayNotes);
  const [editProtection, setEditProtection] = useState(String(parcel.protectionDays ?? 60));

  const statusInfo = t.statuses[parcel.statusKey];
  const daysOnWay = getDaysSince(parcel.orderDate);
  const daysSinceUpdate = getDaysSince(parcel.lastUpdated);
  const isStale = isParcelStale(parcel, staleAlertDays);
  const isDelivered = parcel.statusKey === 'delivered';

  const { activeCode, originalCode, localCarrier } = extractLocalTrackingInfo(parcel);

  const cleanCarrierDisplay = React.useMemo(() => {
    const raw = (parcel.carrierName || '').replace(/LATESTTRACKINGNUMBER\s*:\s*/gi, '').trim();
    if (localCarrier) {
      const base = raw.split('➔')[0]?.trim() || 'Cainiao';
      return `${base} ➔ ${localCarrier}`;
    }
    return raw;
  }, [parcel.carrierName, localCarrier]);

  const protectionDays = parcel.protectionDays;
  const protectionRemaining =
    typeof protectionDays === 'number' && protectionDays > 0 ? protectionDays - daysOnWay : null;

  const powerLabels = {
    ar: {
      protectionTitle: 'حماية المشتري',
      protectionLeft: (d: number) => `متبقي ${formatDaysCount(d, 'ar', 'nominative')}`,
      protectionExpired: 'انتهت مدة حماية المشتري',
      protectionInput: 'مدة الحماية (أيام)',
      calendarBtn: 'تذكير .ics',
      calendarSaved: 'تم تنزيل تذكير التقويم',
      shareBtn: 'مشاركة / QR',
      templatesBtn: 'قوالب رسائل',
      pushBtn: 'تنبيه فوري',
      pushActive: 'التنبيه مفعّل',
      pushUnavailable: 'الإشعارات غير مفعّلة على الخادم بعد',
      pushEnabledToast: 'تم تفعيل تنبيهات تغير الحالة',
      pushDisabledToast: 'تم إيقاف تنبيهات هذا الطرد',
      pushFailedToast: 'تعذر تفعيل الإشعارات',
      refreshBtn: 'تحديث الآن',
      refreshUpdated: 'تم تحديث حالة الطرد',
      refreshNoChange: 'لا توجد تحديثات جديدة حالياً',
    },
    fr: {
      protectionTitle: 'Protection acheteur',
      protectionLeft: (d: number) => `${formatDaysCount(d, 'fr')} ${d === 1 ? 'restant' : 'restants'}`,
      protectionExpired: 'Protection acheteur expirée',
      protectionInput: 'Durée (jours)',
      calendarBtn: 'Rappel .ics',
      calendarSaved: 'Rappel calendrier téléchargé',
      shareBtn: 'Partager / QR',
      templatesBtn: 'Modèles',
      pushBtn: 'Alerte push',
      pushActive: 'Alerte active',
      pushUnavailable: 'Notifications non configurées sur le serveur',
      pushEnabledToast: 'Alertes push activées',
      pushDisabledToast: 'Alertes push désactivées',
      pushFailedToast: 'Impossible d’activer les notifications',
      refreshBtn: 'Actualiser',
      refreshUpdated: 'Statut du colis mis à jour',
      refreshNoChange: 'Aucune nouvelle mise à jour',
    },
    en: {
      protectionTitle: 'Buyer protection',
      protectionLeft: (d: number) => `${formatDaysCount(d, 'en')} left`,
      protectionExpired: 'Buyer protection expired',
      protectionInput: 'Protection (days)',
      calendarBtn: 'Reminder .ics',
      calendarSaved: 'Calendar reminder downloaded',
      shareBtn: 'Share / QR',
      templatesBtn: 'Templates',
      pushBtn: 'Push alert',
      pushActive: 'Alert enabled',
      pushUnavailable: 'Push notifications are not configured on server',
      pushEnabledToast: 'Push status alerts enabled',
      pushDisabledToast: 'Push alerts disabled for this parcel',
      pushFailedToast: 'Could not enable push notifications',
      refreshBtn: 'Refresh',
      refreshUpdated: 'Parcel status updated',
      refreshNoChange: 'No new tracking updates yet',
    },
  }[lang];

  const handleCopyActive = () => {
    navigator.clipboard?.writeText(activeCode).catch(() => {});
    setCopiedActive(true);
    triggerHaptic('light', !reducedMotion);
    setTimeout(() => setCopiedActive(false), 1600);
  };

  const handleCopyOriginal = () => {
    if (!originalCode) return;
    navigator.clipboard?.writeText(originalCode).catch(() => {});
    setCopiedOriginal(true);
    triggerHaptic('light', !reducedMotion);
    setTimeout(() => setCopiedOriginal(false), 1600);
  };

  const handleSaveEdit = () => {
    if (!editName.trim()) return;
    const protNum = Number(editProtection);
    onUpdate(parcel.id, {
      name: editName.trim(),
      tags: editTags
        .split(/[,،]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5),
      notes: editNotes.trim(),
      protectionDays:
        Number.isFinite(protNum) && protNum > 0 && protNum <= 180 ? Math.floor(protNum) : undefined,
    });
    setEditing(false);
  };

  const handleDownloadIcs = () => {
    const offset =
      typeof protectionDays === 'number' && protectionDays > 5
        ? protectionDays - 5
        : Math.max(10, daysOnWay + 5);
    downloadParcelReminderIcs(parcel, lang, offset, protectionDays ? 'protection' : 'check');
    onToast?.(powerLabels.calendarSaved);
  };

  const handleTogglePush = async () => {
    if (pushLoadingRef.current) return;
    if (parcel.pushEnabled) {
      pushLoadingRef.current = true;
      setPushLoading(true);
      try {
        await unsubscribeParcelPush();
        onUpdate(parcel.id, { pushEnabled: false });
        onToast?.(powerLabels.pushDisabledToast);
      } finally {
        pushLoadingRef.current = false;
        setPushLoading(false);
      }
      return;
    }
    if (!pushAvailable) return;
    pushLoadingRef.current = true;
    setPushLoading(true);
    try {
      const res = await subscribeParcelPush(activeCode);
      if (res.ok) {
        onUpdate(parcel.id, { pushEnabled: true });
        onToast?.(powerLabels.pushEnabledToast);
      } else {
        onToast?.(powerLabels.pushFailedToast);
      }
    } finally {
      pushLoadingRef.current = false;
      setPushLoading(false);
    }
  };

  const handleRefreshOne = async () => {
    if (!onRefreshOne || refreshingOneRef.current) return;
    refreshingOneRef.current = true;
    setRefreshingOne(true);
    try {
      const res = await onRefreshOne(parcel.id);
      if (res.quotaExceeded) {
        setQuotaNotice(true);
        onToast?.(t.toast.quotaReached);
      } else if (res.updated) {
        setQuotaNotice(false);
        onToast?.(res.delivered ? t.toast.delivered : powerLabels.refreshUpdated);
      } else {
        onToast?.(powerLabels.refreshNoChange);
      }
    } finally {
      refreshingOneRef.current = false;
      setRefreshingOne(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm sm:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={displayName}
          className="glass-panel-strong w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl flex flex-col shadow-2xl animate-sheet-in overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-3 shrink-0" />

          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-4 pb-3 border-b border-slate-200/70 dark:border-slate-800/80 shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              {parcel.photoUrl && !imgError ? (
                <img
                  src={parcel.photoUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-14 h-14 rounded-2xl object-cover shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                  <Package className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0">
                <h2
                  dir="auto"
                  className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate [unicode-bidi:plaintext]"
                >
                  {displayName}
                </h2>
                <div className="space-y-0.5 mt-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-xs tabular-nums ${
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
                      onClick={handleCopyActive}
                      className="p-1 rounded-lg text-slate-400 hover:text-[var(--accent)] transition cursor-pointer"
                      aria-label={t.card.copyNumber}
                    >
                      {copiedActive ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    {localCarrier && <CarrierLogoBadge carrier={localCarrier} />}
                  </div>

                  {originalCode && (
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums" dir="ltr">
                        {originalCode}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyOriginal}
                        className="p-0.5 rounded text-slate-400 hover:text-[var(--accent)] transition cursor-pointer"
                        aria-label={t.card.copyNumber}
                      >
                        {copiedOriginal ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.settings.close}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
            {quotaNotice && (
              <div className="flex items-start gap-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent)]" />
                <span>{t.toast.quotaReached}</span>
              </div>
            )}

            {isStale && (
              <div className="flex items-center gap-2.5 rounded-2xl bg-amber-500/12 dark:bg-amber-400/15 border border-amber-500/25 px-4 py-3 text-sm font-semibold text-amber-800 dark:text-amber-200">
                <AlertTriangle className="w-4.5 h-4.5 shrink-0" />
                <span>{formatNoUpdateAlert(daysSinceUpdate, lang)}</span>
              </div>
            )}

            {/* Animated Journey Timeline */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">{t.detail.timelineTitle}</h3>
              <JourneyTimeline stage={parcel.stage} t={t} />
            </div>

            {/* Quick Power Action Buttons */}
            <div className="flex flex-wrap gap-2">
              {liveTrackingAvailable &&
                APP_CONFIG.features.liveTracking &&
                onRefreshOne &&
                !isDelivered && (
                  <button
                    type="button"
                    disabled={refreshingOne}
                    onClick={handleRefreshOne}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 text-xs font-bold text-[var(--accent)] flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshingOne ? 'animate-spin' : ''}`} />
                    {powerLabels.refreshBtn}
                  </button>
                )}
              {APP_CONFIG.features.shareCardAndQR && (
                <button
                  type="button"
                  onClick={() => setShowShare(true)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 hover:border-[var(--accent)]/50 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {powerLabels.shareBtn}
                </button>
              )}
              {APP_CONFIG.features.disputeTemplates && (
                <button
                  type="button"
                  onClick={() => setShowTemplates(true)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 hover:border-[var(--accent)]/50 cursor-pointer"
                >
                  <MessageSquareText className="w-3.5 h-3.5 text-[var(--accent)]" />
                  {powerLabels.templatesBtn}
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 hover:border-[var(--accent)]/50 cursor-pointer"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-[var(--accent)]" />
                {powerLabels.calendarBtn}
              </button>
              {APP_CONFIG.features.pushNotifications &&
                !isDelivered &&
                (pushAvailable || parcel.pushEnabled) && (
                  <button
                    type="button"
                    disabled={pushLoading}
                    onClick={handleTogglePush}
                    className="min-h-[38px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 hover:border-[var(--accent)]/50 disabled:opacity-50 cursor-pointer"
                  >
                    {parcel.pushEnabled ? (
                      <Bell className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    {parcel.pushEnabled ? powerLabels.pushActive : powerLabels.pushBtn}
                  </button>
                )}
            </div>

            {/* Buyer Protection Countdown */}
            {APP_CONFIG.features.buyerProtectionTimer && protectionRemaining !== null && !isDelivered && (
              <div
                className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 ${
                  protectionRemaining <= 10
                    ? 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-50/90 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{powerLabels.protectionTitle}</span>
                </div>
                <span className="text-xs sm:text-sm font-extrabold tabular-nums">
                  {protectionRemaining <= 0
                    ? powerLabels.protectionExpired
                    : powerLabels.protectionLeft(protectionRemaining)}
                </span>
              </div>
            )}

            {/* Static clear status explanation + What to do now */}
            <div className="rounded-2xl bg-[var(--accent-soft)]/70 border border-[var(--accent)]/20 p-4 sm:p-5 space-y-3">
              <div>
                <p className="text-sm font-extrabold text-slate-900 dark:text-white">{statusInfo.label}</p>
                <p className="text-xs font-semibold text-[var(--accent)] mt-1">{t.detail.whatItMeans}</p>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {statusInfo.explanation}
                </p>
              </div>
              <div className="pt-2.5 border-t border-[var(--accent)]/15">
                <p className="text-xs font-semibold text-[var(--accent)]">{t.detail.whatToDo}</p>
                <p className="text-sm text-slate-800 dark:text-slate-200 mt-0.5 leading-relaxed">
                  {statusInfo.advice}
                </p>
              </div>
            </div>

            {/* Editable Metadata */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">{t.detail.infoTitle}</h3>
                {!editing && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditName(displayName);
                      setEditTags(parcel.tags.join(', '));
                      setEditNotes(displayNotes);
                      setEditProtection(String(parcel.protectionDays ?? 60));
                      setEditing(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {t.detail.edit}
                  </button>
                )}
              </div>

              {editing ? (
                <div className="space-y-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-4">
                  <input
                    type="text"
                    dir="auto"
                    maxLength={120}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full h-10 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 px-3 text-sm text-slate-900 dark:text-white"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      dir="auto"
                      maxLength={160}
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      placeholder={t.addModal.tagsPlaceholder}
                      className="w-full h-10 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 px-3 text-sm text-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={editProtection}
                      onChange={(e) => setEditProtection(e.target.value)}
                      placeholder={powerLabels.protectionInput}
                      className="w-full h-10 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 px-3 text-sm text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <textarea
                    rows={2}
                    dir="auto"
                    maxLength={1000}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder={t.addModal.notesPlaceholder}
                    className="w-full rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white resize-none"
                  />
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      {t.detail.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--accent)] text-white cursor-pointer"
                    >
                      {t.detail.save}
                    </button>
                  </div>
                </div>
              ) : (
                <dl className="grid grid-cols-2 gap-3 text-sm rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/80 p-4">
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{t.detail.orderDate}</dt>
                    <dd className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                      {formatShortDate(parcel.orderDate, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{t.detail.daysElapsed}</dt>
                    <dd className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                      {formatDaysOnWay(daysOnWay, lang)}
                    </dd>
                  </div>
                  {(cleanCarrierDisplay || localCarrier) && (
                    <div className="col-span-2">
                      <dt className="text-xs text-slate-500 dark:text-slate-400">{t.detail.carrier}</dt>
                      <dd dir="auto" className="font-semibold text-slate-900 dark:text-slate-100 mt-1 flex items-center gap-2 flex-wrap [unicode-bidi:plaintext]">
                        <span>{cleanCarrierDisplay}</span>
                        {localCarrier && <CarrierLogoBadge carrier={localCarrier} />}
                      </dd>
                    </div>
                  )}
                  {parcel.tags.length > 0 && (
                    <div className="col-span-2">
                      <dt className="text-xs text-slate-500 dark:text-slate-400">{t.detail.tags}</dt>
                      <dd dir="auto" className="font-medium text-slate-800 dark:text-slate-200 mt-0.5 [unicode-bidi:plaintext]">
                        {parcel.tags.join(' · ')}
                      </dd>
                    </div>
                  )}
                  <div className="col-span-2">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{t.detail.notes}</dt>
                    <dd dir="auto" className="text-slate-700 dark:text-slate-300 mt-0.5 leading-relaxed [unicode-bidi:plaintext]">
                      {displayNotes || t.detail.noNotes}
                    </dd>
                  </div>
                </dl>
              )}
            </div>

            {/* Events History */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400">{t.detail.eventsHistory}</h3>
              <ol className="space-y-3 relative before:content-[''] before:absolute before:top-2 before:bottom-2 before:start-[7px] before:w-px before:bg-slate-200 dark:before:bg-slate-800">
                {parcel.events.map((ev, idx) => {
                  const isLatest = idx === 0;
                  const evInfo = t.statuses[ev.statusKey] ?? t.statuses.in_transit;
                  return (
                    <li key={ev.id} className="relative ps-7">
                      <span
                        className={`w-[15px] h-[15px] rounded-full absolute start-0 top-1 border-2 ${
                          isLatest
                            ? 'bg-[var(--accent)] border-[var(--accent)]'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-bold ${
                            isLatest ? 'text-slate-900 dark:text-white' : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {evInfo.label}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatDateTime(ev.timestamp, lang)}
                        </span>
                      </div>
                      <p dir="auto" className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 [unicode-bidi:plaintext]">
                        {ev.location}
                        {ev.rawDescription ? ` · ${ev.rawDescription}` : ''}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>

          {/* Sticky action bar */}
          <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center gap-2 pb-safe shrink-0 bg-white/60 dark:bg-slate-950/40">
            {!isDelivered && (
              <button
                type="button"
                onClick={() => onMarkDelivered(parcel.id)}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--accent)] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 hover:opacity-92 active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                {t.detail.markDelivered}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onToggleArchive(parcel.id);
                onClose();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              {parcel.archived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
              {parcel.archived ? t.detail.unarchive : t.detail.archive}
            </button>
            <button
              type="button"
              onClick={() => {
                onDelete(parcel.id);
                onClose();
              }}
              aria-label={t.detail.delete}
              className="min-h-[44px] px-3.5 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span className="hidden sm:inline">{t.detail.delete}</span>
            </button>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        {showShare && (
          <ShareParcelModal
            parcel={parcel}
            lang={lang}
            t={t}
            accent={accent}
            onClose={() => setShowShare(false)}
          />
        )}

        {showTemplates && (
          <TemplatesModal parcel={parcel} lang={lang} onClose={() => setShowTemplates(false)} />
        )}
      </Suspense>
    </>
  );
};
