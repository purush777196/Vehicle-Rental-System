import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Stepper } from '../../components/ui/RatingStars';
import { BOOKING_ADDONS, calculateBookingPrice, INSURANCE_PLANS } from '../../utils/bookingCalculator';
import { formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

const STEPS = [
  { label: 'Select Vehicle', description: 'Pick car, SUV, EV or bike' },
  { label: 'Dates & Add-ons', description: 'Check availability & extras' },
  { label: 'Review & Pay', description: 'Simulated INR checkout' },
  { label: 'Confirmed', description: 'Booking ref & OTP' },
];

export const CustomerBookingWizardPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const currentUser = useAppStore((s) => s.currentUser);
  const { vehicles, coupons, checkVehicleAvailability, createBooking, addPayment } = useMockRepository();

  const availableVehicles = useMemo(
    () => vehicles.filter((v) => !v.archived && v.status !== 'MAINTENANCE' && v.status !== 'INACTIVE'),
    [vehicles]
  );

  const initialVehId = searchParams.get('vehicleId') || availableVehicles[0]?.id || '';
  const [step, setStep] = useState(0);
  const [vehicleId, setVehicleId] = useState(initialVehId);
  const [pickupDate, setPickupDate] = useState(searchParams.get('pickup') || '2026-12-22T09:00');
  const [returnDate, setReturnDate] = useState(searchParams.get('return') || '2026-12-24T09:00');
  const [durationType, setDurationType] = useState<'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY'>('DAILY');
  const [selectedAddons, setSelectedAddons] = useState<string[]>(['gps']);
  const [insurancePlan, setInsurancePlan] = useState<'BASIC' | 'STANDARD' | 'ZERO_DEP'>('STANDARD');
  const [couponCode, setCouponCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'NET_BANKING' | 'CARD_SIMULATED'>('UPI');
  const [createdRef, setCreatedRef] = useState<{ ref: string; otp: string } | null>(null);

  const vehicle = availableVehicles.find((v) => v.id === vehicleId) || availableVehicles[0];
  const matchedCoupon = coupons.find((c) => c.active && c.code.toUpperCase() === couponCode.trim().toUpperCase());

  const avail = vehicle
    ? checkVehicleAvailability(vehicle.id, pickupDate, returnDate)
    : { available: false, conflictRef: 'NO_VEHICLE' };

  const quote = vehicle
    ? calculateBookingPrice({
        vehicle,
        pickupDate,
        returnDate,
        durationType,
        selectedAddonIds: selectedAddons,
        insurancePlan,
        couponDiscountPercent: matchedCoupon?.discountType === 'PERCENT' ? matchedCoupon.discountValue : undefined,
        couponFlatDiscount: matchedCoupon?.discountType === 'FLAT' ? matchedCoupon.discountValue : undefined,
      })
    : null;

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleConfirmBooking = () => {
    if (!vehicle || !quote || !quote.validDates) return;
    if (!avail.available) {
      toast.error(`Selected vehicle has an overlapping reservation (${avail.conflictRef}).`);
      return;
    }

    const bookingId = `bkg-${Date.now()}`;
    const refCode = `DS-2026-${String(Math.floor(2000 + Math.random() * 7999))}`;
    const otp = String(Math.floor(1000 + Math.random() * 8999));

    const res = createBooking({
      id: bookingId,
      referenceCode: refCode,
      vehicleId: vehicle.id,
      vehicleName: vehicle.name,
      vehicleCategory: vehicle.category,
      vehicleRegistration: vehicle.registrationNumber,
      customerId: currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01',
      customerName: currentUser?.name || 'Aarav Sharma',
      customerPhone: '+91 97220 00000',
      ownerId: vehicle.ownerId,
      branchId: vehicle.branchId,
      pickupLocation: vehicle.locationName,
      returnLocation: vehicle.locationName,
      pickupDate: new Date(pickupDate).toISOString(),
      returnDate: new Date(returnDate).toISOString(),
      durationType,
      durationUnits: quote.durationUnits,
      status: 'PENDING',
      paymentStatus: 'PAID',
      addons: selectedAddons,
      insurancePlan,
      baseAmount: quote.baseAmount,
      addonsAmount: quote.addonsAmount,
      insuranceAmount: quote.insuranceAmount,
      discountAmount: quote.discountAmount,
      taxAmount: quote.taxAmount,
      securityDeposit: quote.securityDeposit,
      lateFeeAmount: 0,
      damageChargeAmount: 0,
      totalAmount: quote.totalPayable,
      couponCode: matchedCoupon?.code,
      createdAt: new Date().toISOString(),
      otpCode: otp,
      timeline: [
        {
          status: 'PENDING',
          timestamp: new Date().toISOString(),
          actor: currentUser?.name || 'Aarav Sharma',
          note: 'Booking submitted with simulated upfront payment',
        },
      ],
    });

    if (!res.ok) {
      toast.error(res.error || 'Could not create booking.');
      return;
    }

    addPayment({
      id: `pay-${Date.now()}`,
      invoiceNumber: `INV-DS-26-${Math.floor(6000 + Math.random() * 3999)}`,
      bookingId,
      bookingRef: refCode,
      customerId: currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01',
      customerName: currentUser?.name || 'Aarav Sharma',
      ownerId: vehicle.ownerId,
      type: 'RENTAL_PAYMENT',
      method: paymentMethod,
      amount: quote.totalPayable,
      taxAmount: quote.taxAmount,
      commissionAmount: Math.round(quote.baseAmount * 0.15),
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
      referenceId: `SIM-PAY-${Date.now()}`,
      notes: 'Simulated customer checkout payment (Demo Mode)',
    });

    setCreatedRef({ ref: refCode, otp });
    setStep(3);
    toast.success(`Booking ${refCode} submitted! Owner/Manager can now review and confirm.`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multi-Step Booking Wizard"
        subtitle="Real-time availability check, INR breakdown, and simulated checkout connected to all dashboards."
      />

      <Card>
        <Stepper steps={STEPS} currentStep={step} />
      </Card>

      {step === 0 && vehicle && (
        <Card className="space-y-5">
          <h2 className="text-lg font-bold">Step 1: Select Vehicle</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">Choose Vehicle</label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {availableVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} — {v.city} ({formatINR(v.pricing.dailyRate)}/day) [{v.status}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">Rental Plan</label>
              <select
                value={durationType}
                onChange={(e) => setDurationType(e.target.value as typeof durationType)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="HOURLY">Hourly ({formatINR(vehicle.pricing.hourlyRate)}/hr)</option>
                <option value="DAILY">Daily ({formatINR(vehicle.pricing.dailyRate)}/day)</option>
                <option value="WEEKLY">Weekly ({formatINR(vehicle.pricing.weeklyRate)}/wk)</option>
                <option value="MONTHLY">Monthly ({formatINR(vehicle.pricing.monthlyRate)}/mo)</option>
              </select>
            </div>
          </div>
          <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <img src={vehicle.images[0]} alt={vehicle.name} className="h-20 w-32 object-cover rounded-xl shrink-0" />
            <div className="text-sm">
              <p className="font-bold">{vehicle.name}</p>
              <p className="text-xs text-slate-500">{vehicle.locationName} • {vehicle.registrationNumber}</p>
              <p className="text-xs text-[#2563EB] font-semibold mt-1">
                Deposit: {formatINR(vehicle.pricing.securityDeposit)}
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => setStep(1)}>Continue to Dates & Add-ons</Button>
          </div>
        </Card>
      )}

      {step === 1 && vehicle && (
        <Card className="space-y-6">
          <h2 className="text-lg font-bold">Step 2: Dates, Availability & Add-ons</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Pickup Date & Time</label>
              <input
                type="datetime-local"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">Return Date & Time</label>
              <input
                type="datetime-local"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
          </div>

          <div
            className={`p-3 rounded-xl text-xs font-semibold ${
              avail.available && quote?.validDates
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {!quote?.validDates
              ? quote?.errorMessage
              : avail.available
                ? 'Vehicle is available for your selected schedule.'
                : `Schedule conflict detected (${avail.conflictRef}). Choose different dates or another vehicle.`}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold">Optional Add-ons</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {BOOKING_ADDONS.map((addon) => {
                const checked = selectedAddons.includes(addon.id);
                return (
                  <label
                    key={addon.id}
                    className={`p-3.5 rounded-xl border cursor-pointer flex items-start gap-3 ${
                      checked ? 'border-[#2563EB] bg-blue-50/40 dark:bg-blue-950/20' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAddon(addon.id)}
                      className="mt-1 accent-[#2563EB]"
                    />
                    <div className="flex-1 text-xs">
                      <div className="flex justify-between font-bold">
                        <span>{addon.name}</span>
                        <span>{formatINR(addon.dailyPrice)}/day</span>
                      </div>
                      <p className="text-slate-500 mt-0.5">{addon.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold">Insurance Plan</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {INSURANCE_PLANS.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setInsurancePlan(plan.id)}
                  className={`text-left p-4 rounded-xl border transition-all ${
                    insurancePlan === plan.id
                      ? 'border-[#2563EB] bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex justify-between items-center text-sm font-bold">
                    <span>{plan.name}</span>
                    <span className="text-[#2563EB]">{plan.dailyPrice === 0 ? 'Free' : `${formatINR(plan.dailyPrice)}/d`}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{plan.description}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between">
            <Button variant="outline" onClick={() => setStep(0)}>Back</Button>
            <Button disabled={!avail.available || !quote?.validDates} onClick={() => setStep(2)}>
              Review Price Breakdown
            </Button>
          </div>
        </Card>
      )}

      {step === 2 && vehicle && quote && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 space-y-5">
            <h2 className="text-lg font-bold">Step 3: Promo Coupon & Simulated Payment</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Apply coupon (e.g. DRIVE10, FIRSTTRIP)"
                className="flex-1 h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm uppercase"
              />
            </div>
            {matchedCoupon && (
              <p className="text-xs text-[#16A34A] font-semibold">
                Coupon {matchedCoupon.code} applied ({matchedCoupon.description})
              </p>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-slate-500">Simulated Payment Mode (No Real Card Charged)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'UPI', label: 'Simulated UPI' },
                  { id: 'NET_BANKING', label: 'Demo NetBanking' },
                  { id: 'CARD_SIMULATED', label: 'Demo Card Gateway' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as typeof paymentMethod)}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                      paymentMethod === m.id ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/30 text-[#2563EB]' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <CreditCard className="h-4 w-4" /> {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>Demo notice: Do not enter real card details. Real payment gateway integration happens via Spring Boot backend.</span>
            </div>

            <div className="flex justify-between pt-2">
              <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
              <Button onClick={handleConfirmBooking}>Confirm & Pay (Simulated)</Button>
            </div>
          </Card>

          <Card className="lg:col-span-5 space-y-3 text-sm">
            <h3 className="font-bold text-base">INR Charge Summary</h3>
            <div className="space-y-2 text-xs border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex justify-between"><span>Base Rental ({quote.billableDays} days)</span><span>{formatINR(quote.baseAmount)}</span></div>
              {quote.weekendSurcharge > 0 && (
                <div className="flex justify-between"><span>Weekend Surcharge</span><span>{formatINR(quote.weekendSurcharge)}</span></div>
              )}
              <div className="flex justify-between"><span>Selected Add-ons</span><span>{formatINR(quote.addonsAmount)}</span></div>
              <div className="flex justify-between"><span>Insurance ({insurancePlan})</span><span>{formatINR(quote.insuranceAmount)}</span></div>
              {quote.discountAmount > 0 && (
                <div className="flex justify-between text-[#16A34A]"><span>Discount</span><span>-{formatINR(quote.discountAmount)}</span></div>
              )}
              <div className="flex justify-between"><span>GST (18%)</span><span>{formatINR(quote.taxAmount)}</span></div>
            </div>
            <div className="flex justify-between font-extrabold text-base">
              <span>Total Payable Now</span>
              <span className="text-[#2563EB] tabular-nums">{formatINR(quote.totalPayable)}</span>
            </div>
            <p className="text-xs text-slate-500">Refundable Deposit at Handover: {formatINR(quote.securityDeposit)}</p>
          </Card>
        </div>
      )}

      {step === 3 && createdRef && (
        <Card className="text-center py-10 space-y-4">
          <CheckCircle2 className="h-14 w-14 text-[#16A34A] mx-auto" />
          <h2 className="text-2xl font-extrabold">Booking Confirmed in Demo Repository!</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Reference: <strong className="font-mono text-[#2563EB]">{createdRef.ref}</strong> • Pickup OTP:{' '}
            <strong className="font-mono">{createdRef.otp}</strong>
          </p>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            This booking is now visible in the Vehicle Owner, Booking Manager, Operations, and Finance dashboards.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button onClick={() => navigate('/customer/bookings')}>View My Bookings</Button>
            <Button variant="outline" onClick={() => setStep(0)}>Book Another</Button>
          </div>
        </Card>
      )}
    </div>
  );
};
