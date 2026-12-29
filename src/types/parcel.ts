export type Language = 'ar' | 'fr' | 'en';
export type ThemeMode = 'dark' | 'light' | 'auto';
export type AccentId = 'teal' | 'cobalt' | 'amber' | 'violet' | 'rose';
export type StoreType = 'aliexpress' | 'temu' | 'other';

export type JourneyStage = 'china' | 'transit' | 'algeria' | 'delivered';

export type ParcelStatusKey =
  | 'order_placed'
  | 'warehouse_processing'
  | 'departed_origin'
  | 'in_transit'
  | 'arrived_algeria'
  | 'customs_clearance'
  | 'post_office_ready'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception';

export interface TrackingEvent {
  id: string;
  timestamp: string; // ISO string
  statusKey: ParcelStatusKey;
  stage: JourneyStage;
  location: string;
  titleKey?: string;
  rawDescription?: string;
}

export interface Parcel {
  id: string;
  trackingNumber: string;
  nextTrackingNumber?: string;
  nextCarrierName?: string;
  name: string;
  store: StoreType;
  photoUrl?: string;
  tags: string[];
  notes: string;
  statusKey: ParcelStatusKey;
  stage: JourneyStage;
  carrierName?: string;
  orderDate: string; // ISO date string
  lastUpdated: string; // ISO timestamp of latest event
  events: TrackingEvent[];
  archived: boolean;
  protectionDays?: number;
  pushEnabled?: boolean;
  createdAt: string;
}

export type FilterTab = 'all' | 'active' | 'algeria' | 'delivered' | 'alert';
export type StoreFilter = 'all' | StoreType;
export type SortOption = 'updated_desc' | 'oldest_first' | 'days_desc' | 'name_asc';

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  accent: AccentId;
  reducedMotion: boolean;
  staleAlertDays: number;
}
