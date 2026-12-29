import React, { useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Download, PlusCircle, XCircle } from 'lucide-react';
import { useMockRepository, VALID_BOOKING_TRANSITIONS } from '../../mocks/mockRepository';
import { bookingService } from '../../services/bookingService';
import { useAppStore } from '../../store/appStore';
import type { Booking, BookingStatus } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { BookingTimeline } from '../../components/common/BookingTimeline';
import { exportToCsv } from '../../utils/csvExport';
import { calculateBookingPrice } from '../../utils/bookingCalculator';
import { formatDate, formatDateTime, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

export const BookingManagerOverviewPage: React.FC = () => {
  const { bookings } = useMockRepository();
  const pending = bookings.filter((b) => b.status === 'PENDING').length;
  const confirmed = bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'READY_FOR_PICKUP').length;
  const active = bookings.filter((b) => b.status === 'ACTIVE' || b.status === 'RETURN_PENDING').length;
  const completed = bookings.filter((b) => b.status === 'COMPLETED').length;
  const cancelled = bookings.filter((b) => b.status === 'CANCELLED' || b.status === 'NO_SHOW').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Booking Manager Control"
        subtitle="Manage reservation pipelines, today's pickups/returns, extension requests, and waitlists."
        actions={
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => {
              exportToCsv(
                'drivesphere-bookings.csv',
                bookings.map((b) => ({
                  ref: b.referenceCode,
                  customer: b.customerName,
                  vehicle: b.vehicleName,
                  status: b.status,
                  pickup: b.pickupDate,
                  return: b.returnDate,
                  totalINR: b.totalAmount,
                }))
              );
              toast.success('Exported reservations CSV');
            }}
          >
            Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard title="Total" value={bookings.length} icon={<CalendarDays className="h-5 w-5" />} />
        <StatCard title="Pending" value={pending} accentColor="amber" icon={<Clock className="h-5 w-5" />} />
        <StatCard title="Confirmed" value={confirmed} accentColor="blue" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard title="Active" value={active} accentColor="green" icon={<CalendarDays className="h-5 w-5" />} />
        <StatCard title="Completed" value={completed} accentColor="slate" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard title="Cancelled / No-Show" value={cancelled} accentColor="red" icon={<XCircle className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Today's Pickup Schedule</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {bookings
              .filter((b) => ['CONFIRMED', 'READY_FOR_PICKUP'].includes(b.status))
              .slice(0, 6)
              .map((b) => (
                <div key={b.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{b.referenceCode} • {b.vehicleName}</p>
                    <p className="text-slate-500">{b.customerName} • {formatDateTime(b.pickupDate)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Today's Return Schedule</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {bookings
              .filter((b) => ['ACTIVE', 'RETURN_PENDING'].includes(b.status))
              .slice(0, 6)
              .map((b) => (
                <div key={b.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{b.referenceCode} • {b.vehicleName}</p>
                    <p className="text-slate-500">{b.customerName} • Due {formatDateTime(b.returnDate)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

export const BookingReservationsPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { bookings } = useMockRepository();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [drawerBooking, setDrawerBooking] = useState<Booking | null>(null);

  const filtered = bookings.filter((b) => (statusFilter === 'ALL' ? true : b.status === statusFilter));

  const columns: ColumnDef<Booking>[] = [
    { key: 'ref', header: 'Reference', render: (b) => <span className="font-mono text-xs font-bold text-[#2563EB]">{b.referenceCode}</span> },
    { key: 'cust', header: 'Customer', render: (b) => <span>{b.customerName}</span> },
    { key: 'veh', header: 'Vehicle', render: (b) => <span className="font-semibold">{b.vehicleName}</span> },
    { key: 'window', header: 'Schedule', render: (b) => <span className="text-xs">{formatDate(b.pickupDate)} → {formatDate(b.returnDate)}</span> },
    { key: 'amt', header: 'Amount', render: (b) => <span className="font-bold tabular-nums">{formatINR(b.totalAmount)}</span> },
    { key: 'status', header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
    {
      key: 'act',
      header: 'Transition',
      render: (b) => {
        const nextOptions = VALID_BOOKING_TRANSITIONS[b.status] || [];
        return (
          <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
            {nextOptions.slice(0, 2).map((next) => (
              <Button
                key={next}
                size="sm"
                variant={next === 'CANCELLED' || next === 'REJECTED' || next === 'NO_SHOW' ? 'danger' : 'outline'}
                onClick={async () => {
                  try {
                    await bookingService.transitionStatus(
                      b.id,
                      next,
                      currentUser?.name || 'Booking Manager',
                      `Manager updated to ${next}`
                    );
                    toast.success(`${b.referenceCode} → ${next}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Transition failed');
                  }
                }}
              >
                {next.replace(/_/g, ' ')}
              </Button>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="All Reservations" subtitle="Consistent booking lifecycle: PENDING → CONFIRMED → READY_FOR_PICKUP → ACTIVE → RETURN_PENDING → COMPLETED" />
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(b) => b.id}
        searchKeys={(b) => `${b.referenceCode} ${b.customerName} ${b.vehicleName}`}
        onRowClick={(b) => setDrawerBooking(b)}
        toolbarExtra={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            {(['PENDING', 'CONFIRMED', 'READY_FOR_PICKUP', 'ACTIVE', 'RETURN_PENDING', 'COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW'] as BookingStatus[]).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        }
      />

      <Drawer
        open={Boolean(drawerBooking)}
        onClose={() => setDrawerBooking(null)}
        title={drawerBooking ? `Reservation ${drawerBooking.referenceCode}` : ''}
        subtitle={drawerBooking?.vehicleName}
      >
        {drawerBooking && (
          <div className="space-y-5 text-sm">
            <div className="flex justify-between items-center">
              <StatusBadge status={drawerBooking.status} />
              <span className="font-bold text-[#2563EB]">{formatINR(drawerBooking.totalAmount)}</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs space-y-1">
              <p><strong>Customer:</strong> {drawerBooking.customerName} ({drawerBooking.customerPhone})</p>
              <p><strong>Vehicle:</strong> {drawerBooking.vehicleName} ({drawerBooking.vehicleRegistration})</p>
              <p><strong>Branch:</strong> {drawerBooking.pickupLocation}</p>
            </div>
            {drawerBooking.extensionStatus === 'PENDING' && (
              <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 space-y-2 text-xs">
                <p className="font-bold">Extension Requested to {formatDateTime(drawerBooking.extensionRequestedTo || '')}</p>
                {drawerBooking.extensionRequest && (
                  <p className="text-slate-600 dark:text-slate-300">
                    Reason: {drawerBooking.extensionRequest.reason} • Additional: +{formatINR(drawerBooking.extensionRequest.additionalAmount)}
                  </p>
                )}
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={async () => {
                      try {
                        await bookingService.resolveExtension(
                          drawerBooking.id,
                          true,
                          currentUser?.name || 'Booking Manager'
                        );
                        toast.success('Extension approved');
                        setDrawerBooking(null);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to approve extension');
                      }
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      try {
                        await bookingService.resolveExtension(
                          drawerBooking.id,
                          false,
                          currentUser?.name || 'Booking Manager'
                        );
                        toast.info('Extension rejected');
                        setDrawerBooking(null);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to reject extension');
                      }
                    }}
                  >
                    Decline
                  </Button>
                </div>
              </div>
            )}
            {drawerBooking.rescheduleRequest?.status === 'PENDING' && (
              <div className="p-3 rounded-xl border border-blue-300 bg-blue-50 dark:bg-blue-950/30 space-y-2 text-xs" data-testid="manager-reschedule-panel">
                <p className="font-bold">
                  Reschedule Requested: {formatDateTime(drawerBooking.rescheduleRequest.requestedPickupDate)} → {formatDateTime(drawerBooking.rescheduleRequest.requestedReturnDate)}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Reason: {drawerBooking.rescheduleRequest.reason} • Revised Total: {formatINR(drawerBooking.rescheduleRequest.revisedTotalAmount)}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    onClick={async () => {
                      try {
                        await bookingService.resolveReschedule(
                          drawerBooking.id,
                          true,
                          currentUser?.name || 'Booking Manager'
                        );
                        toast.success('Reschedule approved and dates updated');
                        setDrawerBooking(null);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to approve reschedule');
                      }
                    }}
                  >
                    Approve Reschedule
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      try {
                        await bookingService.resolveReschedule(
                          drawerBooking.id,
                          false,
                          currentUser?.name || 'Booking Manager'
                        );
                        toast.info('Reschedule rejected; original dates preserved');
                        setDrawerBooking(null);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to reject reschedule');
                      }
                    }}
                  >
                    Reject Reschedule
                  </Button>
                </div>
              </div>
            )}
            <BookingTimeline booking={drawerBooking} events={drawerBooking.timeline} />
          </div>
        )}
      </Drawer>
    </div>
  );
};

export const BookingScheduleWaitlistPage: React.FC = () => {
  const { bookings } = useMockRepository();
  const waitlisted = bookings.filter((b) => b.waitlisted);
  const extensions = bookings.filter((b) => b.extensionStatus === 'PENDING');
  const reschedules = bookings.filter((b) => b.rescheduleRequest?.status === 'PENDING');
  const cancelled = bookings.filter((b) => b.status === 'CANCELLED' || b.status === 'NO_SHOW');

  return (
    <div className="space-y-6">
      <PageHeader title="Schedule, Waitlist & Reschedule Requests" subtitle="Overlapping reservation prevention, rescheduling approvals & waitlist queue." />
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Waitlist Queue ({waitlisted.length})</h2>
          {waitlisted.map((w) => (
            <div key={w.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs">
              <p className="font-bold">{w.referenceCode} • {w.customerName}</p>
              <p className="text-slate-500">{w.vehicleName} • {formatDate(w.pickupDate)}</p>
            </div>
          ))}
        </Card>
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Pending Reschedules ({reschedules.length})</h2>
          {reschedules.map((r) => (
            <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs space-y-2">
              <p className="font-bold">{r.referenceCode} • {r.customerName}</p>
              <p className="text-slate-500">
                New: {formatDateTime(r.rescheduleRequest?.requestedPickupDate || '')} → {formatDateTime(r.rescheduleRequest?.requestedReturnDate || '')}
              </p>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="success"
                  onClick={async () => {
                    try {
                      await bookingService.resolveReschedule(r.id, true, 'Booking Manager');
                      toast.success(`Reschedule approved for ${r.referenceCode}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to approve reschedule');
                    }
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    try {
                      await bookingService.resolveReschedule(r.id, false, 'Booking Manager');
                      toast.info(`Reschedule rejected for ${r.referenceCode}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to reject reschedule');
                    }
                  }}
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </Card>
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Pending Extensions ({extensions.length})</h2>
          {extensions.map((e) => (
            <div key={e.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs space-y-2">
              <p className="font-bold">{e.referenceCode} • {e.customerName}</p>
              <p className="text-slate-500">
                New return: {formatDateTime(e.extensionRequestedTo || '')}
                {e.extensionRequest ? ` (+${formatINR(e.extensionRequest.additionalAmount)})` : ''}
              </p>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="success"
                  onClick={async () => {
                    try {
                      await bookingService.resolveExtension(e.id, true, 'Booking Manager');
                      toast.success(`Extension approved for ${e.referenceCode}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to approve extension');
                    }
                  }}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    try {
                      await bookingService.resolveExtension(e.id, false, 'Booking Manager');
                      toast.info(`Extension rejected for ${e.referenceCode}`);
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : 'Unable to reject extension');
                    }
                  }}
                >
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </Card>
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Cancellations & No-Shows ({cancelled.length})</h2>
          {cancelled.slice(0, 6).map((c) => (
            <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs">
              <p className="font-bold">{c.referenceCode} • <StatusBadge status={c.status} /></p>
              <p className="text-slate-500 mt-1">{c.cancellationReason || 'Customer did not arrive within grace period'}</p>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

export const BookingManualCreatePage: React.FC = () => {
  const { vehicles, customers, checkVehicleAvailability } = useMockRepository();
  const [vehId, setVehId] = useState(vehicles[0]?.id || '');
  const [custId, setCustId] = useState(customers[0]?.id || '');
  const [pickup, setPickup] = useState('2026-12-23T10:00');
  const [ret, setRet] = useState('2026-12-25T10:00');

  const vehicle = vehicles.find((v) => v.id === vehId) || vehicles[0];
  const customer = customers.find((c) => c.id === custId) || customers[0];
  const avail = checkVehicleAvailability(vehId, pickup, ret);
  const quote = calculateBookingPrice({
    vehicle,
    pickupDate: pickup,
    returnDate: ret,
    durationType: 'DAILY',
    selectedAddonIds: [],
    insurancePlan: 'BASIC',
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Manual Reservation Creation" subtitle="Walk-in or phone-desk reservation with live overlap check." />
      <Card className="max-w-2xl space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Customer</label>
            <select value={custId} onChange={(e) => setCustId(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.city})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Vehicle</label>
            <select value={vehId} onChange={(e) => setVehId(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.name} — {v.registrationNumber}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input type="datetime-local" value={pickup} onChange={(e) => setPickup(e.target.value)} className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm" />
          <input type="datetime-local" value={ret} onChange={(e) => setRet(e.target.value)} className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm" />
        </div>
        <p className={`text-xs font-semibold ${avail.available ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
          {avail.available ? `Available • Estimated Total: ${formatINR(quote.totalPayable)}` : `Conflict detected with ${avail.conflictRef}`}
        </p>
        <Button
          leftIcon={<PlusCircle className="h-4 w-4" />}
          disabled={!avail.available || !quote.validDates}
          onClick={async () => {
            const ref = `DS-2026-${Math.floor(3000 + Math.random() * 6999)}`;
            try {
              const res = await bookingService.createManualBooking({
                id: `bkg-${Date.now()}`,
                referenceCode: ref,
                vehicleId: vehicle.id,
                vehicleName: vehicle.name,
                vehicleCategory: vehicle.category,
                vehicleRegistration: vehicle.registrationNumber,
                customerId: customer.id,
                customerName: customer.name,
                customerPhone: customer.phone,
                ownerId: vehicle.ownerId,
                branchId: vehicle.branchId,
                pickupLocation: vehicle.locationName,
                returnLocation: vehicle.locationName,
                pickupDate: new Date(pickup).toISOString(),
                returnDate: new Date(ret).toISOString(),
                durationType: 'DAILY',
                durationUnits: quote.durationUnits,
                status: 'CONFIRMED',
                paymentStatus: 'PENDING',
                addons: [],
                insurancePlan: 'BASIC',
                baseAmount: quote.baseAmount,
                addonsAmount: 0,
                insuranceAmount: 0,
                discountAmount: 0,
                taxAmount: quote.taxAmount,
                securityDeposit: quote.securityDeposit,
                lateFeeAmount: 0,
                damageChargeAmount: 0,
                totalAmount: quote.totalPayable,
                createdAt: new Date().toISOString(),
                otpCode: '5190',
                timeline: [{ status: 'CONFIRMED', timestamp: new Date().toISOString(), actor: 'Booking Manager', note: 'Created manually at desk' }],
              });
              if (res.ok) toast.success(`Manual booking ${ref} created & confirmed`);
              else toast.error(res.error);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Unable to create booking');
            }
          }}
        >
          Create Confirmed Booking
        </Button>
      </Card>
    </div>
  );
};
