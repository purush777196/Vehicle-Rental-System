import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Scale, Trash2, X } from 'lucide-react';
import { ENV } from '../../config/env';
import { useMockRepository } from '../../mocks/mockRepository';
import { isApprovedActiveVehicle, vehicleService } from '../../services/vehicleService';
import type { Vehicle } from '../../types/domain';
import { CATEGORY_IMAGE_MAP, vehicleImageUrl } from '../../utils/vehicleImages';
import { formatINR } from '../../utils/formatters';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { RatingStars } from '../../components/ui/RatingStars';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Switch } from '../../components/ui/Switch';

interface ComparisonRow {
  key: string;
  label: string;
  comparableValue: (v: Vehicle) => string;
  render: (v: Vehicle, lowestDailyRate: number | null) => React.ReactNode;
}

export const CompareVehiclesPage: React.FC = () => {
  const navigate = useNavigate();
  const { vehicles: repoVehicles, compareVehicleIds, toggleCompare, clearCompare } = useMockRepository();

  const [fetchedVehicles, setFetchedVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(!ENV.USE_MOCK_API);
  const [error, setError] = useState('');
  const [showDifferencesOnly, setShowDifferencesOnly] = useState(false);

  const loadVehicles = useCallback(async () => {
    if (ENV.USE_MOCK_API) return;
    setLoading(true);
    setError('');
    try {
      const list = await vehicleService.listVehicles({ onlyApprovedActive: true });
      setFetchedVehicles(list.filter(isApprovedActiveVehicle));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load vehicles for comparison.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  const sourceVehicles = ENV.USE_MOCK_API ? repoVehicles : fetchedVehicles;

  const compared = useMemo(() => {
    const dedupedIds = Array.from(new Set(compareVehicleIds)).slice(0, 4);
    const map = new Map(sourceVehicles.map((v) => [v.id, v]));
    return dedupedIds
      .map((id) => map.get(id))
      .filter((v): v is Vehicle => Boolean(v && isApprovedActiveVehicle(v)));
  }, [sourceVehicles, compareVehicleIds]);

  const lowestDailyRate = useMemo(() => {
    if (compared.length === 0) return null;
    return Math.min(...compared.map((v) => v.pricing.dailyRate));
  }, [compared]);

  const rows: ComparisonRow[] = useMemo(
    () => [
      {
        key: 'brand',
        label: 'Brand',
        comparableValue: (v) => v.brand,
        render: (v) => <span className="font-semibold text-slate-900 dark:text-white">{v.brand}</span>,
      },
      {
        key: 'model',
        label: 'Model',
        comparableValue: (v) => v.model,
        render: (v) => <span>{v.model} ({v.year})</span>,
      },
      {
        key: 'category',
        label: 'Category',
        comparableValue: (v) => v.category,
        render: (v) => (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold uppercase">
            {v.category}
          </span>
        ),
      },
      {
        key: 'availability',
        label: 'Availability',
        comparableValue: (v) => v.status,
        render: (v) => <StatusBadge status={v.status} />,
      },
      {
        key: 'rating',
        label: 'Customer Rating',
        comparableValue: (v) => `${v.rating}-${v.reviewCount}`,
        render: (v) => <RatingStars rating={v.rating} count={v.reviewCount} />,
      },
      {
        key: 'hourlyPrice',
        label: 'Hourly Price',
        comparableValue: (v) => String(v.pricing.hourlyRate),
        render: (v) => <span className="tabular-nums font-medium">{formatINR(v.pricing.hourlyRate)}/hr</span>,
      },
      {
        key: 'dailyPrice',
        label: 'Daily Price',
        comparableValue: (v) => String(v.pricing.dailyRate),
        render: (v, minDaily) => {
          const isLowest = minDaily !== null && v.pricing.dailyRate === minDaily;
          return (
            <div
              className={`inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-xl ${
                isLowest
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] font-extrabold'
                  : 'text-[#2563EB] font-bold'
              }`}
            >
              <span className="tabular-nums">{formatINR(v.pricing.dailyRate)}/day</span>
              {isLowest && compared.length > 1 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#16A34A] text-white text-[10px] font-bold uppercase">
                  <Check className="h-3 w-3" /> Lowest Price
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: 'weeklyPrice',
        label: 'Weekly Price',
        comparableValue: (v) => String(v.pricing.weeklyRate),
        render: (v) => <span className="tabular-nums font-medium">{formatINR(v.pricing.weeklyRate)}/wk</span>,
      },
      {
        key: 'monthlyPrice',
        label: 'Monthly Price',
        comparableValue: (v) => String(v.pricing.monthlyRate),
        render: (v) => <span className="tabular-nums font-medium">{formatINR(v.pricing.monthlyRate)}/mo</span>,
      },
      {
        key: 'deposit',
        label: 'Security Deposit',
        comparableValue: (v) => String(v.pricing.securityDeposit),
        render: (v) => <span className="tabular-nums font-medium">{formatINR(v.pricing.securityDeposit)}</span>,
      },
      {
        key: 'insurance',
        label: 'Insurance',
        comparableValue: (v) => `${v.insuranceProvider}-${v.insurancePolicyNumber}`,
        render: (v) => (
          <div className="text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">{v.insuranceProvider}</p>
            <p className="text-slate-500 font-mono">{v.insurancePolicyNumber}</p>
          </div>
        ),
      },
      {
        key: 'fuelType',
        label: 'Fuel Type',
        comparableValue: (v) => v.fuelType,
        render: (v) => <span>{v.fuelType}</span>,
      },
      {
        key: 'transmission',
        label: 'Transmission',
        comparableValue: (v) => v.transmission,
        render: (v) => <span>{v.transmission}</span>,
      },
      {
        key: 'mileage',
        label: 'Mileage / Range',
        comparableValue: (v) => String(v.mileageKmpl),
        render: (v) => (
          <span className="tabular-nums">
            {v.fuelType === 'ELECTRIC' ? `${v.mileageKmpl} km range` : `${v.mileageKmpl} km/l`}
          </span>
        ),
      },
      {
        key: 'seating',
        label: 'Seating Capacity',
        comparableValue: (v) => String(v.seatingCapacity),
        render: (v) => <span>{v.seatingCapacity} Seats</span>,
      },
      {
        key: 'location',
        label: 'Pickup Location',
        comparableValue: (v) => v.locationName,
        render: (v) => <span className="text-xs">{v.locationName}</span>,
      },
      {
        key: 'features',
        label: 'Features',
        comparableValue: (v) => [...v.features].sort().join('|'),
        render: (v) => (
          <div className="flex flex-wrap gap-1">
            {v.features.map((f) => (
              <span
                key={f}
                className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-200"
              >
                {f}
              </span>
            ))}
          </div>
        ),
      },
    ],
    [compared.length]
  );

  const visibleRows = useMemo(() => {
    if (!showDifferencesOnly || compared.length < 2) {
      return rows;
    }
    return rows.filter((row) => new Set(compared.map((v) => row.comparableValue(v))).size > 1);
  }, [rows, showDifferencesOnly, compared]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Scale className="h-6 w-6 text-[#2563EB]" />
              Vehicle Comparison
            </h1>
            <span
              data-testid="compare-selected-count"
              className="px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] text-xs font-bold"
            >
              {compared.length} / 4 Selected
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Compare specifications, INR pricing, deposits, insurance, and features side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {compared.length >= 2 && (
            <Switch
              checked={showDifferencesOnly}
              onChange={setShowDifferencesOnly}
              label="Show Differences Only"
            />
          )}
          <Link to="/vehicles">
            <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Browse Vehicles
            </Button>
          </Link>
          {compared.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearCompare}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Clear All
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <Card className="p-6 space-y-4" aria-label="Loading vehicle comparison">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </Card>
      ) : error ? (
        <ErrorState title="Unable to load vehicle comparison" message={error} onRetry={() => void loadVehicles()} />
      ) : compared.length === 0 ? (
        <EmptyState
          title="No vehicles selected for comparison"
          description="Select up to 4 approved vehicles from the catalog using the Compare button on any vehicle card."
          actionLabel="Browse Vehicles"
          onAction={() => navigate('/vehicles')}
          icon={<Scale className="h-6 w-6 text-[#2563EB]" />}
        />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="compare-table">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                <th className="p-4 text-xs uppercase tracking-wider text-slate-500 w-44 sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">
                  Specification
                </th>
                {compared.map((v) => (
                  <th key={v.id} className="p-4 min-w-[230px] align-top">
                    <div className="relative rounded-xl overflow-hidden bg-slate-900 mb-2.5 h-32">
                      <img
                        src={vehicleImageUrl(v.images[0] || CATEGORY_IMAGE_MAP[v.category])}
                        alt={v.name}
                        onError={(e) => {
                          e.currentTarget.src = CATEGORY_IMAGE_MAP[v.category] || '/images/car.svg';
                        }}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        aria-label={`Remove ${v.name} from comparison`}
                        onClick={() => toggleCompare(v.id)}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-950/70 text-white hover:bg-[#DC2626] transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <Link to={`/vehicles/${v.id}`} className="font-bold text-slate-900 dark:text-white hover:text-[#2563EB] block">
                      {v.name}
                    </Link>
                    <p className="text-xs font-normal text-slate-500 mt-0.5">
                      {v.brand} • {v.category}
                    </p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={compared.length + 1} className="p-8 text-center text-sm text-slate-500">
                    All compared attributes are identical for the selected vehicles. Disable{' '}
                    <strong>Show Differences Only</strong> to view all specifications.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr key={row.key}>
                    <td className="p-4 font-semibold text-slate-600 dark:text-slate-300 sticky left-0 bg-white dark:bg-[#0F172A] z-10">
                      {row.label}
                    </td>
                    {compared.map((v) => (
                      <td key={`${row.key}-${v.id}`} className="p-4 align-top">
                        {row.render(v, lowestDailyRate)}
                      </td>
                    ))}
                  </tr>
                ))
              )}

              <tr className="bg-slate-50/60 dark:bg-slate-900/40">
                <td className="p-4 font-semibold text-slate-600 dark:text-slate-300 sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">
                  Actions
                </td>
                {compared.map((v) => (
                  <td key={`action-${v.id}`} className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/vehicles/${v.id}`}>
                        <Button variant="outline" size="sm">
                          View Details
                        </Button>
                      </Link>
                      <Link to={`/customer/book?vehicleId=${v.id}`}>
                        <Button size="sm" disabled={v.status !== 'AVAILABLE'}>
                          {v.status === 'AVAILABLE' ? 'Book Now' : 'Unavailable'}
                        </Button>
                      </Link>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};
