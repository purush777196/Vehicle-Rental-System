import React, { useState } from 'react';
import {
  Archive,
  CarFront,
  CheckCircle,
  ClipboardList,
  IndianRupee,
  Plus,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useMockRepository } from '../../mocks/mockRepository';
import { bookingService } from '../../services/bookingService';
import { ownerService } from '../../services/ownerService';
import { useAppStore } from '../../store/appStore';
import type { Booking, Vehicle, VehicleCategory } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { ENV } from '../../config/env';
import { syncDashboardFromBackend, useOwnerOverview } from '../../services/backendSync';
import { Skeleton } from '../../components/ui/Skeleton';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { ChartCard } from '../../components/charts/ChartCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { FileUploadPreview } from '../../components/common/FileUploadPreview';
import { BookingTrackingModal } from '../../components/common/BookingTrackingModal';
import { getVehicleGalleryImages } from '../../utils/vehicleImages';
import { formatDate, formatDateTime, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

export const OwnerOverviewPage: React.FC = () => {
  const repo = useMockRepository();
  const user = useAppStore((s) => s.currentUser);
  const live = useOwnerOverview();
  const authorized = user?.role === 'VEHICLE_OWNER';
  const data = ENV.USE_MOCK_API ? repo : live.data;
  if (authorized && !ENV.USE_MOCK_API && (live.user !== user || !data)) {
    if (live.user === user && live.failed) {
      return <Card><p>Unable to load dashboard statistics.</p>
        <Button onClick={() => void syncDashboardFromBackend()}>Retry</Button>
      </Card>;
    }
    return (
      <div role="status" aria-label="Loading dashboard statistics" className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
      </div>
    );
  }
  const owner = authorized && ENV.USE_MOCK_API
    ? repo.owners.find((o) => o.id === user.id || o.email.toLowerCase() === user.email.toLowerCase())
    : authorized ? live.data?.owner : undefined;
  const vehicles = data?.vehicles ?? [];
  const bookings = data?.bookings ?? [];
  const payments = data?.payments ?? [];
  const myVehicles = owner ? vehicles.filter((v) => v.ownerId === owner.id && !v.archived) : [];
  const myBookings = owner ? bookings.filter((b) => b.ownerId === owner.id) : [];
  const availableVehicles = myVehicles.filter((v) => v.status === 'AVAILABLE' && v.approvalStatus === 'APPROVED');
  const activeRentals = myBookings.filter((b) => b.status === 'ACTIVE' || b.status === 'RETURN_PENDING');
  const completedBookings = myBookings.filter((b) => b.status === 'COMPLETED');
  const today = new Date().toISOString().slice(0, 10);
  const pendingRequests = myBookings.filter((b) => b.status === 'PENDING');
  const upcomingBookings = myBookings.filter(
    (b) => (b.status === 'PENDING' || b.status === 'CONFIRMED') && b.pickupDate >= today
  );
  const activeVehicles = myVehicles.filter((v) => v.approvalStatus === 'APPROVED').length;
  const pendingVehicles = myVehicles.filter((v) => v.approvalStatus === 'PENDING').length;

  if (!owner) {
    return (
      <div className="space-y-6">
        <PageHeader title="Owner Dashboard" subtitle="No owner profile found." />
      </div>
    );
  }

  const monthly = new Map<string, number>();
  for (const payment of payments) {
    if (payment.ownerId !== owner.id || payment.status !== 'SUCCESS' || payment.type !== 'OWNER_PAYOUT') continue;
    const month = payment.createdAt.slice(0, 7);
    monthly.set(month, (monthly.get(month) ?? 0) + payment.amount);
  }
  const payouts = [...monthly.keys()].sort().slice(-6).map(month => ({ month, earnings: monthly.get(month) }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Owner Studio — ${owner.businessName}`}
        subtitle={`Partner: ${owner.name} • Acceptance Rate: ${owner.acceptanceRate}%`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Total Vehicles" value={myVehicles.length} icon={<CarFront className="h-5 w-5" />} />
        <StatCard title="Available Vehicles" value={availableVehicles.length} accentColor="green" icon={<CheckCircle className="h-5 w-5" />} />
        <StatCard title="Active Rentals" value={activeRentals.length} icon={<CarFront className="h-5 w-5" />} />
        <StatCard title="Pending Bookings" value={pendingRequests.length} accentColor="amber" icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard title="Completed Bookings" value={completedBookings.length} accentColor="green" icon={<CheckCircle className="h-5 w-5" />} />
        <StatCard title="Total Earnings" value={formatINR(owner.totalEarnings ?? 0)} accentColor="green" icon={<IndianRupee className="h-5 w-5" />} />
      </div>
      {!myVehicles.length && !myBookings.length && <Card>No vehicles or bookings yet.</Card>}
      <details>
        <summary className="cursor-pointer text-sm font-semibold">More fleet and payout statistics</summary>
        <div className="mt-3 grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <StatCard title="Active Vehicles" value={activeVehicles} accentColor="green" icon={<CheckCircle className="h-5 w-5" />} />
          <StatCard title="Pending Vehicles" value={pendingVehicles} accentColor="amber" icon={<ClipboardList className="h-5 w-5" />} />
          <StatCard title="Total Bookings" value={myBookings.length} accentColor="blue" icon={<ClipboardList className="h-5 w-5" />} />
          <StatCard title="Upcoming Bookings" value={upcomingBookings.length} accentColor="slate" icon={<CarFront className="h-5 w-5" />} />
          <StatCard title="Pending Payout" value={formatINR(owner.pendingPayout)} accentColor="amber" icon={<Wallet className="h-5 w-5" />} />
        </div>
      </details>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <ChartCard title="Monthly Payouts (INR)" subtitle="Successful owner payouts">
            {!payouts.length ? <p className="text-sm text-slate-500">No completed payouts yet.</p> : <ResponsiveContainer width="100%" height="100%">
              <BarChart data={payouts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} tickFormatter={(v) => `₹${v / 1000}k`} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Bar dataKey="earnings" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>}
          </ChartCard>
        </div>

        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold">Incoming Booking Requests ({pendingRequests.length})</h2>
          <div className="space-y-3">
            {pendingRequests.slice(0, 4).map((b) => (
              <div key={b.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex justify-between text-sm font-bold">
                  <span>{b.vehicleName}</span>
                  <span className="text-[#2563EB]">{formatINR(b.totalAmount)}</span>
                </div>
                <p className="text-xs text-slate-500">
                  {b.customerName} • {formatDate(b.pickupDate)} → {formatDate(b.returnDate)}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={async () => {
                      try {
                        await bookingService.transitionStatus(
                          b.id,
                          'CONFIRMED',
                          owner.name,
                          'Confirmed by vehicle owner'
                        );
                        toast.success(`Accepted ${b.referenceCode}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to accept booking');
                      }
                    }}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      try {
                        await bookingService.transitionStatus(
                          b.id,
                          'REJECTED',
                          owner.name,
                          'Declined by vehicle owner'
                        );
                        toast.info(`Declined ${b.referenceCode}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to reject booking');
                      }
                    }}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
            {pendingRequests.length === 0 && <p className="text-xs text-slate-500">All requests processed.</p>}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const OwnerVehiclesPage: React.FC = () => {
  const { vehicles, owners, branches } = useMockRepository();
  const userEmail = useAppStore((s) => s.currentUser?.email);
  const owner = owners.find((o) => o.email === userEmail) ?? owners[0];
  const myVehicles = vehicles.filter((v) => v.ownerId === owner.id);
  const [addOpen, setAddOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Vehicle | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<VehicleCategory>('SUV');
  const [regNo, setRegNo] = useState('');
  const [dailyRate, setDailyRate] = useState(3200);
  const [branchId, setBranchId] = useState(branches[0].id);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const branch = branches.find((b) => b.id === branchId) || branches[0];
    const newVeh: Vehicle = {
      id: `veh-${Date.now()}`,
      name,
      brand: name.split(' ')[0] || 'Custom',
      model: name.split(' ').slice(1).join(' ') || 'Edition',
      year: 2026,
      category,
      fuelType: category === 'ELECTRIC' ? 'ELECTRIC' : 'PETROL',
      transmission: 'AUTOMATIC',
      seatingCapacity: category === 'BIKE' || category === 'SCOOTER' ? 2 : 5,
      registrationNumber: regNo || 'KA-01-DS-9910',
      chassisNumber: `DSNEW${Date.now()}`,
      color: 'Royal Blue',
      mileageKmpl: 18,
      odometerKm: 1200,
      fuelLevelPercent: 95,
      branchId: branch.id,
      city: branch.city,
      locationName: `${branch.name}, ${branch.city}`,
      ownerId: owner.id,
      ownerName: owner.name,
      status: 'PENDING_APPROVAL',
      approvalStatus: 'PENDING',
      rating: 5,
      reviewCount: 0,
      totalTrips: 0,
      images: getVehicleGalleryImages(category, name),
      features: ['GPS Tracked', 'FASTag', 'Verified RC'],
      pricing: {
        hourlyRate: Math.round(dailyRate / 8),
        dailyRate,
        weeklyRate: dailyRate * 6,
        monthlyRate: dailyRate * 22,
        weekendMultiplier: 1.15,
        seasonalMultiplier: 1.1,
        securityDeposit: 5000,
        discountPercent: 0,
        minRentalHours: 4,
        maxRentalDays: 45,
      },
      insuranceProvider: 'HDFC ERGO',
      insurancePolicyNumber: `POL-${Date.now()}`,
      insuranceExpiry: '2027-12-31',
      registrationExpiry: '2036-12-31',
      lastServiceDate: '2026-12-01',
      nextServiceDueKm: 10000,
      blockedDates: [],
      healthScore: 98,
      description: `Owner-listed ${name} stationed at ${branch.name}.`,
    };
    try {
      await ownerService.addOwnerVehicle(newVeh);
      setAddOpen(false);
      setName('');
      setRegNo('');
      toast.success('Vehicle added and submitted for Admin approval!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit vehicle');
    }
  };

  const columns: ColumnDef<Vehicle>[] = [
    {
      key: 'name',
      header: 'Vehicle',
      render: (v) => (
        <div className="flex items-center gap-3">
          <img src={v.images[0]} alt={v.name} className="h-10 w-16 object-cover rounded-lg" />
          <div>
            <p className="font-bold">{v.name}</p>
            <p className="text-xs text-slate-500 font-mono">{v.registrationNumber}</p>
          </div>
        </div>
      ),
    },
    { key: 'cat', header: 'Category', render: (v) => <span className="text-xs font-semibold">{v.category}</span> },
    { key: 'rate', header: 'Daily Rate', render: (v) => <span className="font-bold">{formatINR(v.pricing.dailyRate)}</span> },
    { key: 'approval', header: 'Approval', render: (v) => <StatusBadge status={v.approvalStatus} /> },
    { key: 'status', header: 'Status', render: (v) => <StatusBadge status={v.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (v) => (
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                await ownerService.updateOwnerVehicle(owner.id, v.id, {
                  pricing: { ...v.pricing, dailyRate: v.pricing.dailyRate + 100 },
                });
                toast.success(`Increased daily rate for ${v.name} by ₹100`);
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Unable to update pricing');
              }
            }}
          >
            +₹100 Rate
          </Button>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Archive className="h-3.5 w-3.5" />}
            onClick={() => setArchiveTarget(v)}
          >
            {v.archived ? 'Restore' : 'Archive'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Fleet Listings"
        subtitle="Add new vehicles, upload RC/insurance previews, and track approval status."
        actions={
          <Button size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>
            Add Vehicle
          </Button>
        }
      />

      <DataTable
        data={myVehicles}
        columns={columns}
        keyExtractor={(v) => v.id}
        searchKeys={(v) => `${v.name} ${v.registrationNumber} ${v.category}`}
      />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add New Vehicle Listing">
        <form onSubmit={handleAdd} className="space-y-4">
          <Input label="Vehicle Name & Model" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Hyundai Creta SX(O)" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="CAR">Car</option>
                <option value="SUV">SUV</option>
                <option value="ELECTRIC">Electric</option>
                <option value="LUXURY">Luxury</option>
                <option value="BIKE">Bike</option>
                <option value="SCOOTER">Scooter</option>
                <option value="VAN">Van</option>
                <option value="COMMERCIAL">Commercial</option>
              </select>
            </div>
            <Input label="Registration No." required value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="KA-01-DS-9901" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Daily Rate (INR)" type="number" required value={dailyRate} onChange={(e) => setDailyRate(Number(e.target.value))} />
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Home Branch</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.city} — {b.name}</option>
                ))}
              </select>
            </div>
          </div>
          <FileUploadPreview label="RC & Insurance Document Preview" />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit">Submit Vehicle</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(archiveTarget)}
        onClose={() => !archiving && setArchiveTarget(null)}
        title={archiveTarget?.archived ? 'Restore Vehicle' : 'Archive Vehicle'}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {archiveTarget?.archived
              ? `Restore ${archiveTarget.name} to your active listings?`
              : `Archive ${archiveTarget?.name}? It will be hidden from active listings while preserving all vehicle and booking history.`}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setArchiveTarget(null)} disabled={archiving}>
              Cancel
            </Button>
            <Button
              disabled={archiving}
              onClick={async () => {
                if (!archiveTarget) return;
                setArchiving(true);
                try {
                  const nextArchived = !archiveTarget.archived;
                  await ownerService.setVehicleArchived(owner.id, archiveTarget.id, nextArchived);
                  toast.success(nextArchived ? 'Vehicle archived' : 'Vehicle restored');
                  setArchiveTarget(null);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Failed to update vehicle');
                } finally {
                  setArchiving(false);
                }
              }}
            >
              {archiving
                ? 'Processing...'
                : archiveTarget?.archived
                ? 'Confirm Restore'
                : 'Confirm Archive'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export const OwnerPricingPage: React.FC = () => {
  const { vehicles, owners, updateVehicle } = useMockRepository();
  const owner = owners[0];
  const myVehicles = vehicles.filter((v) => v.ownerId === owner.id);
  const [selectedId, setSelectedId] = useState(myVehicles[0]?.id || '');
  const vehicle = myVehicles.find((v) => v.id === selectedId) || myVehicles[0];
  const [blockDate, setBlockDate] = useState('2026-12-28');

  if (!vehicle) return null;

  return (
    <div className="space-y-6">
      <PageHeader title="Pricing & Availability Calendar" subtitle="Configure hourly, daily, weekly, monthly, weekend, seasonal rates and blocked dates." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Select Vehicle</label>
            <select
              value={vehicle.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              {myVehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.name} ({v.registrationNumber})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Input
              label="Hourly (₹)"
              type="number"
              value={vehicle.pricing.hourlyRate}
              onChange={(e) => updateVehicle(vehicle.id, { pricing: { ...vehicle.pricing, hourlyRate: Number(e.target.value) } })}
            />
            <Input
              label="Daily (₹)"
              type="number"
              value={vehicle.pricing.dailyRate}
              onChange={(e) => updateVehicle(vehicle.id, { pricing: { ...vehicle.pricing, dailyRate: Number(e.target.value) } })}
            />
            <Input
              label="Weekly (₹)"
              type="number"
              value={vehicle.pricing.weeklyRate}
              onChange={(e) => updateVehicle(vehicle.id, { pricing: { ...vehicle.pricing, weeklyRate: Number(e.target.value) } })}
            />
            <Input
              label="Monthly (₹)"
              type="number"
              value={vehicle.pricing.monthlyRate}
              onChange={(e) => updateVehicle(vehicle.id, { pricing: { ...vehicle.pricing, monthlyRate: Number(e.target.value) } })}
            />
            <Input
              label="Security Deposit (₹)"
              type="number"
              value={vehicle.pricing.securityDeposit}
              onChange={(e) => updateVehicle(vehicle.id, { pricing: { ...vehicle.pricing, securityDeposit: Number(e.target.value) } })}
            />
            <Input
              label="Discount (%)"
              type="number"
              value={vehicle.pricing.discountPercent}
              onChange={(e) => updateVehicle(vehicle.id, { pricing: { ...vehicle.pricing, discountPercent: Number(e.target.value) } })}
            />
          </div>
          <Button
            size="sm"
            onClick={async () => {
              try {
                await ownerService.updateOwnerVehicle(owner.id, vehicle.id, {
                  pricing: vehicle.pricing,
                });
                toast.success(`Saved pricing rules for ${vehicle.name}`);
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Unable to save pricing rules');
              }
            }}
          >
            Save Pricing Rules
          </Button>
        </Card>

        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold">Block Unavailable Dates</h2>
          <div className="flex gap-2">
            <input
              type="date"
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
              className="flex-1 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!vehicle.blockedDates.includes(blockDate)) {
                  const next = [...vehicle.blockedDates, blockDate];
                  try {
                    await ownerService.updateOwnerVehicle(owner.id, vehicle.id, {
                      blockedDates: next,
                    });
                    toast.success(`Blocked ${blockDate}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to block date');
                  }
                }
              }}
            >
              Block
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {vehicle.blockedDates.map((d) => (
              <span key={d} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono">
                {d}
                <button
                  type="button"
                  onClick={async () => {
                    const next = vehicle.blockedDates.filter((x) => x !== d);
                    try {
                      await ownerService.updateOwnerVehicle(owner.id, vehicle.id, {
                        blockedDates: next,
                      });
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to unblock date');
                    }
                  }}
                  className="text-[#DC2626]"
                >
                  <XCircle className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const OwnerBookingsPage: React.FC = () => {
  const { bookings, owners } = useMockRepository();
  const currentUser = useAppStore((s) => s.currentUser);
  const [trackBookingId, setTrackBookingId] = useState<string | null>(null);
  const owner = owners[0];
  const myBookings = bookings.filter((b) => b.ownerId === owner.id);
  const pendingExtensions = myBookings.filter(
    (b) => b.extensionStatus === 'PENDING' || b.extensionRequest?.status === 'PENDING'
  );

  const columns: ColumnDef<Booking>[] = [
    { key: 'ref', header: 'Ref', render: (b) => <span className="font-mono text-xs font-bold text-[#2563EB]">{b.referenceCode}</span> },
    { key: 'veh', header: 'Vehicle', render: (b) => <span className="font-semibold">{b.vehicleName}</span> },
    { key: 'cust', header: 'Customer', render: (b) => <span>{b.customerName}</span> },
    { key: 'dates', header: 'Dates', render: (b) => <span className="text-xs">{formatDate(b.pickupDate)} → {formatDate(b.returnDate)}</span> },
    { key: 'amt', header: 'Total', render: (b) => <span className="font-bold">{formatINR(b.totalAmount)}</span> },
    { key: 'status', header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
    {
      key: 'act',
      header: 'Actions',
      render: (b) => (
        <div className="flex flex-wrap gap-1.5">
          {b.status === 'PENDING' && (
            <>
              <Button
                size="sm"
                variant="success"
                onClick={async () => {
                  try {
                    await bookingService.transitionStatus(
                      b.id,
                      'CONFIRMED',
                      currentUser?.name || owner.name,
                      'Approved by owner'
                    );
                    toast.success(`Accepted ${b.referenceCode}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to accept booking');
                  }
                }}
              >
                Accept
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  try {
                    await bookingService.transitionStatus(
                      b.id,
                      'REJECTED',
                      currentUser?.name || owner.name,
                      'Rejected by owner'
                    );
                    toast.info(`Declined ${b.referenceCode}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Unable to reject booking');
                  }
                }}
              >
                Reject
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" onClick={() => setTrackBookingId(b.id)}>
            Track
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Booking Requests & Active Monitoring" subtitle="Review incoming reservations and monitor ongoing rentals." />
      {pendingExtensions.length > 0 && (
        <Card className="space-y-3" data-testid="owner-pending-extensions">
          <h2 className="text-base font-bold">
            Pending Rental Extensions ({pendingExtensions.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingExtensions.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20 text-xs space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">
                    {b.referenceCode} • {b.vehicleName}
                  </span>
                  <StatusBadge status="PENDING" />
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  Requested Return:{' '}
                  <strong>
                    {formatDateTime(b.extensionRequest?.requestedReturnDate || b.extensionRequestedTo || '')}
                  </strong>
                  {b.extensionRequest
                    ? ` (+${formatINR(b.extensionRequest.additionalAmount)})`
                    : ''}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={async () => {
                      try {
                        await bookingService.resolveExtension(
                          b.id,
                          true,
                          currentUser?.name || owner.name
                        );
                        toast.success(`Extension approved for ${b.referenceCode}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to approve extension');
                      }
                    }}
                  >
                    Approve Extension
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      try {
                        await bookingService.resolveExtension(
                          b.id,
                          false,
                          currentUser?.name || owner.name
                        );
                        toast.info(`Extension declined for ${b.referenceCode}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to decline extension');
                      }
                    }}
                  >
                    Decline Extension
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <DataTable data={myBookings} columns={columns} keyExtractor={(b) => b.id} searchKeys={(b) => `${b.referenceCode} ${b.vehicleName} ${b.customerName}`} />
      <BookingTrackingModal
        bookingId={trackBookingId}
        viewer={{ role: currentUser?.role || 'VEHICLE_OWNER' }}
        onClose={() => setTrackBookingId(null)}
      />
    </div>
  );
};

export const OwnerEarningsPage: React.FC = () => {
  const { payments, owners } = useMockRepository();
  const owner = owners[0];
  const payouts = payments.filter((p) => p.ownerId === owner.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Earnings & Payout History" subtitle={`Commission Rate: ${owner.commissionRatePercent}% • Bank: ${owner.bankAccountMasked}`} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Lifetime Earnings" value={formatINR(owner.totalEarnings, true)} accentColor="green" icon={<IndianRupee className="h-5 w-5" />} />
        <StatCard title="Pending Payout" value={formatINR(owner.pendingPayout)} accentColor="amber" icon={<Wallet className="h-5 w-5" />} />
        <StatCard title="Fleet Utilization" value="78%" accentColor="blue" icon={<CarFront className="h-5 w-5" />} />
      </div>
      <Card className="divide-y divide-slate-100 dark:divide-slate-800">
        {payouts.map((p) => (
          <div key={p.id} className="py-3 flex items-center justify-between text-sm">
            <div>
              <p className="font-bold">{p.invoiceNumber} — {p.type.replace(/_/g, ' ')}</p>
              <p className="text-xs text-slate-500">Booking {p.bookingRef} • {formatDate(p.createdAt)}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-bold tabular-nums">{formatINR(p.amount)}</span>
              <StatusBadge status={p.status} />
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
};

export { OwnerProfilePage } from './OwnerProfilePage';
export { OwnerOnboardingPage } from './OwnerOnboardingPage';
export { OwnerDocumentsPage } from './OwnerDocumentsPage';
export { OwnerVerificationStatusPage } from './OwnerVerificationStatusPage';
export { OwnerVehicleCreatePage } from './OwnerVehicleCreatePage';
export { OwnerVehicleEditPage } from './OwnerVehicleEditPage';
export { OwnerVehicleImagesPage } from './OwnerVehicleImagesPage';
export { OwnerVehicleInsurancePage } from './OwnerVehicleInsurancePage';
export { OwnerVehicleApprovalPage } from './OwnerVehicleApprovalPage';
export { OwnerListingPreviewPage } from './OwnerListingPreviewPage';
export { OwnerVehicleRatesPage } from './OwnerVehicleRatesPage';
