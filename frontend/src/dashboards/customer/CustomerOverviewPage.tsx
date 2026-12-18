import React from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarPlus,
  Car,
  Clock,
  Heart,
  IndianRupee,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useMockRepository } from '../../mocks/mockRepository';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { PageHeader } from '../../components/common/PageHeader';
import { VehicleCard } from '../../components/common/VehicleCard';
import { formatDateTime, formatINR } from '../../utils/formatters';

export const CustomerOverviewPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { bookings, vehicles, favoriteVehicleIds, toggleFavorite, toggleCompare, compareVehicleIds } =
    useMockRepository();

  const myCustomerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${currentUser?.name || 'Aarav Sharma'}`}
        subtitle="Manage your reservations, upcoming pickups, saved fleet, and invoices."
        actions={
          <>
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
          <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Heart className="h-4 w-4 text-red-500 fill-red-500" /> {favoriteVehicleIds.length} Favorite Vehicles
            </span>
            <Link to="/customer/favorites" className="text-[#2563EB] font-semibold hover:underline">
              View Saved →
            </Link>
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
              onToggleFavorite={toggleFavorite}
              onToggleCompare={toggleCompare}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
