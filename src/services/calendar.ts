import { Language, Parcel } from '../types/parcel';

function formatIcsDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T090000Z'
  );
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/**
 * Generates and downloads a valid .ics calendar reminder file offline.
 */
export function downloadParcelReminderIcs(
  parcel: Parcel,
  lang: Language,
  daysOffsetFromOrder: number,
  kind: 'protection' | 'check'
): void {
  const orderMs = new Date(parcel.orderDate).getTime();
  const baseDate = Number.isNaN(orderMs) ? new Date() : new Date(orderMs);
  const reminderDate = new Date(baseDate.getTime() + daysOffsetFromOrder * 24 * 60 * 60 * 1000);
  // Ensure reminder is never in the far past
  const finalDate = reminderDate.getTime() < Date.now() ? new Date(Date.now() + 24 * 60 * 60 * 1000) : reminderDate;

  const endDate = new Date(finalDate.getTime() + 60 * 60 * 1000);
  const name = parcel.name;

  const summary =
    kind === 'protection'
      ? lang === 'ar'
        ? `تذكير حماية المشتري: ${name}`
        : lang === 'fr'
        ? `Rappel protection acheteur : ${name}`
        : `Buyer protection reminder: ${name}`
      : lang === 'ar'
      ? `تحقق من تتبع الطرد: ${name}`
      : lang === 'fr'
      ? `Vérifier le suivi : ${name}`
      : `Check parcel tracking: ${name}`;

  const desc =
    lang === 'ar'
      ? `رقم التتبع: ${parcel.trackingNumber}`
      : lang === 'fr'
      ? `Numéro de suivi : ${parcel.trackingNumber}`
      : `Tracking number: ${parcel.trackingNumber}`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KoliDZ Parcel Tracker//Charaf_Dev//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${parcel.id}-${kind}-${Date.now()}@KoliDZ.local`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(finalDate)}`,
    `DTEND:${formatIcsDate(endDate)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(desc)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KoliDZ-${parcel.trackingNumber}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
