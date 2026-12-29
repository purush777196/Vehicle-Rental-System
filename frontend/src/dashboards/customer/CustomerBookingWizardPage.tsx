import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { addDays, differenceInHours, format, isBefore, isValid, parseISO, startOfDay } from 'date-fns';
import {
  AlertCircle,
  Calendar,
  Clock,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { ENV } from '../../config/env';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { availabilityService, type AvailabilityCheckResult } from '../../services/availabilityService';
import { bookingService } from '../../services/bookingService';
import { couponService } from '../../services/couponService';
import { findMatchingBranchForCity, formatSavedAddressDisplay } from '../../services/addressService';
import { isApprovedActiveVehicle } from '../../services/vehicleService';
import { evaluateRewardVoucherEligibility } from '../../utils/loyaltyRules';
import type { Booking, Coupon, RedeemedRewardVoucher } from '../../types/domain';
import { PageHeader } from '../../components/common/PageHeader';
import { BookingConfirmationCard } from '../../components/common/BookingConfirmationCard';
import { BookingPriceSummary } from '../../components/common/BookingPriceSummary';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Stepper } from '../../components/ui/RatingStars';
import {
  ADDITIONAL_DRIVER_DAILY_RATE,
  calculateBookingPrice,
  getEligibleAddonsForVehicle,
  INSURANCE_PLANS,
  sanitizeAddonSelection,
} from '../../utils/bookingCalculator';
import { CATEGORY_IMAGE_MAP } from '../../utils/vehicleImages';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { toast } from 'sonner';

const STEPS = [
  { label: 'Vehicle Selection', description: 'Vehicle & locations' },
  { label: 'Rental Schedule', description: 'Dates & availability' },
  { label: 'Rental Options', description: 'Driver, insurance & extras' },
  { label: 'Booking Review', description: 'Summary & terms' },
  { label: 'Confirmation', description: 'Reference & status' },
];

function formatDurationLabel(pickupIso: string, returnIso: string): string {
  const start = parseISO(pickupIso);
  const end = parseISO(returnIso);
  if (!isValid(start) || !isValid(end)) return '';
  const totalHours = differenceInHours(end, start);
  if (totalHours <= 0) return '';
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days === 0) return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  if (hours === 0) return `${days} ${days === 1 ? 'day' : 'days'} (${totalHours} hrs)`;
  return `${days} ${days === 1 ? 'day' : 'days'}, ${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
}

export const CustomerBookingWizardPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const currentUser = useAppStore((s) => s.currentUser);
  const { vehicles, branches, customers, coupons, redeemedRewards, savedAddresses, addPayment } =
    useMockRepository();

  const todayStart = useMemo(() => startOfDay(new Date()), []);
  const defaultPickup = useMemo(
    () => `${format(addDays(todayStart, 2), 'yyyy-MM-dd')}T09:00`,
    [todayStart]
  );
  const defaultReturn = useMemo(
    () => `${format(addDays(todayStart, 4), 'yyyy-MM-dd')}T09:00`,
    [todayStart]
  );

  const availableVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) => isApprovedActiveVehicle(v) && (v.status === 'AVAILABLE' || v.id === searchParams.get('vehicleId'))
      ),
    [vehicles, searchParams]
  );

  const initialVehId = searchParams.get('vehicleId') || availableVehicles[0]?.id || '';
  const initialVehicle = availableVehicles.find((v) => v.id === initialVehId) || availableVehicles[0];

  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState('');

  // Step 1 state
  const [vehicleId, setVehicleId] = useState(initialVehicle?.id || '');
  const [durationType, setDurationType] = useState<'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY'>('DAILY');
  const [pickupLocation, setPickupLocation] = useState(initialVehicle?.locationName || '');
  const [returnLocation, setReturnLocation] = useState(initialVehicle?.locationName || '');

  // Step 2 state
  const [pickupDate, setPickupDate] = useState(searchParams.get('pickup') || defaultPickup);
  const [returnDate, setReturnDate] = useState(searchParams.get('return') || defaultReturn);
  const [availResult, setAvailResult] = useState<AvailabilityCheckResult>({ available: true });
  const [checkingAvail, setCheckingAvail] = useState(false);

  // Step 3 state
  const [additionalDriver, setAdditionalDriver] = useState(false);
  const [additionalDriverName, setAdditionalDriverName] = useState('');
  const [selectedAddons, setSelectedAddons] = useState<string[]>(['gps']);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>({ gps: 1 });
  const [insurancePlan, setInsurancePlan] = useState<'BASIC' | 'STANDARD' | 'ZERO_DEP'>('STANDARD');
  const [couponCode, setCouponCode] = useState((searchParams.get('coupon') || '').toUpperCase());
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [selectedRewardCode, setSelectedRewardCode] = useState(
    (searchParams.get('reward') || '').toUpperCase()
  );
  const [appliedReward, setAppliedReward] = useState<RedeemedRewardVoucher | null>(null);
  const [rewardError, setRewardError] = useState('');

  // Step 4 & 5 state
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'NET_BANKING' | 'CARD_SIMULATED'>('UPI');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  const vehicle = availableVehicles.find((v) => v.id === vehicleId) || availableVehicles[0];

  const customerProfile = useMemo(() => {
    const cid = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';
    return customers.find((c) => c.id === cid) || customers[0];
  }, [customers, currentUser?.id]);

  const customerSavedAddresses = useMemo(() => {
    const cid = customerProfile?.id || 'cust-01';
    return savedAddresses
      .filter((a) => a.customerId === cid)
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  }, [savedAddresses, customerProfile?.id]);

  const [selectedPickupAddressId, setSelectedPickupAddressId] = useState<string>('');
  const [selectedReturnAddressId, setSelectedReturnAddressId] = useState<string>('SAME');

  const selectedPickupAddress = useMemo(
    () => customerSavedAddresses.find((a) => a.id === selectedPickupAddressId) || null,
    [customerSavedAddresses, selectedPickupAddressId]
  );

  const selectedReturnAddress = useMemo(() => {
    if (selectedReturnAddressId === 'SAME') return selectedPickupAddress;
    return customerSavedAddresses.find((a) => a.id === selectedReturnAddressId) || null;
  }, [customerSavedAddresses, selectedReturnAddressId, selectedPickupAddress]);

  const handleSelectPickupAddress = (addressId: string) => {
    setSelectedPickupAddressId(addressId);
    const addr = customerSavedAddresses.find((a) => a.id === addressId);
    if (!addr) return;
    const matchedBranch = findMatchingBranchForCity(addr.city, branches);
    if (matchedBranch) {
      const hubLabel = `${matchedBranch.name}, ${matchedBranch.city}`;
      setPickupLocation(hubLabel);
      if (selectedReturnAddressId === 'SAME') {
        setReturnLocation(hubLabel);
      }
    }
  };

  const handleSelectReturnAddress = (addressId: string) => {
    setSelectedReturnAddressId(addressId);
    const addr =
      addressId === 'SAME'
        ? selectedPickupAddress
        : customerSavedAddresses.find((a) => a.id === addressId);
    if (!addr) return;
    const matchedBranch = findMatchingBranchForCity(addr.city, branches);
    if (matchedBranch) {
      setReturnLocation(`${matchedBranch.name}, ${matchedBranch.city}`);
    }
  };

  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    if (vehicle?.locationName) set.add(vehicle.locationName);
    for (const b of branches) {
      set.add(`${b.name}, ${b.city}`);
    }
    return Array.from(set);
  }, [branches, vehicle?.locationName]);

  const handleVehicleChange = (nextId: string) => {
    setVehicleId(nextId);
    const nextVeh = availableVehicles.find((v) => v.id === nextId);
    if (nextVeh) {
      setPickupLocation(nextVeh.locationName);
      setReturnLocation(nextVeh.locationName);
      const sanitized = sanitizeAddonSelection(nextVeh, selectedAddons, addonQuantities);
      setSelectedAddons(sanitized.selectedAddonIds);
      setAddonQuantities(sanitized.addonQuantities);
    }
    setStepError('');
  };

  useEffect(() => {
    if (!vehicle) return;
    const sanitized = sanitizeAddonSelection(vehicle, selectedAddons, addonQuantities);
    const sameIds =
      sanitized.selectedAddonIds.length === selectedAddons.length &&
      sanitized.selectedAddonIds.every((id, idx) => id === selectedAddons[idx]);
    if (!sameIds) {
      setSelectedAddons(sanitized.selectedAddonIds);
      setAddonQuantities(sanitized.addonQuantities);
    }
  }, [vehicle, selectedAddons, addonQuantities]);

  const eligibleAddons = useMemo(
    () => (vehicle ? getEligibleAddonsForVehicle(vehicle) : []),
    [vehicle]
  );

  const selectedPlanDetails = useMemo(
    () => INSURANCE_PLANS.find((p) => p.id === insurancePlan) || INSURANCE_PLANS[0],
    [insurancePlan]
  );

  const preCouponQuote = useMemo(
    () =>
      vehicle
        ? calculateBookingPrice({
            vehicle,
            pickupDate,
            returnDate,
            durationType,
            selectedAddonIds: selectedAddons,
            addonQuantities,
            additionalDriver,
            insurancePlan,
          })
        : null,
    [
      vehicle,
      pickupDate,
      returnDate,
      durationType,
      selectedAddons,
      addonQuantities,
      additionalDriver,
      insurancePlan,
    ]
  );

  const localQuote = useMemo(
    () =>
      vehicle
        ? calculateBookingPrice({
            vehicle,
            pickupDate,
            returnDate,
            durationType,
            selectedAddonIds: selectedAddons,
            addonQuantities,
            additionalDriver,
            insurancePlan,
            couponDiscountPercent:
              appliedCoupon?.discountType === 'PERCENT' ? appliedCoupon.discountValue : undefined,
            couponFlatDiscount:
              appliedCoupon?.discountType === 'FLAT' ? appliedCoupon.discountValue : undefined,
            couponMaxDiscount: appliedCoupon?.maxDiscount,
            rewardDiscountPercent:
              appliedReward?.discountType === 'PERCENT' ? appliedReward.discountValue : undefined,
            rewardFlatDiscount:
              appliedReward?.discountType === 'FLAT' ? appliedReward.discountValue : undefined,
            rewardMaxDiscount: appliedReward?.maxDiscount,
          })
        : null,
    [
      vehicle,
      pickupDate,
      returnDate,
      durationType,
      selectedAddons,
      addonQuantities,
      additionalDriver,
      insurancePlan,
      appliedCoupon,
      appliedReward,
    ]
  );

  const availableCustomerRewards = useMemo(() => {
    const cid = customerProfile?.id || 'cust-01';
    return redeemedRewards.filter((v) => v.customerId === cid && v.status === 'AVAILABLE');
  }, [redeemedRewards, customerProfile?.id]);

  const handleApplyReward = (overrideCode?: string) => {
    const code = (overrideCode ?? selectedRewardCode).trim().toUpperCase();
    if (!vehicle || !preCouponQuote?.validDates) {
      setRewardError('Select valid vehicle and dates before applying a loyalty reward.');
      return;
    }
    const candidate = availableCustomerRewards.find((v) => v.voucherCode.toUpperCase() === code);
    const check = evaluateRewardVoucherEligibility(
      candidate,
      customerProfile?.id || 'cust-01',
      preCouponQuote.subtotal
    );
    if (!check.eligible || !candidate) {
      const msg = check.error || 'Selected loyalty reward is not eligible for this booking.';
      setRewardError(msg);
      toast.error(msg);
      return;
    }
    setRewardError('');
    setSelectedRewardCode(candidate.voucherCode);
    setAppliedReward(candidate);
    toast.success(`Loyalty reward ${candidate.voucherCode} applied (-${formatINR(check.discountAmount)})`);
  };

  const handleRemoveReward = () => {
    if (!appliedReward) return;
    const code = appliedReward.voucherCode;
    setAppliedReward(null);
    setRewardError('');
    toast.info(`Reward ${code} removed`);
  };

  useEffect(() => {
    if (!appliedReward || !preCouponQuote?.validDates) return;
    if (preCouponQuote.subtotal < appliedReward.minBookingAmount) {
      setAppliedReward(null);
      setRewardError(
        `Reward ${appliedReward.voucherCode} removed: minimum booking amount ${formatINR(appliedReward.minBookingAmount)} not met.`
      );
    }
  }, [appliedReward, preCouponQuote?.validDates, preCouponQuote?.subtotal]);

  useEffect(() => {
    if (!appliedCoupon || !vehicle || !preCouponQuote?.validDates) return;
    const categoryMismatch =
      appliedCoupon.eligibleCategories &&
      appliedCoupon.eligibleCategories.length > 0 &&
      !appliedCoupon.eligibleCategories.includes(vehicle.category);
    const minOrderUnmet = preCouponQuote.subtotal < appliedCoupon.minOrderAmount;
    if (categoryMismatch || minOrderUnmet) {
      setAppliedCoupon(null);
      setCouponError(
        categoryMismatch
          ? `Coupon ${appliedCoupon.code} removed: valid only for ${appliedCoupon.eligibleCategories?.join(', ')} vehicles.`
          : `Coupon ${appliedCoupon.code} removed: minimum booking amount ${formatINR(appliedCoupon.minOrderAmount)} not met.`
      );
    }
  }, [appliedCoupon, vehicle, preCouponQuote?.validDates, preCouponQuote?.subtotal]);

  const handleApplyCoupon = async (overrideCode?: string) => {
    const codeToTest = (overrideCode ?? couponCode).trim().toUpperCase();
    if (!vehicle || !preCouponQuote?.validDates) {
      setCouponError('Select valid vehicle and rental dates before applying a coupon.');
      return;
    }
    setCouponError('');
    setApplyingCoupon(true);
    try {
      const res = await couponService.validateCoupon({
        code: codeToTest,
        customerId: customerProfile?.id,
        subtotalBeforeDiscount: preCouponQuote.subtotal,
        vehicleCategory: vehicle.category,
        currentlyAppliedCode: appliedCoupon?.code,
      });
      if (!res.valid || !res.coupon) {
        const msg = res.error || 'Invalid coupon code.';
        setCouponError(msg);
        toast.error(msg);
        return;
      }
      setCouponCode(res.coupon.code);
      setAppliedCoupon(res.coupon);
      toast.success(`Coupon ${res.coupon.code} applied! Saved ${formatINR(res.discountAmount)}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to validate coupon.';
      setCouponError(msg);
      toast.error(msg);
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    if (!appliedCoupon) return;
    const removedCode = appliedCoupon.code;
    setAppliedCoupon(null);
    setCouponCode('');
    setCouponError('');
    toast.info(`Coupon ${removedCode} removed`);
  };

  const activeOffersForVehicle = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    return coupons.filter(
      (c) =>
        c.active &&
        c.validUntil >= todayKey &&
        c.usageCount < c.usageLimit &&
        (!vehicle || !c.eligibleCategories?.length || c.eligibleCategories.includes(vehicle.category))
    );
  }, [coupons, vehicle]);

  const [serverQuote, setServerQuote] = useState<typeof localQuote>(null);

  useEffect(() => {
    if (ENV.USE_MOCK_API || !vehicle || !localQuote?.validDates) {
      setServerQuote(null);
      return;
    }
    let active = true;
    bookingService
      .calculateQuote({
        vehicle,
        pickupDate,
        returnDate,
        durationType,
        selectedAddonIds: selectedAddons,
        addonQuantities,
        additionalDriver,
        insurancePlan,
        couponDiscountPercent:
          appliedCoupon?.discountType === 'PERCENT' ? appliedCoupon.discountValue : undefined,
        couponFlatDiscount:
          appliedCoupon?.discountType === 'FLAT' ? appliedCoupon.discountValue : undefined,
        couponMaxDiscount: appliedCoupon?.maxDiscount,
      })
      .then((res) => {
        if (active) setServerQuote(res);
      })
      .catch(() => {
        if (active) setServerQuote(null);
      });
    return () => {
      active = false;
    };
  }, [
    vehicle,
    pickupDate,
    returnDate,
    durationType,
    selectedAddons,
    addonQuantities,
    additionalDriver,
    insurancePlan,
    appliedCoupon,
    localQuote?.validDates,
  ]);

  const quote = ENV.USE_MOCK_API ? localQuote : serverQuote || localQuote;

  const isScheduleInPast = useMemo(() => {
    if (!pickupDate) return false;
    const start = parseISO(pickupDate);
    return isValid(start) && isBefore(start, todayStart);
  }, [pickupDate, todayStart]);

  useEffect(() => {
    if (!vehicle || !quote?.validDates || isScheduleInPast) {
      setAvailResult({ available: false, reason: quote?.errorMessage || 'Invalid schedule.' });
      return;
    }

    let active = true;
    setCheckingAvail(true);
    availabilityService
      .checkAvailability(vehicle.id, pickupDate, returnDate)
      .then((res) => {
        if (active) setAvailResult(res);
      })
      .catch((err) => {
        if (active) {
          setAvailResult({
            available: false,
            reason: err instanceof Error ? err.message : 'Unable to check availability.',
          });
        }
      })
      .finally(() => {
        if (active) setCheckingAvail(false);
      });

    return () => {
      active = false;
    };
  }, [vehicle, pickupDate, returnDate, quote?.validDates, quote?.errorMessage, isScheduleInPast]);

  const toggleAddon = (id: string) => {
    if (!vehicle) return;
    const isCurrentlySelected = selectedAddons.includes(id);
    if (isCurrentlySelected) {
      setSelectedAddons((prev) => prev.filter((x) => x !== id));
      setAddonQuantities((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }

    const sanitized = sanitizeAddonSelection(
      vehicle,
      [...selectedAddons, id],
      { ...addonQuantities, [id]: addonQuantities[id] ?? 1 }
    );
    setSelectedAddons(sanitized.selectedAddonIds);
    setAddonQuantities(sanitized.addonQuantities);
  };

  const updateAddonQuantity = (id: string, delta: number) => {
    if (!vehicle) return;
    const currentQty = addonQuantities[id] ?? 1;
    const nextQty = currentQty + delta;
    if (nextQty <= 0) {
      toggleAddon(id);
      return;
    }
    const sanitized = sanitizeAddonSelection(vehicle, selectedAddons, {
      ...addonQuantities,
      [id]: nextQty,
    });
    setSelectedAddons(sanitized.selectedAddonIds);
    setAddonQuantities(sanitized.addonQuantities);
  };

  const handleNextStep = () => {
    setStepError('');

    if (step === 0) {
      if (!vehicle) {
        setStepError('Please select an available vehicle.');
        return;
      }
      if (!pickupLocation.trim() || !returnLocation.trim()) {
        setStepError('Please select both pickup and return locations.');
        return;
      }
      setStep(1);
      return;
    }

    if (step === 1) {
      if (isScheduleInPast) {
        setStepError('Pickup date cannot be in the past.');
        return;
      }
      if (!quote?.validDates) {
        setStepError(quote?.errorMessage || 'Please provide valid pickup and return dates.');
        return;
      }
      if (!availResult.available) {
        setStepError(
          availResult.reason || `Selected vehicle is unavailable (${availResult.conflictRef || 'CONFLICT'}).`
        );
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (additionalDriver && additionalDriverName.trim().length < 2) {
        setStepError('Enter the additional driver full name (at least 2 characters).');
        return;
      }
      setStep(3);
    }
  };

  const handlePrevStep = () => {
    setStepError('');
    setStep((prev) => Math.max(0, prev - 1));
  };

  const handleSubmitBooking = async () => {
    if (submitting || submitLockRef.current || createdBooking) return;
    setStepError('');

    if (!vehicle || !quote || !quote.validDates) {
      setStepError('Booking schedule or vehicle details are incomplete.');
      return;
    }
    if (!availResult.available) {
      setStepError(availResult.reason || 'Vehicle is no longer available for selected dates.');
      return;
    }
    if (!acceptTerms) {
      setStepError('You must accept the rental Terms & Conditions and Cancellation Policy.');
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);

    try {
      const bookingId = `bkg-${Date.now()}`;
      const refCode = ENV.USE_MOCK_API ? bookingService.generateBookingReference() : '';
      const otp = String(Math.floor(1000 + Math.random() * 8999));

      const customerId = customerProfile?.id || (currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01');
      const customerName = customerProfile?.name || currentUser?.name || 'Aarav Sharma';
      const customerPhone = customerProfile?.phone || '+91 97220 00000';
      const sanitizedBookingAddons = sanitizeAddonSelection(vehicle, selectedAddons, addonQuantities);

      const newBooking: Booking = {
        id: bookingId,
        referenceCode: refCode,
        vehicleId: vehicle.id,
        vehicleName: vehicle.name,
        vehicleCategory: vehicle.category,
        vehicleRegistration: vehicle.registrationNumber,
        customerId,
        customerName,
        customerPhone,
        ownerId: vehicle.ownerId,
        branchId: vehicle.branchId,
        pickupLocation,
        returnLocation,
        pickupAddress: selectedPickupAddress ? formatSavedAddressDisplay(selectedPickupAddress) : undefined,
        returnAddress: selectedReturnAddress ? formatSavedAddressDisplay(selectedReturnAddress) : undefined,
        pickupAddressLabel: selectedPickupAddress?.label,
        returnAddressLabel: selectedReturnAddress?.label,
        pickupDate: new Date(pickupDate).toISOString(),
        returnDate: new Date(returnDate).toISOString(),
        durationType,
        durationUnits: quote.durationUnits,
        status: 'PENDING',
        paymentStatus: 'PAID',
        addons: sanitizedBookingAddons.selectedAddonIds,
        addonQuantities: sanitizedBookingAddons.addonQuantities,
        additionalDriver,
        additionalDriverName: additionalDriver ? additionalDriverName.trim() : undefined,
        insurancePlan,
        baseAmount: quote.baseAmount,
        addonsAmount: quote.addonsAmount + quote.additionalDriverAmount,
        insuranceAmount: quote.insuranceAmount,
        discountAmount: quote.discountAmount,
        taxAmount: quote.taxAmount,
        securityDeposit: quote.securityDeposit,
        lateFeeAmount: 0,
        damageChargeAmount: 0,
        totalAmount: quote.totalPayable,
        couponCode: appliedCoupon?.code,
        rewardVoucherCode: appliedReward?.voucherCode,
        createdAt: new Date().toISOString(),
        otpCode: otp,
        timeline: [
          {
            status: 'PENDING',
            timestamp: new Date().toISOString(),
            actor: customerName,
            note: ENV.USE_MOCK_API
              ? 'Demo booking submitted for manager approval'
              : 'Booking submitted for review',
          },
        ],
      };

      const res = await bookingService.createBooking(newBooking);
      if (!res.ok || !res.booking) {
        const message = res.error || 'Could not submit booking request.';
        setStepError(message);
        toast.error(message);
        submitLockRef.current = false;
        return;
      }

      if (ENV.USE_MOCK_API) {
        addPayment({
          id: `pay-${Date.now()}`,
          invoiceNumber: `INV-DS-26-${Math.floor(6000 + Math.random() * 3999)}`,
          bookingId: res.booking.id,
          bookingRef: res.booking.referenceCode,
          customerId,
          customerName,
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
      }

      setCreatedBooking(res.booking);
      setStep(4);
      toast.success(`Booking ${res.booking.referenceCode} submitted (Status: PENDING)!`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to submit booking.';
      setStepError(message);
      toast.error(message);
      submitLockRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  const durationLabel = quote?.validDates ? formatDurationLabel(pickupDate, returnDate) : '';

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-6">
        <PageHeader
          title="Multi-Step Booking Wizard"
          subtitle={
            ENV.USE_MOCK_API
              ? 'Demo Booking Mode: availability checks, INR breakdown, and manager sync run against the local repository.'
              : 'Complete your reservation with real-time availability and pricing verification.'
          }
        />

        <Card>
          <Stepper steps={STEPS} currentStep={step} />
        </Card>
      </div>

      {stepError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-xs text-[#DC2626] font-medium"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{stepError}</span>
        </div>
      )}

      {/* Step 1 – Vehicle Selection */}
      {step === 0 && vehicle && (
        <Card className="space-y-5">
          <h2 className="text-lg font-bold">Step 1: Vehicle Selection & Locations</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wizard-vehicle" className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">
                Selected Vehicle
              </label>
              <select
                id="wizard-vehicle"
                value={vehicleId}
                onChange={(e) => handleVehicleChange(e.target.value)}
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
              <label htmlFor="wizard-plan" className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">
                Rental Plan
              </label>
              <select
                id="wizard-plan"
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

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <img
              src={vehicle.images[0] || CATEGORY_IMAGE_MAP[vehicle.category]}
              alt={vehicle.name}
              className="h-24 w-full sm:w-36 object-cover rounded-xl shrink-0"
            />
            <div className="text-sm space-y-1 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-slate-900 dark:text-white">{vehicle.name}</p>
                <StatusBadge status={vehicle.status} />
              </div>
              <p className="text-xs text-slate-500">
                {vehicle.brand} • {vehicle.category} • {vehicle.fuelType} • {vehicle.transmission} • {vehicle.registrationNumber}
              </p>
              <div className="flex flex-wrap gap-4 pt-1 text-xs">
                <span className="font-bold text-[#2563EB]">{formatINR(vehicle.pricing.dailyRate)}/day</span>
                <span className="text-slate-500">Hourly: {formatINR(vehicle.pricing.hourlyRate)}</span>
                <span className="text-slate-500">Security Deposit: {formatINR(vehicle.pricing.securityDeposit)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wizard-pickup-loc" className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">
                Pickup Location
              </label>
              <select
                id="wizard-pickup-loc"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {locationOptions.map((loc) => (
                  <option key={`p-${loc}`} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="wizard-return-loc" className="block text-xs font-semibold uppercase text-slate-500 mb-1.5">
                Return Location
              </label>
              <select
                id="wizard-return-loc"
                value={returnLocation}
                onChange={(e) => setReturnLocation(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                {locationOptions.map((loc) => (
                  <option key={`r-${loc}`} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {customerSavedAddresses.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB]" /> Saved Address Selection (Optional Doorstep / Hub Match)
                </p>
                <Link to="/customer/addresses" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  Manage Saved Addresses
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wizard-saved-pickup-address" className="block text-xs font-semibold text-slate-500 mb-1">
                    Saved Pickup Address
                  </label>
                  <select
                    id="wizard-saved-pickup-address"
                    value={selectedPickupAddressId}
                    onChange={(e) => handleSelectPickupAddress(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  >
                    <option value="">Use Branch Hub Only</option>
                    {customerSavedAddresses.map((addr) => (
                      <option key={addr.id} value={addr.id}>
                        {addr.label}{addr.isDefault ? ' (Default)' : ''} — {addr.addressLine}, {addr.city} ({addr.pinCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wizard-saved-return-address" className="block text-xs font-semibold text-slate-500 mb-1">
                    Saved Return Address
                  </label>
                  <select
                    id="wizard-saved-return-address"
                    value={selectedReturnAddressId}
                    onChange={(e) => handleSelectReturnAddress(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  >
                    <option value="SAME">Same as Pickup Address / Branch Hub</option>
                    {customerSavedAddresses.map((addr) => (
                      <option key={addr.id} value={addr.id}>
                        {addr.label} — {addr.addressLine}, {addr.city} ({addr.pinCode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(selectedPickupAddress || selectedReturnAddress) && (
                <div
                  data-testid="wizard-selected-address-preview"
                  className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1"
                >
                  {selectedPickupAddress && (
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <p className="font-bold text-slate-800 dark:text-slate-100">
                        Pickup ({selectedPickupAddress.label}): {selectedPickupAddress.city}, {selectedPickupAddress.state} — {selectedPickupAddress.pinCode}
                      </p>
                      <p className="text-slate-500">{selectedPickupAddress.addressLine}</p>
                      {selectedPickupAddress.landmark && (
                        <p className="text-slate-400">Landmark: {selectedPickupAddress.landmark}</p>
                      )}
                    </div>
                  )}
                  {selectedReturnAddress && (
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <p className="font-bold text-slate-800 dark:text-slate-100">
                        Return ({selectedReturnAddress.label}): {selectedReturnAddress.city}, {selectedReturnAddress.state} — {selectedReturnAddress.pinCode}
                      </p>
                      <p className="text-slate-500">{selectedReturnAddress.addressLine}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end">
            <Button type="button" onClick={handleNextStep}>
              Continue
            </Button>
          </div>
        </Card>
      )}

      {/* Step 2 – Rental Schedule */}
      {step === 1 && vehicle && (
        <Card className="space-y-5">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Calendar className="h-5 w-5 text-[#2563EB]" /> Step 2: Rental Schedule
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wizard-pickup-date" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Pickup Date & Time
              </label>
              <input
                id="wizard-pickup-date"
                type="datetime-local"
                value={pickupDate}
                onChange={(e) => {
                  setStepError('');
                  setPickupDate(e.target.value);
                }}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="wizard-return-date" className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Return Date & Time
              </label>
              <input
                id="wizard-return-date"
                type="datetime-local"
                value={returnDate}
                onChange={(e) => {
                  setStepError('');
                  setReturnDate(e.target.value);
                }}
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              />
            </div>
          </div>

          <div
            role="status"
            className={`p-3 rounded-xl text-xs font-semibold ${
              !isScheduleInPast && availResult.available && quote?.validDates
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'
            }`}
          >
            {isScheduleInPast
              ? 'Pickup date cannot be in the past.'
              : !quote?.validDates
                ? quote?.errorMessage
                : checkingAvail
                  ? 'Checking schedule availability...'
                  : availResult.available
                    ? 'Vehicle is available for your selected rental schedule.'
                    : availResult.reason || `Schedule conflict detected (${availResult.conflictRef}).`}
          </div>

          {!isScheduleInPast && quote?.validDates && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                  <Clock className="h-4 w-4 text-[#2563EB]" /> Total Rental Duration:{' '}
                  <strong className="text-slate-900 dark:text-white" data-testid="wizard-duration">
                    {durationLabel}
                  </strong>
                </span>
                <span className="font-bold text-[#2563EB] tabular-nums">
                  Estimated Total: {formatINR(quote.totalPayable)}
                </span>
              </div>
              <BookingPriceSummary
                title="Live Rental Cost Breakdown"
                quote={quote}
                durationType={durationType}
                insurancePlan={insurancePlan}
                selectedAddonIds={selectedAddons}
                additionalDriver={additionalDriver}
                couponCode={appliedCoupon?.code}
              />
            </div>
          )}

          <div className="flex justify-between">
            <Button type="button" variant="outline" onClick={handlePrevStep}>
              Previous
            </Button>
            <Button
              type="button"
              onClick={handleNextStep}
              disabled={isScheduleInPast || !quote?.validDates || !availResult.available || checkingAvail}
            >
              Continue
            </Button>
          </div>
        </Card>
      )}

      {/* Step 3 – Rental Options */}
      {step === 2 && vehicle && (
        <Card className="space-y-6">
          <h2 className="text-lg font-bold">Step 3: Rental Options & Protection</h2>

          {/* Additional Driver */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={additionalDriver}
                onChange={(e) => {
                  setAdditionalDriver(e.target.checked);
                  setStepError('');
                }}
                className="mt-1 accent-[#2563EB]"
              />
              <div className="flex-1 text-xs">
                <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <UserPlus className="h-4 w-4 text-[#2563EB]" /> Additional Driver Option
                  </span>
                  <span>{formatINR(ADDITIONAL_DRIVER_DAILY_RATE)}/day</span>
                </div>
                <p className="text-slate-500 mt-0.5">
                  Authorize a second verified driver (valid Driving Licence required at handover).
                </p>
              </div>
            </label>
            {additionalDriver && (
              <Input
                label="Additional Driver Full Name"
                placeholder="Enter co-driver full name"
                value={additionalDriverName}
                onChange={(e) => setAdditionalDriverName(e.target.value)}
              />
            )}
          </div>

          {/* Insurance Package */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Insurance Package</h3>
              {ENV.USE_MOCK_API && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  Demo Protection Plans
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {INSURANCE_PLANS.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  aria-pressed={insurancePlan === plan.id}
                  onClick={() => setInsurancePlan(plan.id)}
                  className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                    insurancePlan === plan.id
                      ? 'border-[#2563EB] bg-blue-50/50 dark:bg-blue-950/30 ring-1 ring-[#2563EB]'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-center gap-2 text-xs mb-1">
                      <span className="px-2 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {plan.tierLabel || plan.id}
                      </span>
                      <span className="text-[#2563EB] font-bold">
                        {plan.dailyPrice === 0 ? 'Free' : `${formatINR(plan.dailyPrice)}/d`}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{plan.name}</p>
                    <p className="text-xs text-slate-500 mt-1">{plan.description}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] space-y-1">
                    <p className="text-slate-700 dark:text-slate-200">
                      <span className="font-semibold">Coverage:</span> {plan.coverageLimit}
                    </p>
                    <p className="text-slate-700 dark:text-slate-200">
                      <span className="font-semibold">Deductible:</span>{' '}
                      {plan.deductible === 0 ? '₹0 (Zero Deductible)' : formatINR(plan.deductible)}
                    </p>
                    {plan.exclusions && plan.exclusions.length > 0 && (
                      <p className="text-slate-500">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">Exclusions:</span>{' '}
                        {plan.exclusions.join('; ')}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Add-ons */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Available Rental Add-ons</h3>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#2563EB]">
                Compatible with {vehicle.category} ({eligibleAddons.length} available)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {eligibleAddons.map((addon) => {
                const checked = selectedAddons.includes(addon.id);
                const qty = addonQuantities[addon.id] ?? 1;
                const maxQty = addon.maxQuantity ?? 1;
                return (
                  <div
                    key={addon.id}
                    data-testid={`addon-card-${addon.id}`}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      checked
                        ? 'border-[#2563EB] bg-blue-50/40 dark:bg-blue-950/20'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAddon(addon.id)}
                        className="mt-1 accent-[#2563EB]"
                      />
                      <div className="flex-1 text-xs">
                        <div className="flex justify-between gap-2 font-bold">
                          <span className="text-slate-900 dark:text-white">{addon.name}</span>
                          <span className="text-[#2563EB] shrink-0">{formatINR(addon.dailyPrice)}/day</span>
                        </div>
                        <p className="text-slate-500 mt-0.5">{addon.description}</p>
                      </div>
                    </label>
                    <div className="flex items-center justify-between gap-2 pl-6 text-[11px]">
                      <span className="text-[#16A34A] font-semibold">Available</span>
                      {checked && maxQty > 1 ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-500">Qty:</span>
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${addon.name}`}
                            onClick={() => updateAddonQuantity(addon.id, -1)}
                            className="h-6 w-6 rounded-md border border-slate-300 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span
                            className="font-bold min-w-[1.25rem] text-center tabular-nums"
                            data-testid={`addon-qty-${addon.id}`}
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${addon.name}`}
                            disabled={qty >= maxQty}
                            onClick={() => updateAddonQuantity(addon.id, 1)}
                            className="h-6 w-6 rounded-md border border-slate-300 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      ) : checked ? (
                        <button
                          type="button"
                          onClick={() => toggleAddon(addon.id)}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Promo Coupon */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <label htmlFor="wizard-coupon" className="block text-xs font-semibold uppercase text-slate-500">
              Promo Coupon & Discount Code
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="wizard-coupon"
                type="text"
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value.toUpperCase());
                  if (couponError) setCouponError('');
                }}
                placeholder="Enter coupon code (e.g. DRIVE10, FIRSTTRIP)"
                className="flex-1 sm:max-w-xs h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm uppercase"
              />
              <Button
                type="button"
                size="sm"
                loading={applyingCoupon}
                onClick={() => void handleApplyCoupon()}
              >
                Apply Coupon
              </Button>
              {appliedCoupon && (
                <Button type="button" size="sm" variant="outline" onClick={handleRemoveCoupon}>
                  Remove Coupon
                </Button>
              )}
            </div>
            {couponError && (
              <p className="text-xs text-[#DC2626] font-medium" role="alert">
                {couponError}
              </p>
            )}
            {appliedCoupon && (
              <p className="text-xs text-[#16A34A] font-semibold" data-testid="applied-coupon-banner">
                Coupon {appliedCoupon.code} applied ({appliedCoupon.description}) — Saving{' '}
                {formatINR(quote?.discountAmount || 0)}
              </p>
            )}
            {activeOffersForVehicle.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
                <span className="text-slate-500">Available for this vehicle:</span>
                {activeOffersForVehicle.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCouponCode(c.code);
                      void handleApplyCoupon(c.code);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] font-mono font-bold hover:bg-blue-100"
                  >
                    {c.code}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Loyalty Reward Voucher */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <label htmlFor="wizard-reward-select" className="block text-xs font-semibold uppercase text-slate-500">
              Loyalty Reward Voucher ({availableCustomerRewards.length} available)
            </label>
            {availableCustomerRewards.length === 0 ? (
              <p className="text-xs text-slate-500">
                No redeemed loyalty vouchers available. Visit{' '}
                <Link to="/customer/loyalty" className="text-[#2563EB] font-semibold hover:underline">
                  Loyalty & Rewards
                </Link>{' '}
                to redeem points.
              </p>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  id="wizard-reward-select"
                  value={selectedRewardCode}
                  onChange={(e) => {
                    setSelectedRewardCode(e.target.value);
                    if (rewardError) setRewardError('');
                  }}
                  className="flex-1 sm:max-w-sm h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                >
                  <option value="">Select a redeemed reward voucher...</option>
                  {availableCustomerRewards.map((v) => (
                    <option key={v.id} value={v.voucherCode}>
                      {v.voucherCode} — {v.rewardTitle} (Min {formatINR(v.minBookingAmount)})
                    </option>
                  ))}
                </select>
                <Button type="button" size="sm" onClick={() => handleApplyReward()}>
                  Apply Reward
                </Button>
                {appliedReward && (
                  <Button type="button" size="sm" variant="outline" onClick={handleRemoveReward}>
                    Remove Reward
                  </Button>
                )}
              </div>
            )}
            {rewardError && (
              <p className="text-xs text-[#DC2626] font-medium" role="alert">
                {rewardError}
              </p>
            )}
            {appliedReward && (
              <p className="text-xs text-[#16A34A] font-semibold" data-testid="applied-reward-banner">
                Reward {appliedReward.voucherCode} applied ({appliedReward.rewardTitle})
              </p>
            )}
          </div>

          <BookingPriceSummary
            title="Updated Price Breakdown"
            quote={quote}
            durationType={durationType}
            insurancePlan={insurancePlan}
            selectedAddonIds={selectedAddons}
            addonQuantities={addonQuantities}
            additionalDriver={additionalDriver}
            couponCode={[appliedCoupon?.code, appliedReward?.voucherCode].filter(Boolean).join(' + ') || undefined}
          />

          <div className="flex justify-between">
            <Button type="button" variant="outline" onClick={handlePrevStep}>
              Previous
            </Button>
            <Button type="button" onClick={handleNextStep}>
              Continue
            </Button>
          </div>
        </Card>
      )}

      {/* Step 4 – Booking Review */}
      {step === 3 && vehicle && quote && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 space-y-5">
            <h2 className="text-lg font-bold">Step 4: Booking Review & Terms</h2>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-slate-500">Customer Information</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <p>
                  <span className="text-slate-500">Name:</span>{' '}
                  <strong>{customerProfile?.name || currentUser?.name || 'Aarav Sharma'}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Email:</span>{' '}
                  <strong>{customerProfile?.email || currentUser?.email || 'aarav.sharma@example.in'}</strong>
                </p>
                <p>
                  <span className="text-slate-500">Mobile:</span>{' '}
                  <strong>{customerProfile?.phone || '+91 97220 00000'}</strong>
                </p>
                <p className="flex items-center gap-1.5">
                  <span className="text-slate-500">KYC Status:</span>
                  <StatusBadge status={customerProfile?.verificationStatus || 'VERIFIED'} />
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-bold uppercase tracking-wider text-slate-500">Vehicle & Rental Schedule</p>
              <p className="font-bold text-sm text-slate-900 dark:text-white">
                {vehicle.name} ({vehicle.registrationNumber})
              </p>
              <p className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <MapPin className="h-3.5 w-3.5 text-[#2563EB]" /> Pickup: {pickupLocation} • Return: {returnLocation}
              </p>
              {selectedPickupAddress && (
                <p className="text-xs text-slate-500" data-testid="review-saved-address">
                  Saved Pickup ({selectedPickupAddress.label}):{' '}
                  <strong>{formatSavedAddressDisplay(selectedPickupAddress)}</strong>
                </p>
              )}
              <p className="text-slate-600 dark:text-slate-300">
                {formatDateTime(pickupDate)} → {formatDateTime(returnDate)} ({durationLabel})
              </p>
              <p className="text-slate-500">
                Insurance:{' '}
                <strong>
                  {selectedPlanDetails.name} ({selectedPlanDetails.tierLabel || insurancePlan})
                </strong>{' '}
                • Coverage: {selectedPlanDetails.coverageLimit}
                {additionalDriver ? ` • Additional Driver: ${additionalDriverName}` : ''}
              </p>
              <p className="text-slate-500" data-testid="review-selected-addons">
                Add-ons:{' '}
                <strong>
                  {selectedAddons.length > 0
                    ? selectedAddons
                        .map((id) => {
                          const item = eligibleAddons.find((a) => a.id === id);
                          if (!item) return id;
                          const qty = addonQuantities[id] ?? 1;
                          return qty > 1 ? `${item.name} ×${qty}` : item.name;
                        })
                        .join(', ')
                    : 'None selected'}
                </strong>
              </p>
            </div>

            <div className="space-y-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <label htmlFor="checkout-coupon" className="block text-xs font-bold uppercase text-slate-500">
                Apply or Change Promotional Coupon
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="checkout-coupon"
                  type="text"
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value.toUpperCase());
                    if (couponError) setCouponError('');
                  }}
                  placeholder="Enter coupon code"
                  className="flex-1 h-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs uppercase"
                />
                <Button
                  type="button"
                  size="sm"
                  loading={applyingCoupon}
                  onClick={() => void handleApplyCoupon()}
                >
                  Apply Coupon
                </Button>
                {appliedCoupon && (
                  <Button type="button" size="sm" variant="outline" onClick={handleRemoveCoupon}>
                    Remove Coupon
                  </Button>
                )}
              </div>
              {couponError && (
                <p className="text-xs text-[#DC2626] font-medium" role="alert">
                  {couponError}
                </p>
              )}
              {appliedCoupon && (
                <p className="text-xs text-[#16A34A] font-semibold">
                  Active discount: <strong>{appliedCoupon.code}</strong> (-{formatINR(quote.discountAmount)})
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-slate-500">
                {ENV.USE_MOCK_API ? 'Simulated Payment Method (Demo Booking)' : 'Payment Method'}
              </p>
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
                      paymentMethod === m.id
                        ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/30 text-[#2563EB]'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <CreditCard className="h-4 w-4" /> {m.label}
                  </button>
                ))}
              </div>
            </div>

            {ENV.USE_MOCK_API && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Demo Booking Notice: Pricing, availability lock, and payment are simulated locally. Production bookings enforce Spring Security ownership, server-side pricing, and PostgreSQL concurrency checks.
                </span>
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => {
                  setAcceptTerms(e.target.checked);
                  setStepError('');
                }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB]"
              />
              <span>
                I accept the{' '}
                <Link to="/terms" className="text-[#2563EB] font-semibold hover:underline">
                  Rental Terms & Conditions
                </Link>{' '}
                and{' '}
                <Link to="/cancellation-policy" className="text-[#2563EB] font-semibold hover:underline">
                  Cancellation Policy
                </Link>
                .
              </span>
            </label>

            <div className="flex justify-between pt-2">
              <Button type="button" variant="outline" onClick={handlePrevStep} disabled={submitting}>
                Previous
              </Button>
              <Button type="button" loading={submitting} onClick={() => void handleSubmitBooking()}>
                Confirm & Submit Booking
              </Button>
            </div>
          </Card>

          <BookingPriceSummary
            title="Itemized Rental Charges"
            quote={quote}
            durationType={durationType}
            insurancePlan={insurancePlan}
            selectedAddonIds={selectedAddons}
            addonQuantities={addonQuantities}
            additionalDriver={additionalDriver}
            couponCode={[appliedCoupon?.code, appliedReward?.voucherCode].filter(Boolean).join(' + ') || undefined}
            className="lg:col-span-5 h-fit"
          />
        </div>
      )}

      {/* Step 5 – Booking Confirmation */}
      {step === 4 && createdBooking && (
        <BookingConfirmationCard
          booking={createdBooking}
          vehicle={vehicle}
          customerEmail={customerProfile?.email || currentUser?.email}
          durationLabel={durationLabel}
          onViewBookings={() => navigate('/customer/bookings')}
          onBackToDashboard={() => navigate('/customer')}
        />
      )}
    </div>
  );
};
