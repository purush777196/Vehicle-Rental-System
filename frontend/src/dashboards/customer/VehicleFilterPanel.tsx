import React from 'react';
import { Filter } from 'lucide-react';
import type { FuelType, TransmissionType } from '../../types/domain';
import type { CatalogFilterState, FilterCategoryOption } from '../../services/vehicleService';
import { Button } from '../../components/ui/Button';

const FUEL_OPTIONS: Array<{ value: FuelType; label: string }> = [
  { value: 'PETROL', label: 'Petrol' },
  { value: 'DIESEL', label: 'Diesel' },
  { value: 'ELECTRIC', label: 'Electric' },
  { value: 'CNG', label: 'CNG' },
  { value: 'HYBRID', label: 'Hybrid' },
];

const TRANSMISSION_OPTIONS: Array<{ value: TransmissionType; label: string }> = [
  { value: 'MANUAL', label: 'Manual' },
  { value: 'AUTOMATIC', label: 'Automatic' },
];

const CATEGORY_SELECT_OPTIONS: Array<{ value: FilterCategoryOption; label: string }> = [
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

interface VehicleFilterPanelProps {
  filters: CatalogFilterState;
  availableBrands: string[];
  availableCities: string[];
  activeFilterCount: number;
  onUpdate: (patch: Partial<CatalogFilterState>) => void;
  onClearAll: () => void;
}

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export const VehicleFilterPanel: React.FC<VehicleFilterPanelProps> = ({
  filters,
  availableBrands,
  availableCities,
  activeFilterCount,
  onUpdate,
  onClearAll,
}) => {
  const hasInvalidDateRange =
    Boolean(filters.pickupDate && filters.returnDate) &&
    new Date(filters.pickupDate).getTime() >= new Date(filters.returnDate).getTime();

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#2563EB]" />
          Filters
          {activeFilterCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-[#2563EB] text-[11px] font-bold">
              {activeFilterCount}
            </span>
          )}
        </h3>
        {activeFilterCount > 0 && (
          <Button type="button" variant="ghost" size="sm" onClick={onClearAll}>
            Clear All Filters
          </Button>
        )}
      </div>

      {/* Category */}
      <div className="space-y-1.5">
        <label htmlFor="filter-category" className="text-xs font-semibold uppercase text-slate-500">
          Vehicle Category
        </label>
        <select
          id="filter-category"
          aria-label="Category filter"
          value={filters.category}
          onChange={(e) => onUpdate({ category: e.target.value as FilterCategoryOption })}
          className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
        >
          {CATEGORY_SELECT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Min / Max Price */}
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold uppercase text-slate-500">
          Daily Price Range (INR)
        </span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="sr-only">
              Min Price (INR)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min={0}
              placeholder="Min ₹"
              aria-label="Min Price (INR)"
              value={filters.minPrice}
              onChange={(e) => onUpdate({ minPrice: e.target.value })}
              className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="sr-only">
              Max Price (INR)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min={0}
              placeholder="Max ₹"
              aria-label="Max Price (INR)"
              value={filters.maxPrice}
              onChange={(e) => onUpdate({ maxPrice: e.target.value })}
              className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Fuel Type (Multi-select) */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase text-slate-500">Fuel Type</span>
        <div className="grid grid-cols-2 gap-1.5">
          {FUEL_OPTIONS.map((fuel) => {
            const checked = filters.fuelTypes.includes(fuel.value);
            return (
              <label
                key={fuel.value}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  checked
                    ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30 text-[#2563EB] font-semibold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    onUpdate({ fuelTypes: toggleArrayItem(filters.fuelTypes, fuel.value) })
                  }
                  className="rounded border-slate-300 text-[#2563EB]"
                />
                <span>{fuel.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Transmission (Multi-select) */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase text-slate-500">Transmission</span>
        <div className="grid grid-cols-2 gap-1.5">
          {TRANSMISSION_OPTIONS.map((tr) => {
            const checked = filters.transmissions.includes(tr.value);
            return (
              <label
                key={tr.value}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  checked
                    ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/30 text-[#2563EB] font-semibold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    onUpdate({ transmissions: toggleArrayItem(filters.transmissions, tr.value) })
                  }
                  className="rounded border-slate-300 text-[#2563EB]"
                />
                <span>{tr.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Seating & Rating */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label htmlFor="filter-seats" className="text-xs font-semibold uppercase text-slate-500">
            Seating
          </label>
          <select
            id="filter-seats"
            aria-label="Seating Capacity"
            value={filters.minSeats}
            onChange={(e) => onUpdate({ minSeats: Number(e.target.value) })}
            className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
          >
            <option value={0}>Any Seats</option>
            <option value={2}>2+ Seats</option>
            <option value={4}>4+ Seats</option>
            <option value={5}>5+ Seats</option>
            <option value={7}>7+ Seats</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="filter-rating" className="text-xs font-semibold uppercase text-slate-500">
            Min Rating
          </label>
          <select
            id="filter-rating"
            aria-label="Minimum Rating"
            value={filters.minRating}
            onChange={(e) => onUpdate({ minRating: Number(e.target.value) })}
            className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
          >
            <option value={0}>Any Rating</option>
            <option value={4}>4.0+ ★</option>
            <option value={4.5}>4.5+ ★</option>
            <option value={4.8}>4.8+ ★</option>
          </select>
        </div>
      </div>

      {/* Brand (Multi-select) & Model */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase text-slate-500">Brand</span>
        <div className="max-h-36 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
          {availableBrands.map((brand) => {
            const checked = filters.brands.includes(brand);
            return (
              <label
                key={brand}
                className="flex items-center gap-2 px-2 py-1 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onUpdate({ brands: toggleArrayItem(filters.brands, brand) })}
                  className="rounded border-slate-300 text-[#2563EB]"
                />
                <span>{brand}</span>
              </label>
            );
          })}
        </div>
        <div className="space-y-1 pt-1">
          <label htmlFor="filter-model" className="text-xs font-semibold uppercase text-slate-500">
            Model
          </label>
          <input
            id="filter-model"
            type="text"
            aria-label="Model filter"
            placeholder="e.g. Creta, Swift, Nexon"
            value={filters.model}
            onChange={(e) => onUpdate({ model: e.target.value })}
            className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
          />
        </div>
      </div>

      {/* Pickup Location (Multi-select) */}
      <div className="space-y-2">
        <span className="block text-xs font-semibold uppercase text-slate-500">Pickup Location</span>
        <div className="max-h-36 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
          {availableCities.map((city) => {
            const checked = filters.cities.includes(city);
            return (
              <label
                key={city}
                className="flex items-center gap-2 px-2 py-1 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onUpdate({ cities: toggleArrayItem(filters.cities, city) })}
                  className="rounded border-slate-300 text-[#2563EB]"
                />
                <span>{city}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Rental Date Availability */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <span className="block text-xs font-semibold uppercase text-slate-500">
          Rental Date Availability
        </span>
        <div className="space-y-2">
          <div>
            <label htmlFor="filter-pickup-date" className="block text-[11px] text-slate-500 mb-1">
              Pickup Date
            </label>
            <input
              id="filter-pickup-date"
              type="date"
              aria-label="Pickup Date"
              value={filters.pickupDate}
              onChange={(e) => onUpdate({ pickupDate: e.target.value })}
              className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
            />
          </div>
          <div>
            <label htmlFor="filter-return-date" className="block text-[11px] text-slate-500 mb-1">
              Return Date
            </label>
            <input
              id="filter-return-date"
              type="date"
              aria-label="Return Date"
              value={filters.returnDate}
              onChange={(e) => onUpdate({ returnDate: e.target.value })}
              className="w-full h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
            />
          </div>
          {hasInvalidDateRange && (
            <p className="text-[11px] text-[#DC2626] font-medium" role="alert">
              Return date must be after pickup date.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
