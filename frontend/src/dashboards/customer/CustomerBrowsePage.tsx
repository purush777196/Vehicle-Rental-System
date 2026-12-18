import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, LayoutGrid, List, MapPin, Scale, Search, Sparkles, Tag, X } from 'lucide-react';
import { ENV } from '../../config/env';
import { useMockRepository } from '../../mocks/mockRepository';
import {
  isApprovedActiveVehicle,
  matchesVehicleSearch,
  vehicleService,
} from '../../services/vehicleService';
import type { Vehicle, VehicleCategory } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { VehicleCard } from '../../components/common/VehicleCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Tabs, type TabItem } from '../../components/ui/Tabs';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';

type CatalogTabCategory = 'ALL' | 'CAR' | 'BIKE' | 'SUV' | 'SCOOTER' | 'LUXURY' | 'ELECTRIC';
type SortOption = 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING';

interface SearchSuggestion {
  value: string;
  type: 'Vehicle' | 'Brand' | 'Category' | 'Location';
}

const CATEGORY_TABS: Array<{ id: CatalogTabCategory; label: string }> = [
  { id: 'ALL', label: 'All Vehicles' },
  { id: 'CAR', label: 'Cars' },
  { id: 'BIKE', label: 'Bikes' },
  { id: 'SUV', label: 'SUVs' },
  { id: 'SCOOTER', label: 'Scooters' },
  { id: 'LUXURY', label: 'Luxury' },
  { id: 'ELECTRIC', label: 'Electric Vehicles' },
];

const HELPFUL_SUGGESTIONS = ['Hyundai Creta', 'Bengaluru', 'Mumbai', 'SUV', 'ELECTRIC', 'Royal Enfield'];
const SEARCH_HISTORY_KEY = 'drivesphere-vehicle-search-history-v1';
const MAX_HISTORY_ITEMS = 6;
const PAGE_SIZE = 9;

function readSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeSearchHistory(items: string[]) {
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function parseCategoryParam(raw: string | null): CatalogTabCategory {
  if (raw && CATEGORY_TABS.some((t) => t.id === raw)) {
    return raw as CatalogTabCategory;
  }
  return 'ALL';
}

function parseSortParam(raw: string | null): SortOption {
  if (raw === 'PRICE_ASC' || raw === 'PRICE_DESC' || raw === 'RATING' || raw === 'POPULAR') {
    return raw;
  }
  return 'POPULAR';
}

export const CustomerBrowsePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    vehicles: repoVehicles,
    favoriteVehicleIds,
    compareVehicleIds,
    recentlyViewedIds,
    toggleFavorite,
    toggleCompare,
  } = useMockRepository();

  const initialQuery = searchParams.get('q') || '';
  const initialCategory = parseCategoryParam(searchParams.get('category'));
  const initialSort = parseSortParam(searchParams.get('sort'));
  const initialPage = Math.max(1, Number(searchParams.get('page')) || 1);

  const [catalogVehicles, setCatalogVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<CatalogTabCategory>(initialCategory);
  const [sortBy, setSortBy] = useState<SortOption>(initialSort);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(initialPage);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => readSearchHistory());
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const recordSearchTerm = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setSearchHistory((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        MAX_HISTORY_ITEMS
      );
      writeSearchHistory(next);
      return next;
    });
  }, []);

  // 300ms debounced search
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      if (searchInput.trim().length >= 2) {
        recordSearchTerm(searchInput);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, recordSearchTerm]);

  // Preserve search query, category, sort, and page in URL parameters
  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (debouncedSearch.trim()) nextParams.set('q', debouncedSearch.trim());
    if (activeCategory !== 'ALL') nextParams.set('category', activeCategory);
    if (sortBy !== 'POPULAR') nextParams.set('sort', sortBy);
    if (page > 1) nextParams.set('page', String(page));

    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true });
    }
  }, [debouncedSearch, activeCategory, sortBy, page, searchParams, setSearchParams]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const items = await vehicleService.listVehicles({
        search: debouncedSearch.trim() || undefined,
        category: activeCategory,
        sortBy,
        onlyApprovedActive: true,
      });
      setCatalogVehicles(items.filter(isApprovedActiveVehicle));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vehicle catalog.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, activeCategory, sortBy]);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles, repoVehicles]);

  const allApprovedVehicles = useMemo(
    () => repoVehicles.filter(isApprovedActiveVehicle),
    [repoVehicles]
  );

  const tabItems: TabItem[] = useMemo(() => {
    const baseSource = ENV.USE_MOCK_API ? allApprovedVehicles : catalogVehicles;
    return CATEGORY_TABS.map((tab) => ({
      id: tab.id,
      label: tab.label,
      count:
        tab.id === 'ALL'
          ? baseSource.length
          : baseSource.filter((v) => v.category === (tab.id as VehicleCategory)).length,
    }));
  }, [allApprovedVehicles, catalogVehicles]);

  const filtered = useMemo(() => {
    if (!ENV.USE_MOCK_API) {
      return catalogVehicles.filter(isApprovedActiveVehicle);
    }

    let items = allApprovedVehicles;
    if (activeCategory !== 'ALL') {
      items = items.filter((v) => v.category === activeCategory);
    }
    if (debouncedSearch.trim()) {
      items = items.filter((v) => matchesVehicleSearch(v, debouncedSearch));
    }
    return [...items].sort((a, b) => {
      if (sortBy === 'PRICE_ASC') return a.pricing.dailyRate - b.pricing.dailyRate;
      if (sortBy === 'PRICE_DESC') return b.pricing.dailyRate - a.pricing.dailyRate;
      if (sortBy === 'RATING') return b.rating - a.rating;
      return b.totalTrips - a.totalTrips;
    });
  }, [allApprovedVehicles, catalogVehicles, activeCategory, debouncedSearch, sortBy]);

  const suggestions: SearchSuggestion[] = useMemo(() => {
    const pool = ENV.USE_MOCK_API ? allApprovedVehicles : catalogVehicles;
    const q = searchInput.trim().toLowerCase();
    const seen = new Set<string>();
    const results: SearchSuggestion[] = [];

    const pushSuggestion = (value: string, type: SearchSuggestion['type']) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return;
      if (!q || key.includes(q)) {
        seen.add(key);
        results.push({ value, type });
      }
    };

    for (const v of pool) {
      pushSuggestion(v.brand, 'Brand');
      pushSuggestion(v.name, 'Vehicle');
      pushSuggestion(v.category, 'Category');
      pushSuggestion(v.city, 'Location');
      pushSuggestion(v.locationName, 'Location');
      if (results.length >= 8) break;
    }

    return results.slice(0, 8);
  }, [allApprovedVehicles, catalogVehicles, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedVehicles = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const recent = allApprovedVehicles.filter((v) => recentlyViewedIds.includes(v.id)).slice(0, 3);

  const applyImmediateSearch = (term: string) => {
    setSearchInput(term);
    setDebouncedSearch(term);
    setPage(1);
    setDropdownOpen(false);
    if (term.trim().length >= 2) {
      recordSearchTerm(term);
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
    setDropdownOpen(false);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setActiveCategory('ALL');
    setSortBy('POPULAR');
    setPage(1);
    setDropdownOpen(false);
  };

  const handleClearHistory = () => {
    setSearchHistory([]);
    writeSearchHistory([]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discover Fleet"
        subtitle="Browse approved, active vehicles by brand, model, category, or pickup location."
        actions={
          <Link to="/compare">
            <Button variant="outline" size="sm" leftIcon={<Scale className="h-4 w-4" />}>
              Compare ({compareVehicleIds.length})
            </Button>
          </Link>
        }
      />

      <div className="space-y-4">
        <Tabs
          items={tabItems}
          activeId={activeCategory}
          onChange={(id) => {
            setActiveCategory(id as CatalogTabCategory);
            setPage(1);
          }}
        />

        <Card className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div ref={searchContainerRef} className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                role="combobox"
                aria-label="Search vehicles"
                aria-expanded={dropdownOpen}
                aria-autocomplete="list"
                value={searchInput}
                onFocus={() => setDropdownOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDropdownOpen(false);
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    applyImmediateSearch(searchInput);
                  }
                }}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                  setDropdownOpen(true);
                }}
                placeholder="Search by brand, model, category, city, or pickup hub..."
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-9 text-sm"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={handleClearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {dropdownOpen && suggestions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Search suggestions"
                  className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-elevated z-30 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800"
                >
                  {suggestions.map((item) => (
                    <button
                      key={`${item.type}-${item.value}`}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyImmediateSearch(item.value)}
                      className="w-full px-3.5 py-2.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-100 flex items-center gap-2 truncate">
                        {item.type === 'Location' ? (
                          <MapPin className="h-3.5 w-3.5 text-[#3B82F6] shrink-0" />
                        ) : item.type === 'Category' ? (
                          <Tag className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                        ) : (
                          <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">{item.value}</span>
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {item.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Sort vehicles"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as SortOption);
                  setPage(1);
                }}
                className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="POPULAR">Most Popular</option>
                <option value="PRICE_ASC">Price: Low to High</option>
                <option value="PRICE_DESC">Price: High to Low</option>
                <option value="RATING">Top Rated</option>
              </select>

              <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {searchHistory.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                <Clock className="h-3.5 w-3.5" /> Recent searches:
              </span>
              {searchHistory.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => applyImmediateSearch(term)}
                  className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-[#2563EB] dark:hover:bg-blue-950/50 transition-colors font-medium"
                >
                  {term}
                </button>
              ))}
              <button
                type="button"
                onClick={handleClearHistory}
                className="text-[11px] font-semibold text-slate-400 hover:text-[#DC2626] ml-1"
              >
                Clear history
              </button>
            </div>
          )}
        </Card>
      </div>

      {!loading && !error && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p data-testid="matching-vehicle-count" className="font-medium">
            <span className="font-bold text-slate-900 dark:text-white">{filtered.length}</span>{' '}
            {filtered.length === 1 ? 'matching vehicle' : 'matching vehicles'}
            {debouncedSearch.trim() ? ` for "${debouncedSearch.trim()}"` : ''}
          </p>
          {(debouncedSearch.trim() || activeCategory !== 'ALL') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-[#2563EB] hover:underline"
            >
              Clear all filters
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div
          aria-label="Loading vehicles"
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
              : 'space-y-4'
          }
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="space-y-3 p-4">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Unable to load vehicle catalog" message={error} onRetry={() => void loadVehicles()} />
      ) : (
        <>
          {recent.length > 0 && activeCategory === 'ALL' && !debouncedSearch.trim() && safePage === 1 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#F59E0B]" /> Recently Viewed & Personalized Picks
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {recent.map((v) => (
                  <VehicleCard
                    key={`recent-${v.id}`}
                    vehicle={v}
                    isFavorite={favoriteVehicleIds.includes(v.id)}
                    isCompared={compareVehicleIds.includes(v.id)}
                    onToggleFavorite={toggleFavorite}
                    onToggleCompare={toggleCompare}
                  />
                ))}
              </div>
            </div>
          )}

          {pagedVehicles.length === 0 ? (
            <div className="space-y-4">
              <EmptyState
                title="No matching vehicles found"
                description={
                  debouncedSearch.trim()
                    ? `No approved active listings matched "${debouncedSearch.trim()}". Try a different brand, city, category, or clear your search.`
                    : 'Try switching vehicle categories or clearing your search query to browse all approved listings.'
                }
                actionLabel="Reset Filters"
                onAction={handleResetFilters}
              />
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <span className="text-slate-500">Try searching:</span>
                {HELPFUL_SUGGESTIONS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setActiveCategory('ALL');
                      applyImmediateSearch(term);
                    }}
                    className="px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#2563EB] hover:text-[#2563EB] font-medium transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div
                data-testid="vehicle-catalog-container"
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
                    : 'flex flex-col gap-4'
                }
              >
                {pagedVehicles.map((v) => (
                  <VehicleCard
                    key={v.id}
                    vehicle={v}
                    viewMode={viewMode}
                    isFavorite={favoriteVehicleIds.includes(v.id)}
                    isCompared={compareVehicleIds.includes(v.id)}
                    onToggleFavorite={toggleFavorite}
                    onToggleCompare={toggleCompare}
                  />
                ))}
              </div>

              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};
