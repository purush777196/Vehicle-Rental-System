import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Scale, Search, X } from 'lucide-react';
import { ENV } from '../../config/env';
import { useMockRepository } from '../../mocks/mockRepository';
import { favoriteService } from '../../services/favoriteService';
import { isApprovedActiveVehicle, matchesVehicleSearch } from '../../services/vehicleService';
import type { Vehicle, VehicleCategory } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { VehicleCard } from '../../components/common/VehicleCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';

type FavoriteSortOption = 'RECENT' | 'PRICE_ASC' | 'PRICE_DESC';

const CATEGORY_OPTIONS: Array<{ value: VehicleCategory | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'CAR', label: 'Cars' },
  { value: 'BIKE', label: 'Bikes' },
  { value: 'SUV', label: 'SUVs' },
  { value: 'SCOOTER', label: 'Scooters' },
  { value: 'LUXURY', label: 'Luxury' },
  { value: 'ELECTRIC', label: 'Electric Vehicles' },
  { value: 'VAN', label: 'Vans' },
  { value: 'COMMERCIAL', label: 'Commercial' },
];

export const CustomerFavoritesPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    vehicles,
    favoriteVehicleIds,
    compareVehicleIds,
    toggleCompare,
  } = useMockRepository();

  const [loading, setLoading] = useState(!ENV.USE_MOCK_API);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<VehicleCategory | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<FavoriteSortOption>('RECENT');

  const syncFavorites = useCallback(async () => {
    if (ENV.USE_MOCK_API) return;
    setLoading(true);
    setError('');
    try {
      await favoriteService.getMyFavorites();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load favorite vehicles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void syncFavorites();
  }, [syncFavorites]);

  // Preserve favoriteVehicleIds order (most recently added first) and prevent duplicates
  const savedVehicles: Vehicle[] = useMemo(() => {
    const dedupedIds = Array.from(new Set(favoriteVehicleIds));
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
    return dedupedIds
      .map((id) => vehicleMap.get(id))
      .filter((v): v is Vehicle => Boolean(v && isApprovedActiveVehicle(v)));
  }, [vehicles, favoriteVehicleIds]);

  const filteredFavorites = useMemo(() => {
    let items = savedVehicles;

    if (category !== 'ALL') {
      items = items.filter((v) => v.category === category);
    }
    if (search.trim()) {
      items = items.filter((v) => matchesVehicleSearch(v, search));
    }

    if (sortBy === 'PRICE_ASC') {
      return [...items].sort((a, b) => a.pricing.dailyRate - b.pricing.dailyRate);
    }
    if (sortBy === 'PRICE_DESC') {
      return [...items].sort((a, b) => b.pricing.dailyRate - a.pricing.dailyRate);
    }
    return items;
  }, [savedVehicles, category, search, sortBy]);

  const handleToggleFavorite = (vehicleId: string) => {
    const target = vehicles.find((v) => v.id === vehicleId);
    void favoriteService.toggleFavorite(vehicleId, target?.name);
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('ALL');
    setSortBy('RECENT');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Favorites & Wishlist"
        subtitle="Your saved vehicles for quick price comparison and instant booking."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="favorites-total-count"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-bold text-[#DC2626]"
            >
              <Heart className="h-3.5 w-3.5 fill-current" />
              {savedVehicles.length} {savedVehicles.length === 1 ? 'Saved Vehicle' : 'Saved Vehicles'}
            </span>
            <Link to="/compare">
              <Button size="sm" leftIcon={<Scale className="h-4 w-4" />}>
                Open Full Comparison ({compareVehicleIds.length})
              </Button>
            </Link>
          </div>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5" aria-label="Loading favorites">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={idx} className="space-y-3 p-4">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-9 w-full" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Unable to load wishlist" message={error} onRetry={() => void syncFavorites()} />
      ) : savedVehicles.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Tap the heart icon on any vehicle in the catalog to save it here for easy comparison and quick booking."
          actionLabel="Browse Vehicles"
          onAction={() => navigate('/customer/browse')}
          icon={<Heart className="h-6 w-6 text-red-500" />}
        />
      ) : (
        <>
          <Card className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search favorites"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search saved vehicles by brand, model, or city..."
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-9 text-sm"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear favorites search"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter favorites by category"
                value={category}
                onChange={(e) => setCategory(e.target.value as VehicleCategory | 'ALL')}
                className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort favorites"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as FavoriteSortOption)}
                className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="RECENT">Recently Added</option>
                <option value="PRICE_ASC">Price: Low to High</option>
                <option value="PRICE_DESC">Price: High to Low</option>
              </select>
            </div>
          </Card>

          {filteredFavorites.length === 0 ? (
            <EmptyState
              title="No matching favorites found"
              description="No saved vehicles match your current search or category filter."
              actionLabel="Reset Filters"
              onAction={resetFilters}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" data-testid="favorites-grid">
              {filteredFavorites.map((v) => (
                <VehicleCard
                  key={v.id}
                  vehicle={v}
                  isFavorite
                  isCompared={compareVehicleIds.includes(v.id)}
                  onToggleFavorite={handleToggleFavorite}
                  onToggleCompare={toggleCompare}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
