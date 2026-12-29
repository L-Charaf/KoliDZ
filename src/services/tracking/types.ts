import { JourneyStage, ParcelStatusKey, TrackingEvent } from '../../types/parcel';

export type TrackingResultStatus = 'updated' | 'cached' | 'quota_exceeded';

export interface TrackingResult {
  trackingNumber: string;
  statusKey: ParcelStatusKey;
  stage: JourneyStage;
  carrierName: string;
  lastUpdated: string;
  events: TrackingEvent[];
  status: TrackingResultStatus;
  quotaExceeded?: boolean;
}

export interface TrackingProvider {
  readonly id: string;
  fetchStatus(trackingNumber: string): Promise<TrackingResult | null>;
}
