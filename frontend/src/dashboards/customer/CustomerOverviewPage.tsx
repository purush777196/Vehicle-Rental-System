import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  CalendarCheck,
  CalendarPlus,
  Car,
  Clock,
  Coins,
  Copy,
  Heart,
  IndianRupee,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Tag,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ENV } from '../../config/env';
import { favoriteService } from '../../services/favoriteService';
import { getEffectiveVerificationStatus, userService } from '../../services/userService';
import { isApprovedActiveVehicle } from '../../services/vehicleService';
import type { CustomerProfile } from '../../types/domain';
import { useAppStore } from '../../store/appStore';
import { useMockRepository } from '../../mocks/mockRepository';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { PageHeader } from '../../components/common/PageHeader';
import { VehicleCard } from '../../components/common/VehicleCard';
import { ProgressBar } from '../../components/ui/Skeleton';
import { computeCustomerRentalAnalytics } from '../../utils/customerAnalytics';
import { computePointsSummary, getTierProgress } from '../../utils/loyaltyRules';
import { formatDate, formatDateTime, formatINR, formatNumberIN } from '../../utils/formatters';

export const CustomerOverviewPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const {
    bookings,
    coupons,
    customers,
    loyaltyTransactions,
    payments,
    vehicles,
    favoriteVehicleIds,
    toggleCompare,
    compareVehicleIds,
  } = useMockRepository();

  const todayKey = new Date().toISOString().slice(0, 10);
  const availableOffers = coupons
    .filter((c) => c.active && c.validUntil >= todayKey && c.usageCount < c.usageLimit)
    .slice(0, 3);

  const favoriteVehicles = Array.from(new Set(favoriteVehicleIds))
    .map((id) => vehicles.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v && isApprovedActiveVehicle(v)));

  const myCustomerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';
  const mockProfile = customers.find((c) => c.id === myCustomerId) || customers[0];
  const [liveProfile, setLiveProfile] = useState<CustomerProfile | null>(null);

  useEffect(() => {
    if (ENV.USE_MOCK_API) return;
    let active = true;
    userService
      .getMyProfile(myCustomerId)
      .then((data) => {
        if (active) setLiveProfile(data);
      })
      .catch(() => {
        // Keep fallback state if profile summary request fails
      });
    return () => {
      active = false;
    };
  }, [myCustomerId]);

  const profileSummary = ENV.USE_MOCK_API ? mockProfile : liveProfile || mockProfile;
  const displayName = profileSummary?.name || currentUser?.name || 'Aarav Sharma';

  const myBookings = bookings.filter((b) => b.customerId === myCustomerId || b.customerId === 'cust-01');
  const activeCount = myBookings.filter((b) => b.status === 'ACTIVE').length;
  const upcoming = myBookings.filter((b) => ['PENDING', 'CONFIRMED', 'READY_FOR_PICKUP'].includes(b.status));
  const completedCount = myBookings.filter((b) => b.status === 'COMPLETED').length;
  const cancelledCount = myBookings.filter((b) => b.status === 'CANCELLED').length;
  const totalSpend = myBookings
    .filter((b) => b.status !== 'CANCELLED' && b.status !== 'REJECTED')
    .reduce((sum, b) => sum + b.totalAmount, 0);

  const nextTrip = upcoming[0];
  const recommended = vehicles.filter((v) => v.status === 'AVAILABLE' && v.isRecommended).slice(0, 3);
  const loyaltySummary = computePointsSummary(loyaltyTransactions, myCustomerId);
  const loyaltyProgress = getTierProgress(loyaltySummary.earnedPoints);
  const analyticsPreview = computeCustomerRentalAnalytics({
    customerId: myCustomerId,
    bookings,
    payments,
    period: 'YEARLY',
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${displayName}`}
        subtitle="Manage your reservations, upcoming pickups, saved fleet, and invoices."
        actions={
          <>
            <Link to="/customer/analytics">
              <Button variant="outline" size="sm" leftIcon={<BarChart3 className="h-4 w-4" />}>
                Rental Analytics
              </Button>
            </Link>
            <Link to="/customer/browse">
              <Button variant="outline" size="sm" leftIcon={<Car className="h-4 w-4" />}>
                Browse Fleet
              </Button>
            </Link>
            <Link to="/customer/book">
              <Button size="sm" leftIcon={<CalendarPlus className="h-4 w-4" />}>
                New Booking
              </Button>
            </Link>
          </>
        }
      />

      {profileSummary && (
        <Card className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="h-12 w-12 rounded-full bg-[#2563EB] text-white font-bold text-sm flex items-center justify-center shrink-0">
              {profileSummary.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">{profileSummary.name}</h2>
                <StatusBadge status={getEffectiveVerificationStatus(profileSummary)} />
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#2563EB]">
                  {profileSummary.loyaltyTier}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" /> {profileSummary.email}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {profileSummary.phone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {[profileSummary.city, profileSummary.state].filter(Boolean).join(', ')}
                  {profileSummary.pinCode ? ` - ${profileSummary.pinCode}` : ''}
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Emergency: {profileSummary.emergencyContactName}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/customer/profile#driving-licence">
              <Button variant="outline" size="sm" leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}>
                Driving Licence
              </Button>
            </Link>
            <Link to="/customer/profile">
              <Button variant="outline" size="sm" leftIcon={<Pencil className="h-3.5 w-3.5" />}>
                Manage Profile
              </Button>
            </Link>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard title="Total Bookings" value={myBookings.length} icon={<CalendarCheck className="h-5 w-5" />} />
        <StatCard title="Active Rentals" value={activeCount} accentColor="green" icon={<Car className="h-5 w-5" />} />
        <StatCard title="Upcoming" value={upcoming.length} accentColor="amber" icon={<Clock className="h-5 w-5" />} />
        <StatCard title="Completed" value={completedCount} accentColor="blue" icon={<CalendarCheck className="h-5 w-5" />} />
        <StatCard title="Cancelled" value={cancelledCount} accentColor="red" icon={<XCircle className="h-5 w-5" />} />
        <StatCard title="Total Spend" value={formatINR(totalSpend, true)} accentColor="slate" icon={<IndianRupee className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Upcoming Booking Countdown</h2>
            {nextTrip && <StatusBadge status={nextTrip.status} />}
          </div>
          {nextTrip ? (
            <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <p className="font-bold text-slate-900 dark:text-white">{nextTrip.vehicleName}</p>
                <span className="text-xs font-mono text-[#2563EB]">{nextTrip.referenceCode}</span>
              </div>
              <p className="text-xs text-slate-500">Pickup: {formatDateTime(nextTrip.pickupDate)}</p>
              <p className="text-xs text-slate-500">Location: {nextTrip.pickupLocation}</p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                <span>Handover OTP: <strong className="font-mono text-[#2563EB]">{nextTrip.otpCode}</strong></span>
                <Link to="/customer/bookings" className="font-semibold text-[#2563EB] hover:underline">
                  Manage Trip →
                </Link>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No upcoming pickups scheduled. Ready for your next drive?</p>
          )}
          <div className="pt-2 space-y-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5" data-testid="dashboard-favorites-summary">
                <Heart className="h-4 w-4 text-red-500 fill-red-500" /> {favoriteVehicles.length}{' '}
                {favoriteVehicles.length === 1 ? 'Favorite Vehicle' : 'Favorite Vehicles'}
              </span>
              <Link to="/customer/favorites" className="text-[#2563EB] font-semibold hover:underline">
                View Wishlist →
              </Link>
            </div>
            {favoriteVehicles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {favoriteVehicles.slice(0, 3).map((fav) => (
                  <Link
                    key={fav.id}
                    to={`/vehicles/${fav.id}`}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-[#2563EB] transition-colors"
                  >
                    {fav.name}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <h2 className="text-base font-bold">Recent Activity</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {myBookings.slice(0, 5).map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {b.vehicleName} <span className="text-xs font-mono text-slate-400">({b.referenceCode})</span>
                  </p>
                  <p className="text-xs text-slate-500">{formatDateTime(b.pickupDate)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums">{formatINR(b.totalAmount)}</span>
                  <StatusBadge status={b.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#2563EB]" /> Rental Analytics
          </h2>
          <Link to="/customer/analytics" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View Full Expense & Booking Analytics →
          </Link>
        </div>
        <Card className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
          <div>
            <p className="text-xs text-slate-500">Total Rental Expenses</p>
            <p className="text-lg font-extrabold tabular-nums">{formatINR(analyticsPreview.totalRentalExpenses)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total Rental Days</p>
            <p className="text-lg font-extrabold tabular-nums">{formatNumberIN(analyticsPreview.totalRentalDays)} days</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Promo Savings</p>
            <p className="text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
              {formatINR(analyticsPreview.totalDiscountsSaved)}
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">Refunded</p>
              <p className="text-lg font-extrabold tabular-nums text-[#16A34A]">
                {formatINR(analyticsPreview.totalRefundedAmount)}
              </p>
            </div>
            <Link to="/customer/analytics">
              <Button size="sm" variant="outline">
                Details
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Award className="h-5 w-5 text-[#2563EB]" /> Loyalty & Rewards
          </h2>
          <Link to="/customer/loyalty" className="text-xs font-semibold text-[#2563EB] hover:underline">
            Open Rewards Dashboard →
          </Link>
        </div>
        <Card className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-4 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#2563EB]">
              <Coins className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Available Points</p>
              <p className="text-xl font-extrabold tabular-nums">
                {formatNumberIN(loyaltySummary.availablePoints)} pts
              </p>
              <p className="text-[11px] font-semibold text-[#2563EB]">{loyaltySummary.currentTier} Tier</p>
            </div>
          </div>
          <div className="md:col-span-5">
            <ProgressBar
              value={loyaltyProgress.progressPercent}
              color="blue"
              label={
                loyaltyProgress.nextTier
                  ? `${formatNumberIN(loyaltyProgress.pointsToNext)} pts to ${loyaltyProgress.nextTier}`
                  : 'Platinum Top Tier Unlocked'
              }
            />
          </div>
          <div className="md:col-span-3 flex md:justify-end">
            <Link to="/customer/loyalty">
              <Button size="sm" variant="outline">
                Redeem Rewards
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Tag className="h-5 w-5 text-[#2563EB]" /> Available Offers
          </h2>
          <Link to="/customer/offers" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View all offers & usage history →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {availableOffers.map((coupon) => (
            <Card key={coupon.id} className="flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#2563EB]">
                    {coupon.code}
                  </span>
                  <span className="text-xs font-bold text-[#16A34A]">
                    {coupon.discountType === 'PERCENT'
                      ? `${coupon.discountValue}% OFF`
                      : `${formatINR(coupon.discountValue)} OFF`}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{coupon.description}</p>
                <p className="text-[11px] text-slate-500">
                  Min {formatINR(coupon.minOrderAmount)} • Expires {formatDate(coupon.validUntil)}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  leftIcon={<Copy className="h-3.5 w-3.5" />}
                  onClick={() => {
                    navigator.clipboard?.writeText(coupon.code);
                    toast.success(`Copied coupon ${coupon.code}`);
                  }}
                >
                  Copy
                </Button>
                <Link to={`/customer/book?coupon=${encodeURIComponent(coupon.code)}`} className="flex-1">
                  <Button size="sm" className="w-full">
                    Apply Offer
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Recommended Vehicles for You</h2>
          <Link to="/customer/browse" className="text-xs font-semibold text-[#2563EB] hover:underline">
            Explore all →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {recommended.map((v) => (
            <VehicleCard
              key={v.id}
              vehicle={v}
              isFavorite={favoriteVehicleIds.includes(v.id)}
              isCompared={compareVehicleIds.includes(v.id)}
              onToggleFavorite={(vid) => {
                void favoriteService.toggleFavorite(vid, v.name);
              }}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
