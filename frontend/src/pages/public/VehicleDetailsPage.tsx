import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Fuel,
  Gauge,
  Heart,
  MapPin,
  Scale,
  Shield,
  Users,
} from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { ImageGallery } from '../../components/common/ImageGallery';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { RatingStars } from '../../components/ui/RatingStars';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { VehicleCard } from '../../components/common/VehicleCard';
import { formatINR } from '../../utils/formatters';
import { calculateBookingPrice } from '../../utils/bookingCalculator';
import { toast } from 'sonner';

export const VehicleDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    vehicles,
    reviews,
    favoriteVehicleIds,
    compareVehicleIds,
    toggleFavorite,
    toggleCompare,
    recordRecentlyViewed,
    checkVehicleAvailability,
  } = useMockRepository();

  const vehicle = vehicles.find((v) => v.id === id);
  const [pickupDate, setPickupDate] = useState('2026-12-20T09:00');
  const [returnDate, setReturnDate] = useState('2026-12-22T09:00');

  useEffect(() => {
    if (vehicle) {
      recordRecentlyViewed(vehicle.id);
    }
  }, [vehicle, recordRecentlyViewed]);

  if (!vehicle) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Vehicle Not Found</h1>
        <p className="text-sm text-slate-500">This vehicle may have been archived or removed.</p>
        <Link to="/vehicles">
          <Button>Back to Catalog</Button>
        </Link>
      </div>
    );
  }

  const isFav = favoriteVehicleIds.includes(vehicle.id);
  const isCmp = compareVehicleIds.includes(vehicle.id);
  const vehicleReviews = reviews.filter((r) => r.vehicleId === vehicle.id);
  const similar = vehicles
    .filter((v) => v.category === vehicle.category && v.id !== vehicle.id && !v.archived)
    .slice(0, 3);

  const avail = checkVehicleAvailability(vehicle.id, pickupDate, returnDate);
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
          <div className="flex items-center gap-2.5">
            <StatusBadge status={vehicle.status} />
            <span className="text-xs font-mono text-slate-500">{vehicle.registrationNumber}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            {vehicle.name} ({vehicle.year})
          </h1>
          <div className="flex flex-wrap items-center gap-4 mt-1 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#2563EB]" /> {vehicle.locationName}
            </span>
            <RatingStars rating={vehicle.rating} count={vehicle.reviewCount} />
            <span>Hosted by {vehicle.ownerName}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              toggleFavorite(vehicle.id);
              toast.success(isFav ? 'Removed from favorites' : 'Added to favorites');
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
          <ImageGallery images={vehicle.images} alt={vehicle.name} />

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
            <h2 className="text-base font-bold">Features & Comfort</h2>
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

          <Card className="space-y-3">
            <h2 className="text-base font-bold">Rental Terms, Insurance & Cancellation</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Shield className="h-4 w-4 text-[#16A34A]" /> Insurance Coverage
                </p>
                <p className="mt-1">
                  Insured by {vehicle.insuranceProvider} (Policy {vehicle.insurancePolicyNumber}). Optional Zero-Dep upgrade at checkout.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                <p className="font-bold text-slate-900 dark:text-white">Refundable Security Deposit</p>
                <p className="mt-1">
                  {formatINR(vehicle.pricing.securityDeposit)} held during trip and released within 24–48 hrs post inspection.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Cancellation Policy: Free cancellation up to 24 hours prior to pickup. Valid original Driving Licence required at handover.
            </p>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-bold">Customer Reviews ({vehicleReviews.length})</h2>
            {vehicleReviews.length === 0 ? (
              <p className="text-xs text-slate-500">No written reviews yet for this unit.</p>
            ) : (
              <div className="space-y-3">
                {vehicleReviews.map((rev) => (
                  <div key={rev.id} className="border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{rev.customerName}</span>
                      <RatingStars rating={rev.rating} />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Pricing & Availability Widget */}
        <div className="lg:col-span-5 space-y-5 sticky top-20">
          <Card className="space-y-5">
            <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 dark:bg-slate-900 p-3 rounded-xl">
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

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
                <Calendar className="h-4 w-4 text-[#2563EB]" /> Availability Check
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-500">Pickup</label>
                  <input
                    type="datetime-local"
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-500">Return</label>
                  <input
                    type="datetime-local"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full h-9 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                  />
                </div>
              </div>
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold ${
                  avail.available
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                }`}
              >
                {avail.available
                  ? 'Available for selected dates in Demo Repository'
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
              disabled={!avail.available || !quote.validDates}
              onClick={() =>
                navigate(`/customer/book?vehicleId=${vehicle.id}&pickup=${encodeURIComponent(pickupDate)}&return=${encodeURIComponent(returnDate)}`)
              }
            >
              Book Now in Customer Portal
            </Button>
          </Card>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-xl font-bold">Similar Vehicles</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {similar.map((s) => (
              <VehicleCard key={s.id} vehicle={s} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
