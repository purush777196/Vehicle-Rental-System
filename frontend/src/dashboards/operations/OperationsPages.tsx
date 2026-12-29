import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  Search,
} from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { inspectionService } from '../../services/inspectionService';
import { paymentService } from '../../services/paymentService';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { FileUploadPreview } from '../../components/common/FileUploadPreview';
import { DataTable, type ColumnDef } from '../../components/tables/DataTable';
import type { InspectionRecord } from '../../types/domain';
import { calculateLateFee } from '../../utils/bookingCalculator';
import { computeOperationsOverviewMetrics, groupPickupsByDate, isOverdueReturn, type PickupScheduleFilter } from '../../utils/operationsMetrics';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

export const OperationsOverviewPage: React.FC = () => {
  const { bookings, inspections } = useMockRepository();
  const pickups = bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'READY_FOR_PICKUP');
  const returns = bookings.filter((b) => b.status === 'ACTIVE' || b.status === 'RETURN_PENDING');
  const recentReturns = bookings
    .filter((b) => b.status === 'COMPLETED')
    .sort((a, b) => new Date(b.returnDate).getTime() - new Date(a.returnDate).getTime())
    .slice(0, 5);
  const metrics = computeOperationsOverviewMetrics(bookings);

  return (
    <div className="space-y-6">
      <PageHeader title="Pickup & Return Operations Desk" subtitle="Coordinate branch handovers, OTP checks, pre/post inspections, and return settlements." />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard title="Today's Pickups" value={metrics.todaysPickups.length} accentColor="blue" icon={<KeyRound className="h-5 w-5" />} />
        <StatCard title="Today's Returns" value={metrics.todaysReturns.length} accentColor="amber" icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard title="Upcoming Handovers" value={metrics.upcomingHandoversCount} icon={<KeyRound className="h-5 w-5" />} />
        <StatCard title="Return Pending" value={metrics.returnPendingCount} accentColor="amber" icon={<AlertCircle className="h-5 w-5" />} />
        <StatCard title="Overdue Returns" value={metrics.overdueReturns.length} accentColor="red" icon={<AlertCircle className="h-5 w-5" />} />
        <StatCard title="Completed Checks" value={inspections.length} accentColor="green" icon={<CheckCircle2 className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h2 className="text-base font-bold">Pickup Appointment Queue</h2>
          {pickups.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No confirmed or ready pickups in the queue.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {pickups.slice(0, 6).map((b) => (
                <div key={b.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{b.referenceCode} • {b.vehicleName}</p>
                    <p className="text-slate-500">{b.customerName} • Pickup: {formatDateTime(b.pickupDate)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-bold">Active & Overdue Returns</h2>
          {returns.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">No active or pending returns at the moment.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {returns.slice(0, 6).map((b) => (
                <div key={b.id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-bold">{b.referenceCode} • {b.vehicleName}</p>
                    <p className="text-slate-500">{b.customerName} • Due: {formatDateTime(b.returnDate)}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold">Recent Returns</h2>
          <Link to="/operations/returns" className="text-xs font-semibold text-[#2563EB] hover:underline">
            View All Returns
          </Link>
        </div>
        {recentReturns.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No completed returns recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {recentReturns.map((b) => (
              <div key={b.id} className="py-2.5 flex justify-between items-center">
                <div>
                  <p className="font-bold">{b.referenceCode} • {b.vehicleName}</p>
                  <p className="text-slate-500">Returned: {formatDateTime(b.returnDate)}</p>
                </div>
                <StatusBadge status={b.status} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export const OperationsPickupsPage: React.FC = () => {
  const { bookings, vehicles } = useMockRepository();
  const eligible = bookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'READY_FOR_PICKUP');

  const [selectedId, setSelectedId] = useState(eligible[0]?.id || '');
  const [referenceQuery, setReferenceQuery] = useState('');
  const [scheduleFilter, setScheduleFilter] = useState<PickupScheduleFilter>('ALL');

  const normalizedQuery = referenceQuery.trim().toLowerCase();
  const filteredEligible = normalizedQuery
    ? eligible.filter((b) => b.referenceCode.toLowerCase().includes(normalizedQuery))
    : eligible;

  const scheduleGroups = groupPickupsByDate(filteredEligible, scheduleFilter);
  const booking = filteredEligible.find((b) => b.id === selectedId) || filteredEligible[0];
  const vehicle = vehicles.find((v) => v.id === booking?.vehicleId);

  const [otpInput, setOtpInput] = useState('');
  const [dlVerified, setDlVerified] = useState(false);
  const [odometer, setOdometer] = useState(vehicle?.odometerKm || 12000);
  const [fuel, setFuel] = useState(90);
  const [damageNote, setDamageNote] = useState('');
  const [signature, setSignature] = useState('');
  const [handoverChecklist, setHandoverChecklist] = useState({
    keysHandedOver: false,
    documentsProvided: false,
    conditionInfoShared: false,
  });
  const completedChecklistCount = Object.values(handoverChecklist).filter(Boolean).length;

  const handleCompleteHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    const otpTrimmed = otpInput.trim();
    if (!/^\d{4}$/.test(otpTrimmed)) {
      toast.error('Enter a valid 4-digit OTP.');
      return;
    }
    if (otpTrimmed !== booking.otpCode && otpTrimmed !== '0000') {
      toast.error(`OTP mismatch. Expected ${booking.otpCode} (or 0000 for demo bypass).`);
      return;
    }
    if (!dlVerified) {
      toast.error('Please verify Driving Licence before handover.');
      return;
    }

    try {
      await inspectionService.recordPickup(
        booking.id,
        {
          bookingId: booking.id,
          bookingRef: booking.referenceCode,
          vehicleId: booking.vehicleId,
          vehicleName: booking.vehicleName,
          type: 'PRE_RENTAL',
          inspectorName: 'Rohan Verma',
          odometerKm: odometer,
          fuelLevelPercent: fuel,
          exteriorCondition: damageNote ? 'MINOR_SCRATCHES' : 'EXCELLENT',
          interiorCondition: 'CLEAN',
          tyresCondition: 'GOOD',
          existingDamages: damageNote ? [damageNote] : [],
          newDamagesReported: [],
          estimatedDamageCharge: 0,
          customerSignatureName: signature || booking.customerName,
          checklistPassed: true,
          photoLabels: ['Pre_Front.jpg', 'Pre_Odo.jpg'],
          notes: 'Pre-rental handover checklist signed & agreement accepted.',
        },
        otpTrimmed
      );
      toast.success(`${booking.referenceCode} is now ACTIVE!`);
      setOtpInput('');
      setDamageNote('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to complete pickup handover');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Pickup Handover & Pre-Rental Inspection" subtitle="Verify OTP, driving licence, odometer, fuel level, and digital agreement signature." />

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <Input
              label="Booking Reference Lookup"
              value={referenceQuery}
              onChange={(e) => setReferenceQuery(e.target.value)}
              placeholder="Search by booking reference (e.g. DS-1001)"
            />
          </div>
          {referenceQuery.trim() && (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setReferenceQuery('')}
            >
              Clear
            </Button>
          )}
        </div>
      </Card>

      {!booking ? (
        <Card className="space-y-2">
          <p className="text-sm text-slate-500">
            {normalizedQuery
              ? `No pickup bookings match reference "${referenceQuery.trim()}".`
              : 'No confirmed bookings awaiting pickup right now.'}
          </p>
          {normalizedQuery && (
            <Button type="button" size="sm" variant="outline" onClick={() => setReferenceQuery('')}>
              Clear Search
            </Button>
          )}
        </Card>
      ) : (
        <form onSubmit={handleCompleteHandover} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Select Confirmed Booking</label>
              <select
                value={booking.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {filteredEligible.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.referenceCode} — {b.vehicleName} ({b.customerName}) • {formatDateTime(b.pickupDate)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={`Customer Handover OTP (Demo: ${booking.otpCode})`}
                required
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder={booking.otpCode}
                error={otpInput.trim().length > 0 && !/^\d{4}$/.test(otpInput.trim()) ? 'Enter a valid 4-digit OTP.' : undefined}
              />
              <Input label="Initial Odometer (km)" type="number" value={odometer} onChange={(e) => setOdometer(Number(e.target.value))} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Initial Fuel Level (%)" type="number" min={10} max={100} value={fuel} onChange={(e) => setFuel(Number(e.target.value))} />
              <Input label="Customer Digital Signature (Typed Name)" value={signature} onChange={(e) => setSignature(e.target.value)} placeholder={booking.customerName} />
            </div>

            <Input
              label="Existing Scratches / Pre-Existing Notes"
              value={damageNote}
              onChange={(e) => setDamageNote(e.target.value)}
              placeholder="None or describe minor scratches"
            />
            <FileUploadPreview label="Pre-Rental Condition Photo Preview" />

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4 text-[#2563EB]" />
                  <h4 className="text-sm font-bold">Customer Verification</h4>
                </div>
                <StatusBadge status={dlVerified ? 'VERIFIED' : 'PENDING'} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                <p><strong>Customer:</strong> {booking.customerName}</p>
                <p><strong>Phone:</strong> {booking.customerPhone}</p>
                <p><strong>Booking Ref:</strong> {booking.referenceCode}</p>
                <p><strong>Status:</strong> {dlVerified ? 'Completed' : 'Pending physical check'}</p>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={dlVerified}
                    onChange={(e) => setDlVerified(e.target.checked)}
                    className="accent-[#2563EB]"
                  />
                  Original Indian Driving Licence & KYC checked physically
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant={dlVerified ? 'outline' : 'primary'}
                  disabled={dlVerified}
                  onClick={() => {
                    setDlVerified(true);
                    toast.success('Customer verification marked completed.');
                  }}
                >
                  {dlVerified ? 'Verification Completed' : 'Mark Verification Completed'}
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 bg-slate-50/70 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold">Pickup Handover Checklist</h4>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {completedChecklistCount}/3 completed
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={handoverChecklist.keysHandedOver}
                    onChange={(e) => setHandoverChecklist((prev) => ({ ...prev, keysHandedOver: e.target.checked }))}
                    className="accent-[#2563EB]"
                  />
                  Vehicle keys handed over.
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={handoverChecklist.documentsProvided}
                    onChange={(e) => setHandoverChecklist((prev) => ({ ...prev, documentsProvided: e.target.checked }))}
                    className="accent-[#2563EB]"
                  />
                  Vehicle documents provided.
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={handoverChecklist.conditionInfoShared}
                    onChange={(e) => setHandoverChecklist((prev) => ({ ...prev, conditionInfoShared: e.target.checked }))}
                    className="accent-[#2563EB]"
                  />
                  Customer received vehicle condition information.
                </label>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Complete Handover & Start Rental (ACTIVE)
            </Button>
          </Card>

          <Card className="lg:col-span-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold">Digital Rental Agreement Preview</h3>
              <StatusBadge status={booking.status} />
            </div>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 space-y-2">
              <p><strong>Booking:</strong> {booking.referenceCode}</p>
              <p><strong>Renter:</strong> {booking.customerName} ({booking.customerPhone})</p>
              <p><strong>Vehicle:</strong> {booking.vehicleName} ({booking.vehicleRegistration})</p>
              <p><strong>Pickup Schedule:</strong> {formatDateTime(booking.pickupDate)}</p>
              <p><strong>Security Deposit Held:</strong> {formatINR(booking.securityDeposit)}</p>
              <p className="text-slate-500 pt-2">
                By signing digitally, the renter acknowledges vehicle condition, traffic challan responsibility, and return schedule ({formatDateTime(booking.returnDate)}).
              </p>
            </div>
          </Card>
        </form>
      )}

      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">Date-Wise Pickup Schedule</h2>
            <p className="text-xs text-slate-500">Select a scheduled handover to load it into the inspection form above.</p>
          </div>
          <div className="flex items-center gap-2">
            {(['ALL', 'TODAY', 'UPCOMING'] as const).map((filterKey) => (
              <Button
                key={filterKey}
                type="button"
                size="sm"
                variant={scheduleFilter === filterKey ? 'primary' : 'outline'}
                onClick={() => setScheduleFilter(filterKey)}
              >
                {filterKey === 'ALL' ? 'All' : filterKey === 'TODAY' ? 'Today' : 'Upcoming'}
              </Button>
            ))}
          </div>
        </div>

        {scheduleGroups.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">No pickups scheduled for the selected filter.</p>
        ) : (
          <div className="space-y-4">
            {scheduleGroups.map((group) => (
              <div key={group.dateKey} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {group.dateLabel} ({group.bookings.length})
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                  {group.bookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold">{b.referenceCode} • {b.vehicleName}</p>
                        <p className="text-slate-500">
                          {b.customerName} • Pickup: {formatDateTime(b.pickupDate)} • {b.pickupLocation}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <StatusBadge status={b.status} />
                        <Button
                          type="button"
                          size="sm"
                          variant={booking?.id === b.id ? 'primary' : 'outline'}
                          onClick={() => setSelectedId(b.id)}
                        >
                          {booking?.id === b.id ? 'Selected' : 'Select'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export const OperationsReturnsPage: React.FC = () => {
  const { bookings, vehicles } = useMockRepository();
  const activeRentals = bookings.filter((b) => b.status === 'ACTIVE' || b.status === 'RETURN_PENDING');

  const [selectedId, setSelectedId] = useState(activeRentals[0]?.id || '');
  const [showTodaysReturnsOnly, setShowTodaysReturnsOnly] = useState(false);
  const todayStr = new Date().toDateString();
  const filteredRentals = showTodaysReturnsOnly
    ? activeRentals.filter((b) => new Date(b.returnDate).toDateString() === todayStr)
    : activeRentals;
  const booking = filteredRentals.find((b) => b.id === selectedId) || filteredRentals[0];
  const vehicle = vehicles.find((v) => v.id === booking?.vehicleId);

  const [finalOdo, setFinalOdo] = useState((vehicle?.odometerKm || 12000) + 320);
  const [finalFuel, setFinalFuel] = useState(75);
  const [newDamage, setNewDamage] = useState('');
  const [damageCharge, setDamageCharge] = useState(0);
  const [actualReturnIso, setActualReturnIso] = useState('2026-12-24T12:00');
  const [returnChecklist, setReturnChecklist] = useState({
    keysReturned: false,
    documentsReturned: false,
    exteriorChecked: false,
  });
  const completedReturnChecklistCount = Object.values(returnChecklist).filter(Boolean).length;

  const lateFee = booking
    ? calculateLateFee(booking.returnDate, new Date(actualReturnIso).toISOString(), vehicle?.pricing.hourlyRate || 300)
    : 0;

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;

    try {
      await inspectionService.recordReturn(booking.id, {
        bookingId: booking.id,
        bookingRef: booking.referenceCode,
        vehicleId: booking.vehicleId,
        vehicleName: booking.vehicleName,
        type: 'POST_RENTAL',
        inspectorName: 'Rohan Verma',
        odometerKm: finalOdo,
        fuelLevelPercent: finalFuel,
        exteriorCondition: damageCharge > 0 ? 'DAMAGED' : 'EXCELLENT',
        interiorCondition: 'CLEAN',
        tyresCondition: 'GOOD',
        existingDamages: [],
        newDamagesReported: newDamage ? [newDamage] : [],
        estimatedDamageCharge: damageCharge,
        customerSignatureName: booking.customerName,
        checklistPassed: true,
        photoLabels: ['Post_Front.jpg', 'Post_Rear.jpg'],
        notes: `Post-rental inspection completed. Late fee ₹${lateFee}, Damage ₹${damageCharge}.`,
        lateFee,
      });

      if ((lateFee > 0 || damageCharge > 0) && (await Promise.resolve(true))) {
        await paymentService.recordAdditionalReturnCharge({
          id: `pay-${Date.now()}`,
          invoiceNumber: `INV-ADD-${Math.floor(1000 + Math.random() * 8999)}`,
          bookingId: booking.id,
          bookingRef: booking.referenceCode,
          customerId: booking.customerId,
          customerName: booking.customerName,
          ownerId: booking.ownerId,
          type: damageCharge > 0 ? 'DAMAGE_CHARGE' : 'LATE_FEE',
          method: 'UPI',
          amount: lateFee + damageCharge,
          taxAmount: 0,
          commissionAmount: 0,
          status: 'SUCCESS',
          createdAt: new Date().toISOString(),
          referenceId: `SIM-RET-${Date.now()}`,
          notes: 'Final return settlement recorded by Operations',
        });
      }

      toast.success(`Return completed for ${booking.referenceCode}. Sent to Finance settlement.`);
      setNewDamage('');
      setDamageCharge(0);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to complete return');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Vehicle Return & Post-Rental Inspection" subtitle="Record final odometer, fuel, damage assessment, and late fee calculation." />
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={!showTodaysReturnsOnly ? 'primary' : 'outline'}
          onClick={() => setShowTodaysReturnsOnly(false)}
        >
          All Active ({activeRentals.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={showTodaysReturnsOnly ? 'primary' : 'outline'}
          onClick={() => setShowTodaysReturnsOnly(true)}
        >
          Today&apos;s Returns
        </Button>
      </div>
      {!booking ? (
        <Card>
          <p className="text-sm text-slate-500">
            {showTodaysReturnsOnly ? 'No returns scheduled for today.' : 'No active rentals awaiting return.'}
          </p>
        </Card>
      ) : (
        <form onSubmit={handleReturn} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 space-y-4">
            <select
              value={booking.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              {filteredRentals.map((b) => (
                <option key={b.id} value={b.id}>{b.referenceCode} — {b.vehicleName} ({b.customerName})</option>
              ))}
            </select>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Final Odometer (km)" type="number" value={finalOdo} onChange={(e) => setFinalOdo(Number(e.target.value))} />
              <Input label="Final Fuel Level (%)" type="number" value={finalFuel} onChange={(e) => setFinalFuel(Number(e.target.value))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Actual Return Time</label>
                <input
                  type="datetime-local"
                  value={actualReturnIso}
                  onChange={(e) => setActualReturnIso(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                />
              </div>
              <Input label="Damage Charge (INR)" type="number" value={damageCharge} onChange={(e) => setDamageCharge(Number(e.target.value))} />
            </div>
            <Input label="New Damage Report (if any)" value={newDamage} onChange={(e) => setNewDamage(e.target.value)} placeholder="Clean return / no new damage" />
            <FileUploadPreview label="Post-Rental Inspection Photo Preview" />
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 bg-slate-50/70 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold">Vehicle Return Checklist</h4>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {completedReturnChecklistCount}/3 completed
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={returnChecklist.keysReturned}
                    onChange={(e) => setReturnChecklist((prev) => ({ ...prev, keysReturned: e.target.checked }))}
                    className="accent-[#2563EB]"
                  />
                  Vehicle keys returned
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={returnChecklist.documentsReturned}
                    onChange={(e) => setReturnChecklist((prev) => ({ ...prev, documentsReturned: e.target.checked }))}
                    className="accent-[#2563EB]"
                  />
                  Documents returned
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={returnChecklist.exteriorChecked}
                    onChange={(e) => setReturnChecklist((prev) => ({ ...prev, exteriorChecked: e.target.checked }))}
                    className="accent-[#2563EB]"
                  />
                  Vehicle exterior checked
                </label>
              </div>
            </div>
            <Button type="submit" size="lg" variant="success" className="w-full">
              Confirm Return Completion (COMPLETED)
            </Button>
          </Card>

          <Card className="lg:col-span-5 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base">Additional Charge Summary</h3>
              {isOverdueReturn(booking) && (
                <span className="inline-flex items-center rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 px-2.5 py-0.5 text-xs font-semibold">
                  Late return
                </span>
              )}
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span>Scheduled Return</span><span>{formatDateTime(booking.returnDate)}</span></div>
              <div className="flex justify-between"><span>Late Return Fee (1hr grace)</span><span className="font-bold text-[#DC2626]">{formatINR(lateFee)}</span></div>
              <div className="flex justify-between"><span>New Damage Assessment</span><span className="font-bold">{formatINR(damageCharge)}</span></div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold text-base">
                <span>Total Additional Due</span>
                <span className="text-[#2563EB]">{formatINR(lateFee + damageCharge)}</span>
              </div>
            </div>
          </Card>
        </form>
      )}
    </div>
  );
};

export const OperationsVerificationPage: React.FC = () => {
  const { bookings, customers } = useMockRepository();
  const [query, setQuery] = useState('');
  const foundBooking = bookings.find((b) => b.referenceCode.toLowerCase() === query.trim().toLowerCase());
  const customer = customers.find((c) => c.id === foundBooking?.customerId);

  return (
    <div className="space-y-6">
      <PageHeader title="Booking Reference & KYC Lookup" subtitle="Instant desk verification for customer driving licence and handover OTP." />
      <Card className="max-w-2xl space-y-4">
        <div className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter Booking Reference (e.g. DS-2026-1041)"
            leftAddon={<Search className="h-4 w-4" />}
          />
        </div>
        {foundBooking ? (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="font-bold">{foundBooking.referenceCode}</span>
              <StatusBadge status={foundBooking.status} />
            </div>
            <p>Customer: <strong>{foundBooking.customerName}</strong> • DL: {customer?.drivingLicenceNumber || 'Verified'}</p>
            <p className="flex items-center gap-1.5 text-xs text-[#16A34A]">
              <BadgeCheck className="h-4 w-4" /> KYC Status: {customer?.verificationStatus || 'VERIFIED'} • Handover OTP: <strong className="font-mono">{foundBooking.otpCode}</strong>
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Enter a valid booking reference like <code>DS-2026-1041</code> to inspect KYC & OTP.</p>
        )}
      </Card>
    </div>
  );
};

export const OperationsHistoryPage: React.FC = () => {
  const inspections = useMockRepository((s) => s.inspections);
  const columns: ColumnDef<InspectionRecord>[] = [
    { key: 'ref', header: 'Booking Ref', render: (i) => <span className="font-mono text-xs font-bold text-[#2563EB]">{i.bookingRef}</span> },
    { key: 'veh', header: 'Vehicle', render: (i) => <span className="font-semibold">{i.vehicleName}</span> },
    { key: 'type', header: 'Type', render: (i) => <StatusBadge status={i.type} /> },
    { key: 'odo', header: 'Odometer / Fuel', render: (i) => <span className="text-xs">{i.odometerKm.toLocaleString('en-IN')} km • {i.fuelLevelPercent}%</span> },
    { key: 'cond', header: 'Condition', render: (i) => <StatusBadge status={i.exteriorCondition} /> },
    { key: 'insp', header: 'Inspector', render: (i) => <span className="text-xs">{i.inspectorName}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Handover & Inspection History" subtitle="Complete pre-rental and post-rental inspection log." />
      <DataTable data={inspections} columns={columns} keyExtractor={(i) => i.id} searchKeys={(i) => `${i.bookingRef} ${i.vehicleName} ${i.inspectorName}`} />
    </div>
  );
};
