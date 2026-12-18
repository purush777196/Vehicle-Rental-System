import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Building2,
  Calendar,
  CheckCircle2,
  FileCheck,
  Fuel,
  Gauge,
  Heart,
  MapPin,
  Scale,
  Shield,
  Users,
} from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { favoriteService } from '../../services/favoriteService';
import { isApprovedActiveVehicle, vehicleService } from '../../services/vehicleService';
import type { Vehicle } from '../../types/domain';
import { ImageGallery } from '../../components/common/ImageGallery';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { RatingStars } from '../../components/ui/RatingStars';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { VehicleCard } from '../../components/common/VehicleCard';
import { CATEGORY_IMAGE_MAP } from '../../utils/vehicleImages';
import { formatDate, formatINR } from '../../utils/formatters';
import { calculateBookingPrice } from '../../utils/bookingCalculator';

export const VehicleDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    vehicles,
    owners,
    reviews,
    favoriteVehicleIds,
    compareVehicleIds,
    toggleCompare,
    recordRecentlyViewed,
    checkVehicleAvailability,
  } = useMockRepository();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [pickupDate, setPickupDate] = useState('2026-12-20T09:00');
  const [returnDate, setReturnDate] = useState('2026-12-22T09:00');

  const loadVehicle = useCallback(async () => {
    if (!id) {
      setVehicle(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const found = await vehicleService.getVehicleById(id, true);
      setVehicle(found ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load vehicle details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadVehicle();
  }, [loadVehicle, vehicles]);

  useEffect(() => {
    if (vehicle) {
      recordRecentlyViewed(vehicle.id);
    }
  }, [vehicle, recordRecentlyViewed]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6" aria-label="Loading vehicle details">
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-4">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
          <div className="lg:col-span-5 space-y-4">
            <Skeleton className="h-80 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <ErrorState title="Unable to load vehicle details" message={error} onRetry={() => void loadVehicle()} />
      </div>
    );
  }

  if (!vehicle) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 space-y-4">
        <EmptyState
          title="Vehicle Not Found"
          description="This vehicle is unavailable, pending approval, or has been archived from active listings."
          actionLabel="Back to Catalog"
          onAction={() => navigate('/vehicles')}
        />
      </div>
    );
  }

  const isFav = favoriteVehicleIds.includes(vehicle.id);
  const isCmp = compareVehicleIds.includes(vehicle.id);
  const owner = owners.find((o) => o.id === vehicle.ownerId);
  const vehicleReviews = reviews.filter((r) => r.vehicleId === vehicle.id);
  const similar = vehicles
    .filter((v) => v.category === vehicle.category && v.id !== vehicle.id && isApprovedActiveVehicle(v))
    .slice(0, 3);

  const avail = checkVehicleAvailability(vehicle.id, pickupDate, returnDate);
  const isCurrentlyBookable = vehicle.status === 'AVAILABLE' && avail.available;
  const quote = calculateBookingPrice({
    vehicle,
    pickupDate,
    returnDate,
    durationType: 'DAILY',
    selectedAddonIds: [],
    insurancePlan: 'STANDARD',
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={vehicle.status} />
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold uppercase">
              {vehicle.category}
            </span>
            <span className="text-xs font-mono text-slate-500">{vehicle.registrationNumber}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {vehicle.name} ({vehicle.year})
          </h1>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            Brand: <span className="text-slate-800 dark:text-slate-200 font-semibold">{vehicle.brand}</span> • Model:{' '}
            <span className="text-slate-800 dark:text-slate-200 font-semibold">{vehicle.model}</span> • Color:{' '}
            <span className="text-slate-800 dark:text-slate-200 font-semibold">{vehicle.color}</span>
          </p>
          <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#2563EB]" /> Pickup: {vehicle.locationName}
            </span>
            <RatingStars rating={vehicle.rating} count={vehicle.reviewCount} />
            <span>Hosted by {owner?.businessName || vehicle.ownerName}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void favoriteService.toggleFavorite(vehicle.id, vehicle.name);
            }}
            leftIcon={<Heart className={`h-4 w-4 ${isFav ? 'fill-red-500 text-red-500' : ''}`} />}
          >
            {isFav ? 'Saved' : 'Favorite'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => toggleCompare(vehicle.id)}
            leftIcon={<Scale className="h-4 w-4" />}
          >
            {isCmp ? 'In Compare' : 'Compare'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <ImageGallery
            images={vehicle.images}
            alt={vehicle.name}
            fallbackImage={CATEGORY_IMAGE_MAP[vehicle.category]}
          />

          <Card className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500">Fuel</p>
              <p className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                <Fuel className="h-4 w-4 text-[#2563EB]" /> {vehicle.fuelType}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Transmission</p>
              <p className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                <Gauge className="h-4 w-4 text-[#2563EB]" /> {vehicle.transmission}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Seating</p>
              <p className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                <Users className="h-4 w-4 text-[#2563EB]" /> {vehicle.seatingCapacity} Seats
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Mileage / Range</p>
              <p className="text-sm font-bold mt-0.5">
                {vehicle.fuelType === 'ELECTRIC' ? `${vehicle.mileageKmpl} km` : `${vehicle.mileageKmpl} km/l`}
              </p>
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-base font-bold">Features, Amenities & Description</h2>
            <div className="flex flex-wrap gap-2">
              {vehicle.features.map((f) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" /> {f}
                </span>
              ))}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 pt-2">{vehicle.description}</p>
          </Card>

          {/* Vehicle Owner Summary */}
          <Card className="space-y-3" data-testid="vehicle-owner-summary">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#2563EB]" /> Vehicle Owner Summary
              </h2>
              {owner && <StatusBadge status={owner.verificationStatus} />}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="text-slate-500">Fleet Partner</p>
                <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                  {owner?.businessName || vehicle.ownerName}
                </p>
                <p className="text-slate-500 mt-0.5">
                  Host: {owner?.name || vehicle.ownerName} • {owner?.city || vehicle.city}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-slate-500">Rating</p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {owner ? `${owner.rating.toFixed(1)} ★` : `${vehicle.rating.toFixed(1)} ★`}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Acceptance</p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {owner ? `${owner.acceptanceRate}%` : '95%'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Fleet</p>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {owner ? `${owner.vehicleCount} units` : 'Verified'}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold">Security Deposit, Insurance & Rental Policies</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Shield className="h-4 w-4 text-[#16A34A]" /> Insurance Information
                </p>
                <p className="mt-1">
                  Insured by {vehicle.insuranceProvider} (Policy {vehicle.insurancePolicyNumber}, valid through{' '}
                  {formatDate(vehicle.insuranceExpiry)}). Optional Zero-Dep upgrade at checkout.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="font-bold text-slate-900 dark:text-white">Refundable Security Deposit</p>
                <p className="mt-1">
                  {formatINR(vehicle.pricing.securityDeposit)} held during trip and released within 24–48 hrs post inspection.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300 pt-1">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FileCheck className="h-4 w-4 text-[#2563EB]" /> Rental Terms
                </p>
                <ul className="space-y-1 list-disc list-inside">
                  <li>Minimum booking: {vehicle.pricing.minRentalHours} hours • Max: {vehicle.pricing.maxRentalDays} days</li>
                  <li>Original Driving Licence & verified KYC required at pickup</li>
                  <li>Return with matching fuel/charge level to avoid refueling charges</li>
                </ul>
                <Link to="/terms" className="inline-block text-[#2563EB] font-semibold hover:underline pt-1">
                  View full Terms →
                </Link>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">Cancellation Policy</p>
                <ul className="space-y-1 list-disc list-inside">
                  <li>Free cancellation up to 24 hours before scheduled pickup</li>
                  <li>20% fee applies for cancellations within 24 hours of pickup</li>
                  <li>50% fee retained for no-show beyond the 2-hour pickup window</li>
                </ul>
                <Link
                  to="/cancellation-policy"
                  className="inline-block text-[#2563EB] font-semibold hover:underline pt-1"
                >
                  Read Cancellation Policy →
                </Link>
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Customer Ratings & Reviews ({vehicleReviews.length})</h2>
              <RatingStars rating={vehicle.rating} count={vehicle.reviewCount} />
            </div>
            {vehicleReviews.length === 0 ? (
              <p className="text-xs text-slate-500">No written reviews yet for this unit.</p>
            ) : (
              <div className="space-y-3">
                {vehicleReviews.map((rev) => (
                  <div key={rev.id} className="border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold">{rev.customerName}</span>
                        <span className="text-[11px] text-slate-400 ml-2">{formatDate(rev.createdAt)}</span>
                      </div>
                      <RatingStars rating={rev.rating} />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{rev.comment}</p>
                    {rev.ownerReply && (
                      <p className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-900 rounded-lg px-2.5 py-1.5 mt-2">
                        <strong>Owner reply:</strong> {rev.ownerReply}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Pricing & Availability Widget */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <Card className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center bg-slate-50 dark:bg-slate-900 p-3 rounded-xl">
              <div>
                <p className="text-[10px] uppercase text-slate-400">Hourly</p>
                <p className="text-sm font-bold tabular-nums">{formatINR(vehicle.pricing.hourlyRate)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Daily</p>
                <p className="text-sm font-bold text-[#2563EB] tabular-nums">{formatINR(vehicle.pricing.dailyRate)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Weekly</p>
                <p className="text-sm font-bold tabular-nums">{formatINR(vehicle.pricing.weeklyRate)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Monthly</p>
                <p className="text-sm font-bold tabular-nums">{formatINR(vehicle.pricing.monthlyRate, true)}</p>
              </div>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Pickup Location</span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">{vehicle.locationName}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Fleet Status</span>
                <StatusBadge status={vehicle.status} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
                <Calendar className="h-4 w-4 text-[#2563EB]" /> Availability Check
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="details-pickup" className="text-[11px] font-semibold text-slate-500">
                    Pickup
                  </label>
                  <input
                    id="details-pickup"
                    type="datetime-local"
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="details-return" className="text-[11px] font-semibold text-slate-500">
                    Return
                  </label>
                  <input
                    id="details-return"
                    type="datetime-local"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                  />
                </div>
              </div>
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold ${
                  isCurrentlyBookable
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                }`}
              >
                {isCurrentlyBookable
                  ? 'Available for selected dates'
                  : vehicle.status !== 'AVAILABLE'
                    ? `Currently ${vehicle.status.replace(/_/g, ' ').toLowerCase()}`
                    : `Unavailable (${avail.conflictRef})`}
              </div>
            </div>

            {quote.validDates ? (
              <div className="space-y-2 text-xs border-t border-slate-200 dark:border-slate-800 pt-4">
                <div className="flex justify-between">
                  <span>Rental ({quote.billableDays} days)</span>
                  <span className="font-semibold tabular-nums">{formatINR(quote.baseAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Standard Shield Insurance</span>
                  <span className="font-semibold tabular-nums">{formatINR(quote.insuranceAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (18%)</span>
                  <span className="font-semibold tabular-nums">{formatINR(quote.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-200 dark:border-slate-800">
                  <span>Estimated Total</span>
                  <span className="text-[#2563EB] tabular-nums">{formatINR(quote.totalPayable)}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#DC2626]">{quote.errorMessage}</p>
            )}

            <Button
              size="lg"
              className="w-full"
              disabled={!isCurrentlyBookable || !quote.validDates}
              onClick={() =>
                navigate(
                  `/customer/book?vehicleId=${vehicle.id}&pickup=${encodeURIComponent(pickupDate)}&return=${encodeURIComponent(returnDate)}`
                )
              }
            >
              Book Now
            </Button>
          </Card>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-bold">Similar Vehicles</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {similar.map((s) => (
              <VehicleCard
                key={s.id}
                vehicle={s}
                isFavorite={favoriteVehicleIds.includes(s.id)}
                isCompared={compareVehicleIds.includes(s.id)}
                onToggleFavorite={(vid) => {
                  void favoriteService.toggleFavorite(vid, s.name);
                }}
                onToggleCompare={toggleCompare}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
