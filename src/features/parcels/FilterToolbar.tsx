import React from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import { TranslationDict } from '../../i18n';
import { FilterTab, SortOption, StoreFilter } from '../../types/parcel';

interface FilterToolbarProps {
  t: TranslationDict;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
  storeFilter: StoreFilter;
  onStoreChange: (store: StoreFilter) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  hideTabs?: boolean;
}

export const FilterToolbar: React.FC<FilterToolbarProps> = ({
  t,
  searchQuery,
  onSearchChange,
  activeTab,
  onTabChange,
  storeFilter,
  onStoreChange,
  sortBy,
  onSortChange,
  isRefreshing,
  onRefresh,
  hideTabs = false,
}) => {
  const tabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: t.filters.all },
    { id: 'active', label: t.filters.active },
    { id: 'algeria', label: t.filters.algeria },
    { id: 'delivered', label: t.filters.delivered },
    { id: 'alert', label: t.filters.alert },
  ];

  return (
    <div className="space-y-3">
      {/* Row 1: Search + Store + Sort + Refresh */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            dir="auto"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.filters.searchPlaceholder}
            className="w-full h-11 rounded-2xl glass-panel ps-10 pe-9 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[var(--accent)] focus:outline-none transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute top-1/2 -translate-y-1/2 end-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={storeFilter}
            onChange={(e) => onStoreChange(e.target.value as StoreFilter)}
            aria-label={t.addModal.storeLabel}
            className="h-11 rounded-2xl glass-panel px-3.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:border-[var(--accent)] focus:outline-none cursor-pointer flex-1 sm:flex-initial"
          >
            <option value="all">{t.filters.allStores}</option>
            <option value="aliexpress">{t.filters.aliexpress}</option>
            <option value="temu">{t.filters.temu}</option>
            <option value="other">{t.filters.other}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label={t.filters.sortLabel}
            className="h-11 rounded-2xl glass-panel px-3.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:border-[var(--accent)] focus:outline-none cursor-pointer flex-1 sm:flex-initial"
          >
            <option value="updated_desc">{t.filters.sortUpdated}</option>
            <option value="oldest_first">{t.filters.sortOldest}</option>
            <option value="days_desc">{t.filters.sortDays}</option>
            <option value="name_asc">{t.filters.sortName}</option>
          </select>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label={t.hero.refresh}
            title={t.hero.refresh}
            className="w-11 h-11 rounded-2xl glass-panel flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-[var(--accent)]/50 hover:text-[var(--accent)] active:scale-95 transition shrink-0 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Row 2: Interactive segmented status filter tabs */}
      {!hideTabs && (
        <div
          role="tablist"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`min-h-[38px] px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'bg-white/60 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200/70 dark:border-slate-800/80'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
