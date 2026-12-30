import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDaysSince } from '../i18n';
import { launchDeliveryConfetti } from '../services/confetti';
import { triggerHaptic } from '../services/haptics';
import {
  deleteCloudParcel,
  fetchCloudParcels,
  loadParcels,
  saveParcels,
  upsertCloudParcel,
  upsertCloudParcelsBatch,
} from '../services/storage';
import { getTrackingProvider } from '../services/tracking/providerAdapter';
import { FilterTab, Parcel, SortOption, StoreFilter, StoreType } from '../types/parcel';

export interface NewParcelInput {
  trackingNumber: string;
  name: string;
  store: StoreType;
  orderDate: string;
  protectionDays?: number;
  photoUrl?: string;
  tags: string[];
  notes: string;
}

export interface UndoState {
  parcel: Parcel;
  index: number;
}

export function isParcelStale(parcel: Parcel, staleDays: number): boolean {
  if (parcel.statusKey === 'delivered' || parcel.archived) return false;
  return getDaysSince(parcel.lastUpdated) >= staleDays;
}

export function useParcels(options: {
  staleAlertDays: number;
  reducedMotion: boolean;
  liveTrackingEnabled: boolean;
  userId?: string | null;
}) {
  const [parcels, setParcels] = useState<Parcel[]>(() => {
    const saved = loadParcels();
    return saved ?? [];
  });

  const [undoItem, setUndoItem] = useState<UndoState | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshingRef = useRef(false);
  const syncedUserRef = useRef<string | null>(null);

  useEffect(() => {
    saveParcels(parcels);
  }, [parcels]);

  // Sync with Supabase when user signs in
  useEffect(() => {
    const userId = options.userId ?? null;
    if (!userId) {
      syncedUserRef.current = null;
      return;
    }
    if (syncedUserRef.current === userId) return;
    syncedUserRef.current = userId;

    let cancelled = false;
    (async () => {
      const cloudList = await fetchCloudParcels(userId);
      if (cancelled || cloudList === null) return;

      const localList = loadParcels() ?? [];
      const cloudCodes = new Set(cloudList.map((p) => p.trackingNumber.toUpperCase()));
      const localOnly = localList.filter((p) => !cloudCodes.has(p.trackingNumber.toUpperCase()));

      if (localOnly.length > 0) {
        await upsertCloudParcelsBatch(userId, localOnly);
      }

      const merged = [...localOnly, ...cloudList];
      if (!cancelled) {
        setParcels(merged);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [options.userId]);

  const addParcel = useCallback(
    (input: NewParcelInput): { ok: true; parcel: Parcel } | { ok: false; reason: 'duplicate' } => {
      const normalized = input.trackingNumber.trim().toUpperCase();
      if (parcels.some((p) => p.trackingNumber.toUpperCase() === normalized)) {
        return { ok: false, reason: 'duplicate' };
      }

      const nowIso = new Date().toISOString();
      const parsedOrderMs = input.orderDate ? new Date(`${input.orderDate}T12:00:00`).getTime() : NaN;
      const orderIso = Number.isFinite(parsedOrderMs) ? new Date(parsedOrderMs).toISOString() : nowIso;

      const parcel: Parcel = {
        id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        trackingNumber: normalized,
        name: input.name.trim(),
        store: input.store,
        photoUrl: input.photoUrl,
        tags: input.tags,
        notes: input.notes.trim(),
        statusKey: 'order_placed',
        stage: 'china',
        carrierName: undefined,
        orderDate: orderIso,
        protectionDays: input.protectionDays,
        lastUpdated: nowIso,
        archived: false,
        createdAt: nowIso,
        events: [
          {
            id: `evt-${Date.now()}`,
            timestamp: nowIso,
            statusKey: 'order_placed',
            stage: 'china',
            location: options.userId ? 'Saved to account' : 'Saved on device',
          },
        ],
      };

      setParcels((prev) => [parcel, ...prev]);
      if (options.userId) {
        void upsertCloudParcel(options.userId, parcel);
      }
      triggerHaptic('success', !options.reducedMotion);
      return { ok: true, parcel };
    },
    [parcels, options.reducedMotion, options.userId]
  );

  const updateParcel = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<Parcel, 'name' | 'store' | 'tags' | 'notes' | 'photoUrl' | 'orderDate' | 'protectionDays' | 'pushEnabled'>
      >
    ) => {
      setParcels((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, ...patch };
          if (options.userId) {
            void upsertCloudParcel(options.userId, updated);
          }
          return updated;
        })
      );
      triggerHaptic('light', !options.reducedMotion);
    },
    [options.reducedMotion, options.userId]
  );

  const markDelivered = useCallback(
    (id: string) => {
      const nowIso = new Date().toISOString();
      setParcels((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated: Parcel = {
            ...p,
            statusKey: 'delivered',
            stage: 'delivered',
            lastUpdated: nowIso,
            events: [
              {
                id: `evt-del-${Date.now()}`,
                timestamp: nowIso,
                statusKey: 'delivered',
                stage: 'delivered',
                location: 'Algeria',
              },
              ...p.events,
            ],
          };
          if (options.userId) {
            void upsertCloudParcel(options.userId, updated);
          }
          return updated;
        })
      );
      triggerHaptic('success', !options.reducedMotion);
      launchDeliveryConfetti(options.reducedMotion);
    },
    [options.reducedMotion, options.userId]
  );

  const toggleArchive = useCallback(
    (id: string) => {
      setParcels((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated = { ...p, archived: !p.archived };
          if (options.userId) {
            void upsertCloudParcel(options.userId, updated);
          }
          return updated;
        })
      );
      triggerHaptic('light', !options.reducedMotion);
    },
    [options.reducedMotion, options.userId]
  );

  const deleteParcel = useCallback(
    (id: string) => {
      setParcels((prev) => {
        const idx = prev.findIndex((p) => p.id === id);
        if (idx === -1) return prev;
        setUndoItem({ parcel: prev[idx], index: idx });
        if (options.userId) {
          void deleteCloudParcel(options.userId, id);
        }
        return prev.filter((p) => p.id !== id);
      });
      triggerHaptic('warning', !options.reducedMotion);
    },
    [options.reducedMotion, options.userId]
  );

  const undoDelete = useCallback(() => {
    setUndoItem((current) => {
      if (!current) return null;
      setParcels((prev) => {
        if (prev.some((p) => p.id === current.parcel.id)) return prev;
        const copy = [...prev];
        copy.splice(Math.min(current.index, copy.length), 0, current.parcel);
        if (options.userId) {
          void upsertCloudParcel(options.userId, current.parcel);
        }
        return copy;
      });
      triggerHaptic('light', !options.reducedMotion);
      return null;
    });
  }, [options.reducedMotion, options.userId]);

  const dismissUndo = useCallback(() => setUndoItem(null), []);

  const importParcels = useCallback(
    (incoming: Parcel[]): number => {
      let addedCount = 0;
      setParcels((prev) => {
        const existingCodes = new Set(prev.map((p) => p.trackingNumber.toUpperCase()));
        const toAdd = incoming.filter((item) => {
          const code = item.trackingNumber.toUpperCase();
          if (existingCodes.has(code)) return false;
          existingCodes.add(code);
          return true;
        });
        addedCount = toAdd.length;
        if (toAdd.length > 0 && options.userId) {
          void upsertCloudParcelsBatch(options.userId, toAdd);
        }
        return toAdd.length > 0 ? [...toAdd, ...prev] : prev;
      });
      if (addedCount > 0) triggerHaptic('success', !options.reducedMotion);
      return addedCount;
    },
    [options.reducedMotion, options.userId]
  );

  const refreshOne = useCallback(
    async (
      id: string
    ): Promise<{ updated: boolean; quotaExceeded?: boolean; delivered?: boolean }> => {
      const target = parcels.find((p) => p.id === id);
      if (!target || !options.liveTrackingEnabled) {
        return { updated: false };
      }

      const provider = getTrackingProvider();
      const result = await provider.fetchStatus(target.trackingNumber);
      if (!result) return { updated: false };
      if (result.quotaExceeded || result.status === 'quota_exceeded') {
        return { updated: false, quotaExceeded: true };
      }

      const becameDelivered = target.statusKey !== 'delivered' && result.statusKey === 'delivered';
      setParcels((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const updated: Parcel = {
            ...p,
            statusKey: result.statusKey,
            stage: result.stage,
            carrierName: result.carrierName || p.carrierName,
            lastUpdated: result.lastUpdated,
            events: result.events.length > 0 ? result.events : p.events,
          };
          if (options.userId) {
            void upsertCloudParcel(options.userId, updated);
          }
          return updated;
        })
      );

      if (becameDelivered) {
        triggerHaptic('success', !options.reducedMotion);
        launchDeliveryConfetti(options.reducedMotion);
      } else {
        triggerHaptic('light', !options.reducedMotion);
      }
      return { updated: true, delivered: becameDelivered };
    },
    [parcels, options.liveTrackingEnabled, options.reducedMotion, options.userId]
  );

  const refreshAll = useCallback(async (): Promise<{ updated: number; quotaExceeded?: boolean }> => {
    if (refreshingRef.current) return { updated: 0 };
    refreshingRef.current = true;
    setIsRefreshing(true);
    triggerHaptic('light', !options.reducedMotion);
    const provider = getTrackingProvider();

    try {
      if (!options.liveTrackingEnabled) {
        return { updated: 0 };
      }

      let quotaExceeded = false;
      let updated = 0;
      let newlyDelivered = false;
      const activeList = parcels.filter((p) => !p.archived && p.statusKey !== 'delivered');
      for (const item of activeList.slice(0, 5)) {
        const result = await provider.fetchStatus(item.trackingNumber);
        if (!result) continue;
        if (result.quotaExceeded || result.status === 'quota_exceeded') {
          quotaExceeded = true;
          break;
        }
        updated += 1;
        if (result.statusKey === 'delivered') {
          newlyDelivered = true;
        }
        setParcels((prev) =>
          prev.map((p) => {
            if (p.id !== item.id) return p;
            const updatedParcel: Parcel = {
              ...p,
              statusKey: result.statusKey,
              stage: result.stage,
              carrierName: result.carrierName || p.carrierName,
              lastUpdated: result.lastUpdated,
              events: result.events.length > 0 ? result.events : p.events,
            };
            if (options.userId) {
              void upsertCloudParcel(options.userId, updatedParcel);
            }
            return updatedParcel;
          })
        );
      }

      if (newlyDelivered) {
        triggerHaptic('success', !options.reducedMotion);
        launchDeliveryConfetti(options.reducedMotion);
      }

      return { updated, quotaExceeded };
    } finally {
      refreshingRef.current = false;
      setIsRefreshing(false);
    }
  }, [options.reducedMotion, options.liveTrackingEnabled, options.userId, parcels]);

  const activeParcels = useMemo(() => parcels.filter((p) => !p.archived), [parcels]);
  const archivedParcels = useMemo(() => parcels.filter((p) => p.archived), [parcels]);

  const stats = useMemo(() => {
    let active = 0;
    let inAlgeria = 0;
    let stale = 0;
    let delivered = 0;
    for (const p of activeParcels) {
      if (p.statusKey === 'delivered') {
        delivered++;
      } else {
        active++;
        if (p.stage === 'algeria') inAlgeria++;
        if (isParcelStale(p, options.staleAlertDays)) stale++;
      }
    }
    return { active, inAlgeria, stale, delivered, total: activeParcels.length };
  }, [activeParcels, options.staleAlertDays]);

  return {
    parcels,
    activeParcels,
    archivedParcels,
    stats,
    undoItem,
    isRefreshing,
    addParcel,
    updateParcel,
    markDelivered,
    toggleArchive,
    deleteParcel,
    undoDelete,
    dismissUndo,
    importParcels,
    refreshOne,
    refreshAll,
  };
}

export function filterAndSortParcels(
  list: Parcel[],
  query: string,
  tab: FilterTab,
  store: StoreFilter,
  sort: SortOption,
  staleAlertDays: number
): Parcel[] {
  const q = query.trim().toLowerCase();
  const filtered = list.filter((p) => {
    if (store !== 'all' && p.store !== store) return false;
    if (tab === 'active' && p.statusKey === 'delivered') return false;
    if (tab === 'algeria' && (p.stage !== 'algeria' || p.statusKey === 'delivered')) return false;
    if (tab === 'delivered' && p.statusKey !== 'delivered') return false;
    if (tab === 'alert' && !isParcelStale(p, staleAlertDays)) return false;

    if (!q) return true;
    const displayName = p.name.toLowerCase();
    const displayNotes = p.notes.toLowerCase();
    return (
      displayName.includes(q) ||
      p.trackingNumber.toLowerCase().includes(q) ||
      p.tags.some((tag) => tag.toLowerCase().includes(q)) ||
      displayNotes.includes(q)
    );
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === 'updated_desc') {
      return new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime();
    }
    if (sort === 'oldest_first') {
      return new Date(a.orderDate).getTime() - new Date(b.orderDate).getTime();
    }
    if (sort === 'days_desc') {
      return getDaysSince(b.orderDate) - getDaysSince(a.orderDate);
    }
    return a.name.localeCompare(b.name);
  });
  return sorted;
}
