import { JourneyStage, ParcelStatusKey, TrackingEvent } from '../../types/parcel';
import { TrackingProvider, TrackingResult } from './types';

interface ServerTrackResponse {
  ok: boolean;
  status?: 'updated' | 'cached' | 'quota_exceeded' | 'unconfigured' | 'unavailable';
  quotaExceeded?: boolean;
  trackingNumber: string;
  nextTrackingNumber?: string | null;
  nextCarrierName?: string | null;
  statusKey?: ParcelStatusKey;
  stage?: JourneyStage;
  carrierName?: string | null;
  lastUpdated?: string | null;
  events?: TrackingEvent[];
}

export interface ExtendedTrackingResult extends TrackingResult {
  nextTrackingNumber?: string;
  nextCarrierName?: string;
}

/**
 * Single client-side tracking adapter.
 * Calls our own server `/api/track` without exposing any third-party provider names or links.
 */
class ServerBackedTrackingProvider implements TrackingProvider {
  readonly id = 'server_tracking';

  async fetchStatus(trackingNumber: string): Promise<ExtendedTrackingResult | null> {
    if (!trackingNumber) return null;

    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingNumber }),
      });
      if (!res.ok) return null;

      const data = (await res.json()) as ServerTrackResponse;
      if (data.status === 'unconfigured' || data.status === 'unavailable') {
        return null;
      }

      if (data.status === 'quota_exceeded' || data.quotaExceeded) {
        return {
          trackingNumber: data.trackingNumber || trackingNumber,
          statusKey: data.statusKey ?? 'in_transit',
          stage: data.stage ?? 'transit',
          carrierName: data.carrierName ?? '',
          lastUpdated: data.lastUpdated ?? new Date().toISOString(),
          events: [],
          status: 'quota_exceeded',
          quotaExceeded: true,
        };
      }

      if (!data.events || data.events.length === 0) return null;

      return {
        trackingNumber: data.trackingNumber,
        nextTrackingNumber: data.nextTrackingNumber || undefined,
        nextCarrierName: data.nextCarrierName || undefined,
        statusKey: data.statusKey ?? data.events[0].statusKey,
        stage: data.stage ?? data.events[0].stage,
        carrierName: data.carrierName ?? '',
        lastUpdated: data.lastUpdated ?? data.events[0].timestamp,
        events: data.events,
        status: data.status === 'cached' ? 'cached' : 'updated',
      };
    } catch {
      return null;
    }
  }
}

export function getTrackingProvider(): TrackingProvider {
  return new ServerBackedTrackingProvider();
}
