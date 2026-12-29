import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Building2,
  Camera,
  CheckCircle2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { ownerService } from '../../services/ownerService';
import { reviewService } from '../../services/reviewService';
import { useMockRepository } from '../../mocks/mockRepository';
import type { OwnerProfileUpdatePayload, VehicleOwner } from '../../types/domain';
import { formatDate } from '../../utils/formatters';

const MOBILE_REGEX = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;
const PIN_CODE_REGEX = /^[1-9]\d{5}$/;

const ownerProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must not exceed 100 characters'),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number (e.g. +91 9876543210)'),
  profileImage: z
    .string()
    .trim()
    .optional()
    .or(z.literal('')),
  businessName: z
    .string()
    .trim()
    .min(2, 'Business name must be at least 2 characters')
    .max(120, 'Business name must not exceed 120 characters'),
  businessRegistrationNumber: z
    .string()
    .trim()
    .min(4, 'Business registration number must be at least 4 characters')
    .max(50, 'Business registration number must not exceed 50 characters'),
  businessAddress: z
    .string()
    .trim()
    .min(5, 'Business address must be at least 5 characters')
    .max(250, 'Business address must not exceed 250 characters'),
  city: z
    .string()
    .trim()
    .min(2, 'City must be at least 2 characters')
    .max(80, 'City must not exceed 80 characters'),
  state: z
    .string()
    .trim()
    .min(2, 'State must be at least 2 characters')
    .max(80, 'State must not exceed 80 characters'),
  pinCode: z
    .string()
    .trim()
    .regex(PIN_CODE_REGEX, 'Enter a valid 6-digit PIN code'),
});

type OwnerProfileFormValues = z.infer<typeof ownerProfileSchema>;

function toFormValues(owner: VehicleOwner): OwnerProfileFormValues {
  return {
    name: owner.name || '',
    email: owner.email || '',
    phone: owner.phone || '',
    profileImage: owner.profileImage || '',
    businessName: owner.businessName || '',
    businessRegistrationNumber: owner.businessRegistrationNumber || owner.gstNumber || '',
    businessAddress: owner.businessAddress || '',
    city: owner.city || '',
    state: owner.state || '',
    pinCode: owner.pinCode || '',
  };
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'OW';
}

export const OwnerProfilePage: React.FC = () => {
  const { vehicles, reviews } = useMockRepository();
  const [owner, setOwner] = useState<VehicleOwner | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OwnerProfileFormValues>({
    resolver: zodResolver(ownerProfileSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      profileImage: '',
      businessName: '',
      businessRegistrationNumber: '',
      businessAddress: '',
      city: '',
      state: '',
      pinCode: '',
    },
  });

  const watchedProfileImage = watch('profileImage');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ownerService.getOwnerProfile();
      setOwner(data);
      if (data) {
        reset(toFormValues(data));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load owner profile';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleStartEdit = () => {
    if (owner) {
      reset(toFormValues(owner));
    }
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (owner) {
      reset(toFormValues(owner));
    }
    setIsEditing(false);
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Profile image must be smaller than 2 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setValue('profileImage', reader.result, { shouldDirty: true, shouldValidate: true });
      }
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = async (values: OwnerProfileFormValues) => {
    if (!owner) return;
    try {
      const payload: OwnerProfileUpdatePayload = {
        name: values.name,
        email: values.email,
        phone: values.phone,
        profileImage: values.profileImage || '',
        businessName: values.businessName,
        businessRegistrationNumber: values.businessRegistrationNumber,
        businessAddress: values.businessAddress,
        city: values.city,
        state: values.state,
        pinCode: values.pinCode,
      };
      const updated = await ownerService.updateOwnerProfile(owner.id, payload);
      setOwner(updated);
      reset(toFormValues(updated));
      setIsEditing(false);
      toast.success('Owner profile updated successfully');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update owner profile';
      toast.error(message);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6" data-testid="owner-profile-loading">
        <PageHeader title="Owner Profile" subtitle="Manage your personal and business details." />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-4 space-y-4">
            <Skeleton className="h-24 w-24 rounded-full mx-auto" />
            <Skeleton className="h-5 w-40 mx-auto" />
            <Skeleton className="h-4 w-32 mx-auto" />
          </Card>
          <Card className="lg:col-span-8 space-y-4">
            <Skeleton className="h-6 w-48" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (error || !owner) {
    return (
      <div className="space-y-6">
        <PageHeader title="Owner Profile" subtitle="Manage your personal and business details." />
        <Card className="p-8 text-center space-y-4">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {error ? 'Unable to load owner profile' : 'No owner profile found'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {error || 'We could not find an owner profile associated with this account.'}
            </p>
          </div>
          <Button onClick={() => void loadProfile()}>Retry</Button>
        </Card>
      </div>
    );
  }

  const avatarSrc = isEditing ? watchedProfileImage : owner.profileImage;
  const ownerVehicleIds = new Set(vehicles.filter((v) => v.ownerId === owner.id).map((v) => v.id));
  const ownerReviews = reviews.filter((r) => ownerVehicleIds.has(r.vehicleId));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Profile"
        subtitle="Manage your personal contact information, business registration, and address."
        actions={
          !isEditing ? (
            <Button onClick={handleStartEdit} className="gap-2">
              <Pencil className="h-4 w-4" />
              Edit Profile
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Summary Card */}
        <Card className="lg:col-span-4 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="relative">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={owner.name}
                  className="h-24 w-24 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="h-24 w-24 rounded-full bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center text-2xl font-bold border-2 border-[#2563EB]/20">
                  {getInitials(owner.name)}
                </div>
              )}
              {isEditing && (
                <label
                  htmlFor="owner-profile-image-upload"
                  className="absolute bottom-0 right-0 p-1.5 rounded-full bg-[#2563EB] text-white cursor-pointer shadow hover:bg-[#1D4ED8] transition-colors"
                  title="Upload profile image"
                >
                  <Camera className="h-4 w-4" />
                  <input
                    id="owner-profile-image-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageFileChange}
                  />
                </label>
              )}
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{owner.name}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{owner.businessName}</p>
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge status={owner.verificationStatus} />
              <StatusBadge status={owner.status} />
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Partner Since</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {formatDate(owner.joinedDate)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">GSTIN</span>
              <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                {owner.gstNumber}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Settlement Bank</span>
              <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                {owner.bankAccountMasked}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Commission Rate</span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {owner.commissionRatePercent}%
              </span>
            </div>
          </div>
        </Card>

        {/* Right Details / Edit Form */}
        <Card className="lg:col-span-8">
          {!isEditing ? (
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
                  <User className="h-4 w-4 text-[#2563EB]" />
                  Personal & Contact Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Full Name</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{owner.name}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Mail className="h-3 w-3" /> Email Address
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{owner.email}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Phone className="h-3 w-3" /> Phone Number
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{owner.phone}</p>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
                  <Building2 className="h-4 w-4 text-[#2563EB]" />
                  Business & Address Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Business Name</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {owner.businessName}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3" /> Business Registration Number
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {owner.businessRegistrationNumber || owner.gstNumber || 'Not provided'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 sm:col-span-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Business Address
                    </p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {owner.businessAddress || 'Not provided'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500 dark:text-slate-400">City</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{owner.city}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <p className="text-xs text-slate-500 dark:text-slate-400">State & PIN Code</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {[owner.state, owner.pinCode].filter(Boolean).join(' - ') || 'Not provided'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
                  Edit Personal & Contact Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    placeholder="Enter your full name"
                    error={errors.name?.message}
                    {...register('name')}
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="owner@example.in"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                  <Input
                    label="Phone Number"
                    placeholder="+91 9876543210"
                    error={errors.phone?.message}
                    {...register('phone')}
                  />
                  <Input
                    label="Profile Image URL"
                    placeholder="https://example.com/avatar.jpg"
                    error={errors.profileImage?.message}
                    {...register('profileImage')}
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
                  Edit Business & Address Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Business Name"
                    placeholder="Enter registered business name"
                    error={errors.businessName?.message}
                    {...register('businessName')}
                  />
                  <Input
                    label="Business Registration Number"
                    placeholder="UDYAM / GST / CIN"
                    error={errors.businessRegistrationNumber?.message}
                    {...register('businessRegistrationNumber')}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Business Address"
                      placeholder="Street, building, landmark"
                      error={errors.businessAddress?.message}
                      {...register('businessAddress')}
                    />
                  </div>
                  <Input
                    label="City"
                    placeholder="Bengaluru"
                    error={errors.city?.message}
                    {...register('city')}
                  />
                  <Input
                    label="State"
                    placeholder="Karnataka"
                    error={errors.state?.message}
                    {...register('state')}
                  />
                  <Input
                    label="PIN Code"
                    placeholder="560001"
                    error={errors.pinCode?.message}
                    {...register('pinCode')}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <Button type="button" variant="outline" onClick={handleCancelEdit} disabled={isSubmitting}>
                  <X className="h-4 w-4 mr-1" />
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>

      <Card className="space-y-4" data-testid="owner-reviews-panel">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Customer Reviews ({ownerReviews.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified renter ratings and feedback synchronized across your fleet.
            </p>
          </div>
        </div>
        {ownerReviews.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No customer reviews have been posted for your vehicles yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ownerReviews.slice(0, 8).map((r) => (
              <div key={r.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                <div className="flex flex-wrap justify-between gap-2 font-bold">
                  <span>
                    {r.vehicleName} • {r.customerName}
                    {r.verifiedRental !== false ? ' (Verified)' : ''}
                  </span>
                  <span>{r.rating}★</span>
                </div>
                {r.title && <p className="font-semibold text-slate-900 dark:text-white">{r.title}</p>}
                <p className="text-slate-600 dark:text-slate-300">{r.comment}</p>
                <p className="text-[11px] text-slate-400">
                  Submitted: {r.createdAt}
                  {r.updatedAt ? ` • Updated: ${r.updatedAt}` : ''}
                </p>
                {r.ownerReply ? (
                  <p className="text-[#2563EB] font-medium">Owner Reply: {r.ownerReply}</p>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        await reviewService.replyToReview(r.id, 'Thank you for riding with our fleet!');
                        toast.success('Reply posted');
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : 'Unable to post reply');
                      }
                    }}
                  >
                    Post Thank-You Reply
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
