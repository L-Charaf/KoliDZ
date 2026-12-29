import React from 'react';
import { JourneyStage } from '../../types/parcel';

interface IconProps {
  className?: string;
}

export const ParcelBoxIllustration: React.FC<IconProps> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path
      d="M32 8L54 19.5V44.5L32 56L10 44.5V19.5L32 8Z"
      fill="var(--accent-soft)"
      stroke="var(--accent)"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path
      d="M10 19.5L32 31L54 19.5"
      stroke="var(--accent)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M32 31V56" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
    <path
      d="M21 13.8L43 25.2"
      stroke="var(--accent)"
      strokeWidth="2.2"
      strokeLinecap="round"
      opacity="0.6"
    />
  </svg>
);

export const PlaneIllustration: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path
      d="M28 15.8c0 1.2-1 2.2-2.4 2.2H19l-5.6 9.2h-2.8l3.2-9.2H8.4l-2.6 3.1H3.6l1.5-5.3L3.6 10.5h2.2l2.6 3.1h5.4l-3.2-9.2h2.8L19 13.6h6.6c1.4 0 2.4 1 2.4 2.2Z"
      fill="currentColor"
    />
  </svg>
);

export const TruckIllustration: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <rect x="3" y="8" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="2.2" fill="currentColor" fillOpacity="0.16" />
    <path
      d="M20 12h4.4c.7 0 1.3.4 1.7 1l2.5 4.2c.2.4.4.8.4 1.3V22h-9V12Z"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      fill="currentColor"
      fillOpacity="0.16"
    />
    <circle cx="9.5" cy="23" r="3" fill="var(--surface-solid)" stroke="currentColor" strokeWidth="2.2" />
    <circle cx="23.5" cy="23" r="3" fill="var(--surface-solid)" stroke="currentColor" strokeWidth="2.2" />
  </svg>
);

export const ChinaWarehouseIllustration: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 13.5L16 6l12 7.5V26a1.5 1.5 0 0 1-1.5 1.5h-21A1.5 1.5 0 0 1 4 26V13.5Z"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinejoin="round"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <rect x="11" y="17" width="10" height="10.5" rx="1.5" stroke="currentColor" strokeWidth="2" />
    <path d="M11 22h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const DeliveredCheckIllustration: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="12" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2.2" />
    <path d="M10.5 16.5l3.8 3.8 7.5-8.2" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function StageIllustration({ stage, className }: { stage: JourneyStage; className?: string }) {
  if (stage === 'china') return <ChinaWarehouseIllustration className={className} />;
  if (stage === 'transit') return <PlaneIllustration className={className} />;
  if (stage === 'algeria') return <TruckIllustration className={className} />;
  return <DeliveredCheckIllustration className={className} />;
}
