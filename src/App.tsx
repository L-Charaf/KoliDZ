import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Compass, LogIn, LogOut, PackagePlus, UserCheck } from 'lucide-react';
import { ParcelBoxIllustration } from './components/illustrations/RouteIcons';
import { BottomNav } from './components/layout/BottomNav';
import { Footer } from './components/layout/Footer';
import { ActiveRoute, Header } from './components/layout/Header';
import { AuthModal } from './components/ui/AuthModal';
import { OfflineIndicator } from './components/ui/OfflineIndicator';
import { PWAInstallButton } from './components/ui/PWAInstallButton';
import { SkeletonCard } from './components/ui/SkeletonCard';
import { Toast } from './components/ui/Toast';
import { APP_CONFIG } from './config/app.config';
import { FilterToolbar } from './features/parcels/FilterToolbar';
import { ParcelCard } from './features/parcels/ParcelCard';
import { useAuth } from './hooks/useAuth';
import { filterAndSortParcels, NewParcelInput, useParcels } from './hooks/useParcels';
import { useServerConfig } from './hooks/useServerConfig';
import { useThemeSync } from './hooks/useTheme';
import { getTranslations } from './i18n';
import { loadSettings, saveSettings } from './services/storage';
import { AppSettings, FilterTab, SortOption, StoreFilter } from './types/parcel';

const DealsView = lazy(() =>
  import('./features/deals/DealsView').then((m) => ({ default: m.DealsView }))
);
const StatusGuideView = lazy(() =>
  import('./features/guide/StatusGuideView').then((m) => ({ default: m.StatusGuideView }))
);
const SettingsView = lazy(() =>
  import('./features/settings/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const StatsView = lazy(() =>
  import('./features/stats/StatsView').then((m) => ({ default: m.StatsView }))
);
const AddParcelModal = lazy(() =>
  import('./features/parcels/AddParcelModal').then((m) => ({ default: m.AddParcelModal }))
);
const ParcelDetailSheet = lazy(() =>
  import('./features/parcels/ParcelDetailSheet').then((m) => ({ default: m.ParcelDetailSheet }))
);
const OnboardingTour = lazy(() =>
  import('./components/ui/OnboardingTour').then((m) => ({ default: m.OnboardingTour }))
);

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('parcels');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [storeFilter, setStoreFilter] = useState<StoreFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updated_desc');

  const [toast, setToast] = useState<ToastState | null>(null);
  const serverConfig = useServerConfig();
  const initialAutoRefreshed = useRef(false);
  const [pendingRefresh, setPendingRefresh] = useState(false);

  const { user, signIn, signUp, signOut } = useAuth();

  useThemeSync(settings);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const {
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
  } = useParcels({
    staleAlertDays: settings.staleAlertDays,
    reducedMotion: settings.reducedMotion,
    liveTrackingEnabled: serverConfig.capabilities.liveTracking && APP_CONFIG.features.liveTracking,
    userId: user?.id ?? null,
  });

  useEffect(() => {
    if (
      !initialAutoRefreshed.current &&
      serverConfig.capabilities.liveTracking &&
      APP_CONFIG.features.liveTracking &&
      activeParcels.length > 0
    ) {
      initialAutoRefreshed.current = true;
      void refreshAll();
    }
  }, [serverConfig.capabilities.liveTracking, activeParcels.length, refreshAll]);

  useEffect(() => {
    if (!pendingRefresh) return;
    setPendingRefresh(false);
    if (serverConfig.capabilities.liveTracking && APP_CONFIG.features.liveTracking) {
      void refreshAll();
    }
  }, [pendingRefresh, serverConfig.capabilities.liveTracking, refreshAll]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!undoItem) return;
    const timer = window.setTimeout(() => dismissUndo(), 6000);
    return () => window.clearTimeout(timer);
  }, [undoItem, dismissUndo]);

  const showToast = (message: string) => setToast({ message });

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleAddParcel = (input: NewParcelInput) => {
    const res = addParcel(input);
    if (res.ok) {
      showToast(t.toast.added);
      setActiveRoute('parcels');
      setFilterTab('all');
      setSearchQuery('');
      initialAutoRefreshed.current = true;
      setPendingRefresh(true);
      return { ok: true as const };
    }
    return res;
  };

  const handleMarkDelivered = (id: string) => {
    markDelivered(id);
    showToast(t.toast.delivered);
  };

  const handleToggleArchive = (id: string) => {
    const target = parcels.find((p) => p.id === id);
    toggleArchive(id);
    if (target) {
      showToast(target.archived ? t.toast.restored : t.toast.archived);
    }
  };

  const handleRefresh = async () => {
    const { updated, quotaExceeded } = await refreshAll();
    if (quotaExceeded) {
      showToast(t.toast.quotaReached);
    } else if (updated > 0) {
      showToast(t.toast.refreshed);
    } else {
      showToast(t.toast.noUpdates);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    showToast(
      settings.language === 'ar'
        ? 'تم تسجيل الخروج'
        : settings.language === 'fr'
        ? 'Déconnecté'
        : 'Signed out'
    );
  };

  const currentList = activeRoute === 'archive' ? archivedParcels : activeParcels;
  const visibleParcels = useMemo(
    () =>
      filterAndSortParcels(
        currentList,
        searchQuery,
        activeRoute === 'archive' ? 'all' : filterTab,
        storeFilter,
        sortBy,
        settings.staleAlertDays
      ),
    [currentList, searchQuery, activeRoute, filterTab, storeFilter, sortBy, settings.staleAlertDays]
  );

  const selectedParcel = useMemo(
    () => (selectedParcelId ? parcels.find((p) => p.id === selectedParcelId) ?? null : null),
    [parcels, selectedParcelId]
  );

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    storeFilter !== 'all' ||
    (activeRoute === 'parcels' && filterTab !== 'all');

  const clearFilters = () => {
    setSearchQuery('');
    setStoreFilter('all');
    setFilterTab('all');
  };

  const summaryItems: { tab: FilterTab; label: string; value: number; tone: string }[] = [
    { tab: 'active', label: t.hero.activeCount, value: stats.active, tone: 'text-[var(--accent)]' },
    { tab: 'algeria', label: t.hero.inAlgeriaCount, value: stats.inAlgeria, tone: 'text-sky-600 dark:text-sky-400' },
    { tab: 'alert', label: t.hero.alertCount, value: stats.stale, tone: 'text-amber-600 dark:text-amber-400' },
    { tab: 'delivered', label: t.hero.deliveredCount, value: stats.delivered, tone: 'text-emerald-600 dark:text-emerald-400' },
  ];

  const tourLabel =
    settings.language === 'ar' ? 'جولة سريعة' : settings.language === 'fr' ? 'Guide rapide' : 'Quick tour';

  const authBtnLabel =
    settings.language === 'ar'
      ? 'تسجيل الدخول / حساب'
      : settings.language === 'fr'
      ? 'Connexion / Compte'
      : 'Sign in / Account';

  const signOutLabel =
    settings.language === 'ar' ? 'خروج' : settings.language === 'fr' ? 'Déconnexion' : 'Sign out';

  return (
    <div className="min-h-screen ambient-canvas flex flex-col">
      <Header
        t={t}
        lang={settings.language}
        activeRoute={activeRoute}
        onNavigate={(r) => {
          setActiveRoute(r);
          window.scrollTo({ top: 0, behavior: settings.reducedMotion ? 'auto' : 'smooth' });
        }}
        onOpenAdd={() => setShowAddModal(true)}
      />

      <OfflineIndicator t={t} />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        {(activeRoute === 'parcels' || activeRoute === 'archive') && (
          <>
            {activeRoute === 'parcels' ? (
              <section className="space-y-5">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <h1 className="text-[clamp(1.65rem,3.4vw,2.65rem)] font-extrabold tracking-tight leading-[1.16] text-slate-900 dark:text-white">
                      {t.hero.title}
                    </h1>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                      {t.hero.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {user ? (
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span className="max-w-[140px] truncate">{user.email}</span>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline cursor-pointer ms-1"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          {signOutLabel}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowAuthModal(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[38px] rounded-xl text-xs font-bold bg-[var(--accent)] text-white hover:opacity-95 transition cursor-pointer whitespace-nowrap"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        {authBtnLabel}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setActiveRoute('archive')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-semibold bg-white/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-[var(--accent)]/40 transition cursor-pointer whitespace-nowrap"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      {t.nav.archive} ({archivedParcels.length})
                    </button>
                    <PWAInstallButton t={t} variant="inline" />
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {summaryItems.map((item) => {
                    const isSelected = filterTab === item.tab;
                    return (
                      <button
                        key={item.tab}
                        type="button"
                        onClick={() => setFilterTab(isSelected ? 'all' : item.tab)}
                        className={`glass-panel rounded-2xl p-4 text-start transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                            : 'hover:border-[var(--accent)]/40'
                        }`}
                      >
                        <div className={`text-2xl sm:text-3xl font-extrabold tabular-nums ${item.tone}`}>
                          {item.value}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-slate-400 mt-1">
                          {item.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : (
              <section className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {t.nav.archive}
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{t.empty.archiveDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoute('parcels')}
                  className="min-h-[40px] px-4 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-bold cursor-pointer"
                >
                  {t.nav.parcels}
                </button>
              </section>
            )}

            <FilterToolbar
              t={t}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              activeTab={filterTab}
              onTabChange={setFilterTab}
              storeFilter={storeFilter}
              onStoreChange={setStoreFilter}
              sortBy={sortBy}
              onSortChange={setSortBy}
              isRefreshing={isRefreshing}
              onRefresh={handleRefresh}
              hideTabs={activeRoute === 'archive'}
            />

            {isRefreshing ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {Array.from({ length: Math.min(6, Math.max(3, visibleParcels.length)) }).map((_, i) => (
                  <SkeletonCard key={i} />
                ))}
              </div>
            ) : visibleParcels.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {visibleParcels.map((parcel) => (
                  <ParcelCard
                    key={parcel.id}
                    parcel={parcel}
                    lang={settings.language}
                    t={t}
                    staleAlertDays={settings.staleAlertDays}
                    reducedMotion={settings.reducedMotion}
                    onSelect={(p) => setSelectedParcelId(p.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="glass-panel rounded-3xl px-6 py-14 flex flex-col items-center text-center space-y-4">
                <ParcelBoxIllustration className="w-16 h-16 animate-float-gentle" />
                <div className="space-y-1 max-w-sm">
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {hasFilters
                      ? t.empty.noResultsTitle
                      : activeRoute === 'archive'
                      ? t.empty.archiveTitle
                      : t.empty.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {hasFilters
                      ? t.empty.noResultsDesc
                      : activeRoute === 'archive'
                      ? t.empty.archiveDesc
                      : t.empty.desc}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  {hasFilters ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="min-h-[44px] px-5 rounded-2xl bg-[var(--accent)] text-white text-sm font-bold cursor-pointer"
                    >
                      {t.empty.clearFilters}
                    </button>
                  ) : activeRoute === 'parcels' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowAddModal(true)}
                        className="min-h-[44px] px-5 rounded-2xl bg-[var(--accent)] text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <PackagePlus className="w-4 h-4" />
                        {t.hero.addFirst}
                      </button>
                      {APP_CONFIG.features.onboardingTour && (
                        <button
                          type="button"
                          onClick={() => setShowTour(true)}
                          className="min-h-[44px] px-4 rounded-2xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[var(--accent)] flex items-center gap-1.5 cursor-pointer"
                        >
                          <Compass className="w-4 h-4" />
                          {tourLabel}
                        </button>
                      )}
                    </>
                  ) : null}
                </div>
              </div>
            )}
          </>
        )}

        <Suspense
          fallback={
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          }
        >
          {activeRoute === 'stats' && APP_CONFIG.features.statsAndBadges && (
            <StatsView
              parcels={parcels}
              lang={settings.language}
              staleAlertDays={settings.staleAlertDays}
            />
          )}

          {activeRoute === 'deals' && APP_CONFIG.features.dealsSection && (
            <DealsView lang={settings.language} />
          )}

          {activeRoute === 'guide' && APP_CONFIG.features.statusGuide && (
            <StatusGuideView t={t} />
          )}

          {activeRoute === 'settings' && (
            <SettingsView
              t={t}
              settings={settings}
              parcels={parcels}
              onUpdate={handleUpdateSettings}
              onImportParcels={importParcels}
              onOpenArchive={() => setActiveRoute('archive')}
              onStartTour={() => setShowTour(true)}
              onToast={showToast}
            />
          )}
        </Suspense>
      </main>

      <Footer t={t} />

      <BottomNav
        t={t}
        lang={settings.language}
        activeRoute={activeRoute}
        onNavigate={(r) => {
          setActiveRoute(r);
          window.scrollTo({ top: 0, behavior: settings.reducedMotion ? 'auto' : 'smooth' });
        }}
      />

      <Suspense fallback={null}>
        {showAddModal && (
          <AddParcelModal
            t={t}
            lang={settings.language}
            reducedMotion={settings.reducedMotion}
            onAdd={handleAddParcel}
            onClose={() => setShowAddModal(false)}
          />
        )}

        {selectedParcel && (
          <ParcelDetailSheet
            parcel={selectedParcel}
            lang={settings.language}
            t={t}
            accent={settings.accent}
            staleAlertDays={settings.staleAlertDays}
            reducedMotion={settings.reducedMotion}
            pushAvailable={serverConfig.capabilities.pushNotifications}
            liveTrackingAvailable={serverConfig.capabilities.liveTracking && APP_CONFIG.features.liveTracking}
            onRefreshOne={refreshOne}
            onClose={() => setSelectedParcelId(null)}
            onUpdate={(id, patch) => {
              updateParcel(id, patch);
              showToast(t.toast.updated);
            }}
            onMarkDelivered={handleMarkDelivered}
            onToggleArchive={handleToggleArchive}
            onDelete={deleteParcel}
            onToast={showToast}
          />
        )}

        {showTour && APP_CONFIG.features.onboardingTour && (
          <OnboardingTour lang={settings.language} onClose={() => setShowTour(false)} />
        )}
      </Suspense>

      {showAuthModal && (
        <AuthModal
          lang={settings.language}
          onSignIn={signIn}
          onSignUp={signUp}
          onClose={() => setShowAuthModal(false)}
          onSuccess={showToast}
        />
      )}

      {undoItem ? (
        <Toast
          message={t.toast.deleted}
          actionLabel={t.toast.undo}
          onAction={undoDelete}
          onDismiss={dismissUndo}
        />
      ) : toast ? (
        <Toast
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          onDismiss={() => setToast(null)}
        />
      ) : null}
    </div>
  );
}
