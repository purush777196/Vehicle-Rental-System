import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGrid, List, Scale, Search, Sparkles } from 'lucide-react';
import { ENV } from '../../config/env';
import { useMockRepository } from '../../mocks/mockRepository';
import { isApprovedActiveVehicle, vehicleService } from '../../services/vehicleService';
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

const CATEGORY_TABS: Array<{ id: CatalogTabCategory; label: string }> = [
  { id: 'ALL', label: 'All Vehicles' },
  { id: 'CAR', label: 'Cars' },
  { id: 'BIKE', label: 'Bikes' },
  { id: 'SUV', label: 'SUVs' },
  { id: 'SCOOTER', label: 'Scooters' },
  { id: 'LUXURY', label: 'Luxury' },
  { id: 'ELECTRIC', label: 'Electric Vehicles' },
];

const PAGE_SIZE = 9;

export const CustomerBrowsePage: React.FC = () => {
  const {
    vehicles: repoVehicles,
    favoriteVehicleIds,
    compareVehicleIds,
    recentlyViewedIds,
    toggleFavorite,
    toggleCompare,
  } = useMockRepository();

  const [catalogVehicles, setCatalogVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<CatalogTabCategory>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('POPULAR');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const items = await vehicleService.listVehicles({ onlyApprovedActive: true });
      setCatalogVehicles(items.filter(isApprovedActiveVehicle));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vehicle catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles, repoVehicles]);

  const approvedVehicles = useMemo(() => {
    const source = ENV.USE_MOCK_API ? repoVehicles : catalogVehicles;
    return source.filter(isApprovedActiveVehicle);
  }, [catalogVehicles, repoVehicles]);

  const tabItems: TabItem[] = useMemo(
    () =>
      CATEGORY_TABS.map((tab) => ({
        id: tab.id,
        label: tab.label,
        count:
          tab.id === 'ALL'
            ? approvedVehicles.length
            : approvedVehicles.filter((v) => v.category === (tab.id as VehicleCategory)).length,
      })),
    [approvedVehicles]
  );

  const filtered = useMemo(() => {
    let items = approvedVehicles;

    if (activeCategory !== 'ALL') {
      items = items.filter((v) => v.category === activeCategory);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.brand.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.city.toLowerCase().includes(q)
      );
    }

    return [...items].sort((a, b) => {
      if (sortBy === 'PRICE_ASC') return a.pricing.dailyRate - b.pricing.dailyRate;
      if (sortBy === 'PRICE_DESC') return b.pricing.dailyRate - a.pricing.dailyRate;
      if (sortBy === 'RATING') return b.rating - a.rating;
      return b.totalTrips - a.totalTrips;
    });
  }, [approvedVehicles, activeCategory, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedVehicles = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const recent = approvedVehicles.filter((v) => recentlyViewedIds.includes(v.id)).slice(0, 3);

  const handleResetFilters = () => {
    setSearch('');
    setActiveCategory('ALL');
    setSortBy('POPULAR');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discover Fleet"
        subtitle="Browse approved, active vehicles by category, compare models, and book instantly."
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

        <Card className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search vehicles"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by brand, model, or city..."
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3 text-sm"
            />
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
        </Card>
      </div>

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
          {recent.length > 0 && activeCategory === 'ALL' && !search.trim() && safePage === 1 && (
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
            <EmptyState
              title="No matching vehicles found"
              description="Try switching vehicle categories or clearing your search query to browse all approved listings."
              actionLabel="Reset Filters"
              onAction={handleResetFilters}
            />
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
