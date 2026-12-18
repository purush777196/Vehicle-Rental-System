import React, { useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Filter, LayoutGrid, List, Scale, Search, SlidersHorizontal, X } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import type { FuelType, TransmissionType, VehicleCategory } from '../../types/domain';
import { VehicleCard } from '../../components/common/VehicleCard';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState } from '../../components/ui/EmptyState';
import { Drawer } from '../../components/ui/Drawer';

const CATEGORIES: Array<{ value: VehicleCategory | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'CAR', label: 'Cars & Sedans' },
  { value: 'SUV', label: 'SUVs' },
  { value: 'ELECTRIC', label: 'Electric (EV)' },
  { value: 'LUXURY', label: 'Luxury' },
  { value: 'BIKE', label: 'Bikes' },
  { value: 'SCOOTER', label: 'Scooters' },
  { value: 'VAN', label: 'Vans & MPVs' },
  { value: 'COMMERCIAL', label: 'Commercial' },
];

export const VehicleListingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { vehicles, branches, favoriteVehicleIds, compareVehicleIds, toggleFavorite, toggleCompare } = useMockRepository();

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState<VehicleCategory | 'ALL'>((searchParams.get('category') as VehicleCategory) || 'ALL');
  const [city, setCity] = useState(searchParams.get('city') || 'ALL');
  const [fuelType, setFuelType] = useState<FuelType | 'ALL'>('ALL');
  const [transmission, setTransmission] = useState<TransmissionType | 'ALL'>('ALL');
  const [maxPrice, setMaxPrice] = useState<number>(16000);
  const [minSeats, setMinSeats] = useState<number>(0);
  const [minRating, setMinRating] = useState<number>(0);
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [durationFilter, setDurationFilter] = useState<'DAILY' | 'HOURLY' | 'WEEKLY' | 'MONTHLY'>('DAILY');
  const [sortBy, setSortBy] = useState<'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING'>('POPULAR');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const pageSize = 9;

  const clearFilters = () => {
    setSearch('');
    setCategory('ALL');
    setCity('ALL');
    setFuelType('ALL');
    setTransmission('ALL');
    setMaxPrice(16000);
    setMinSeats(0);
    setMinRating(0);
    setOnlyAvailable(false);
    setDurationFilter('DAILY');
    setPage(1);
  };

  const filtered = useMemo(() => {
    let list = vehicles.filter((v) => !v.archived);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.brand.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.city.toLowerCase().includes(q)
      );
    }
    if (category !== 'ALL') list = list.filter((v) => v.category === category);
    if (city !== 'ALL') list = list.filter((v) => v.city === city);
    if (fuelType !== 'ALL') list = list.filter((v) => v.fuelType === fuelType);
    if (transmission !== 'ALL') list = list.filter((v) => v.transmission === transmission);
    if (maxPrice < 16000) list = list.filter((v) => v.pricing.dailyRate <= maxPrice);
    if (minSeats > 0) list = list.filter((v) => v.seatingCapacity >= minSeats);
    if (minRating > 0) list = list.filter((v) => v.rating >= minRating);
    if (onlyAvailable) list = list.filter((v) => v.status === 'AVAILABLE');

    return [...list].sort((a, b) => {
      if (sortBy === 'PRICE_ASC') return a.pricing.dailyRate - b.pricing.dailyRate;
      if (sortBy === 'PRICE_DESC') return b.pricing.dailyRate - a.pricing.dailyRate;
      if (sortBy === 'RATING') return b.rating - a.rating;
      return b.totalTrips - a.totalTrips;
    });
  }, [vehicles, search, category, city, fuelType, transmission, maxPrice, minSeats, minRating, onlyAvailable, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const filterPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#2563EB]" /> Filters
        </h3>
        <button type="button" onClick={clearFilters} className="text-xs font-semibold text-[#2563EB] hover:underline">
          Clear All
        </button>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase text-slate-500">Category</label>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as VehicleCategory | 'ALL');
            setPage(1);
          }}
          className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase text-slate-500">City / Hub</label>
        <select
          value={city}
          onChange={(e) => {
            setCity(e.target.value);
            setPage(1);
          }}
          className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="ALL">All Locations</option>
          {branches.map((b) => (
            <option key={b.id} value={b.city}>
              {b.city}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold">
          <span className="uppercase text-slate-500">Max Daily Rate</span>
          <span className="text-[#2563EB]">₹{maxPrice.toLocaleString('en-IN')}</span>
        </div>
        <input
          type="range"
          min={500}
          max={16000}
          step={500}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
          }}
          className="w-full accent-[#2563EB]"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase text-slate-500">Fuel Type</label>
        <select
          value={fuelType}
          onChange={(e) => {
            setFuelType(e.target.value as FuelType | 'ALL');
            setPage(1);
          }}
          className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="ALL">All Fuel Types</option>
          <option value="PETROL">Petrol</option>
          <option value="DIESEL">Diesel</option>
          <option value="ELECTRIC">Electric</option>
          <option value="HYBRID">Hybrid</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold uppercase text-slate-500">Transmission</label>
        <select
          value={transmission}
          onChange={(e) => {
            setTransmission(e.target.value as TransmissionType | 'ALL');
            setPage(1);
          }}
          className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
        >
          <option value="ALL">All Transmissions</option>
          <option value="AUTOMATIC">Automatic</option>
          <option value="MANUAL">Manual</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-semibold uppercase text-slate-500">Min Seats</label>
          <select
            value={minSeats}
            onChange={(e) => setMinSeats(Number(e.target.value))}
            className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
          >
            <option value={0}>Any</option>
            <option value={2}>2+</option>
            <option value={5}>5+</option>
            <option value={7}>7+</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-semibold uppercase text-slate-500">Min Rating</label>
          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
          >
            <option value={0}>Any</option>
            <option value={4}>4.0+</option>
            <option value={4.5}>4.5+</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold uppercase text-slate-500">Rental Duration Plan</label>
        <select
          value={durationFilter}
          onChange={(e) => setDurationFilter(e.target.value as typeof durationFilter)}
          className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-sm"
        >
          <option value="HOURLY">Hourly Flex</option>
          <option value="DAILY">Daily Rental</option>
          <option value="WEEKLY">Weekly Value</option>
          <option value="MONTHLY">Monthly Subscription</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
        <input
          type="checkbox"
          checked={onlyAvailable}
          onChange={(e) => {
            setOnlyAvailable(e.target.checked);
            setPage(1);
          }}
          className="rounded accent-[#2563EB]"
        />
        Show Available Now Only
      </label>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">Explore DriveSphere Fleet</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {filtered.length} vehicles matched • Compare up to 4 models side-by-side
          </p>
        </div>
        {compareVehicleIds.length > 0 && (
          <Link to="/compare">
            <Button variant="secondary" size="sm" leftIcon={<Scale className="h-4 w-4" />}>
              Compare ({compareVehicleIds.length})
            </Button>
          </Link>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#0F172A] p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by vehicle name, brand, model, or city..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="lg:hidden"
            leftIcon={<SlidersHorizontal className="h-4 w-4" />}
            onClick={() => setMobileFilterOpen(true)}
          >
            Filters
          </Button>
          <select
            aria-label="Sort vehicles"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="POPULAR">Sort: Most Popular</option>
            <option value="PRICE_ASC">Price: Low to High</option>
            <option value="PRICE_DESC">Price: High to Low</option>
            <option value="RATING">Highest Rated</option>
          </select>
          <div className="hidden sm:flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={`p-2.5 ${viewMode === 'grid' ? 'bg-[#2563EB] text-white' : 'text-slate-500'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`p-2.5 ${viewMode === 'list' ? 'bg-[#2563EB] text-white' : 'text-slate-500'}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sticky top-20">
          {filterPanel}
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {paged.length === 0 ? (
            <EmptyState
              title="No vehicles match these filters"
              description="Reset your filters or broaden your budget range to view more vehicles across India."
              actionLabel="Clear All Filters"
              onAction={clearFilters}
            />
          ) : (
            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5' : 'space-y-4'}>
              {paged.map((v) => (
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
          )}

          <Pagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      </div>

      <Drawer open={mobileFilterOpen} onClose={() => setMobileFilterOpen(false)} title="Filter Vehicles">
        {filterPanel}
        <Button className="w-full mt-6" onClick={() => setMobileFilterOpen(false)} leftIcon={<X className="h-4 w-4" />}>
          Apply Filters ({filtered.length})
        </Button>
      </Drawer>
    </div>
  );
};
