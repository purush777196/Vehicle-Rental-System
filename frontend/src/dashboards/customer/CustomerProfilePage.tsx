import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Lock,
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
import { Switch } from '../../components/ui/Switch';
import { Skeleton } from '../../components/ui/Skeleton';
import { getEffectiveVerificationStatus, userService } from '../../services/userService';
import {
  DEFAULT_CUSTOMER_NOTIFICATION_PREFERENCES,
  notificationService,
} from '../../services/notificationService';
import { DrivingLicenceSection, DrivingLicenceStatusCard } from './DrivingLicenceSection';
import { CustomerSavedAddressesSection } from './CustomerSavedAddressesSection';
import { useAppStore } from '../../store/appStore';
import type {
  CustomerNotificationPreferences,
  CustomerProfile,
  CustomerProfileUpdatePayload,
} from '../../types/domain';
import { formatDate } from '../../utils/formatters';

const MOBILE_REGEX = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;
const PIN_CODE_REGEX = /^[1-9]\d{5}$/;

function isValidAdultDob(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;

  const today = new Date();
  if (parsed > today) return false;

  let age = today.getFullYear() - parsed.getFullYear();
  const monthDiff = today.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 18 && age <= 120;
}

const customerProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must not exceed 100 characters'),
  phone: z
    .string()
    .trim()
    .regex(MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number (e.g. +91 9876543210)'),
  dateOfBirth: z
    .string()
    .trim()
    .min(1, 'Date of birth is required')
    .refine(isValidAdultDob, 'Enter a valid date of birth (must be at least 18 years old)'),
  address: z
    .string()
    .trim()
    .min(5, 'Address must be at least 5 characters')
    .max(250, 'Address must not exceed 250 characters'),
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
  emergencyContactName: z
    .string()
    .trim()
    .min(2, 'Emergency contact name must be at least 2 characters')
    .max(100, 'Emergency contact name must not exceed 100 characters'),
  emergencyContactPhone: z
    .string()
    .trim()
    .regex(MOBILE_REGEX, 'Enter a valid 10-digit emergency contact mobile number'),
});

type ProfileFormValues = z.infer<typeof customerProfileSchema>;

function toFormValues(profile: CustomerProfile): ProfileFormValues {
  return {
    name: profile.name || '',
    phone: profile.phone || '',
    dateOfBirth: profile.dateOfBirth || '',
    address: profile.address || '',
    city: profile.city || '',
    state: profile.state || '',
    pinCode: profile.pinCode || '',
    emergencyContactName: profile.emergencyContactName || '',
    emergencyContactPhone: profile.emergencyContactPhone || '',
  };
}

interface ReadOnlyFieldProps {
  label: string;
  value: string;
  icon?: React.ReactNode;
  badge?: string;
}

const ReadOnlyField: React.FC<ReadOnlyFieldProps> = ({ label, value, icon, badge }) => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3.5 py-2.5 space-y-1">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      {badge && (
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          {badge}
        </span>
      )}
    </div>
    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 break-words">
      {value || 'Not provided'}
    </p>
  </div>
);

export const CustomerProfilePage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [notifPrefs, setNotifPrefs] = useState<CustomerNotificationPreferences>(
    DEFAULT_CUSTOMER_NOTIFICATION_PREFERENCES
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(customerProfileSchema),
    defaultValues: {
      name: '',
      phone: '',
      dateOfBirth: '',
      address: '',
      city: '',
      state: '',
      pinCode: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
    },
  });

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await userService.getMyProfile(currentUser?.id);
      setProfile(data);
      reset(toFormValues(data));
      const loadedPrefs = await notificationService.getCustomerPreferences(data.id);
      setNotifPrefs(loadedPrefs);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load customer profile.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id, reset]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleStartEdit = () => {
    if (!profile) return;
    reset(toFormValues(profile));
    setSaveError('');
    setSuccessMessage('');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (profile) {
      reset(toFormValues(profile));
    }
    setSaveError('');
    setIsEditing(false);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    if (!profile) return;
    setSaving(true);
    setSaveError('');
    setSuccessMessage('');

    const payload: CustomerProfileUpdatePayload = {
      name: values.name.trim(),
      phone: values.phone.trim(),
      dateOfBirth: values.dateOfBirth.trim(),
      address: values.address.trim(),
      city: values.city.trim(),
      state: values.state.trim(),
      pinCode: values.pinCode.trim(),
      emergencyContactName: values.emergencyContactName.trim(),
      emergencyContactPhone: values.emergencyContactPhone.trim(),
    };

    try {
      const updated = await userService.updateMyProfile(payload, profile.id);
      setProfile(updated);
      reset(toFormValues(updated));
      setIsEditing(false);
      setSuccessMessage('Your profile changes have been saved.');
      toast.success('Customer profile updated successfully');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save profile changes. Please try again.';
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Customer Profile, KYC & Preferences"
          subtitle="Manage personal information, address details, emergency contact, and notifications."
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 space-y-4">
            <Skeleton className="h-7 w-56" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
            <Skeleton className="h-14" />
          </Card>
          <Card className="lg:col-span-5 space-y-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-24" />
          </Card>
        </div>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Customer Profile, KYC & Preferences"
          subtitle="Manage personal information, address details, emergency contact, and notifications."
        />
        <Card className="space-y-4">
          <div className="flex items-start gap-3 text-sm text-[#DC2626]" role="alert">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Could not load customer profile</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">{loadError || 'Profile data unavailable.'}</p>
            </div>
          </div>
          <Button onClick={() => void loadProfile()} size="sm">
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Profile, KYC & Preferences"
        subtitle="Manage your personal information, address details, emergency contact, and notifications."
        actions={
          !isEditing ? (
            <Button
              type="button"
              size="sm"
              leftIcon={<Pencil className="h-4 w-4" />}
              onClick={handleStartEdit}
            >
              Edit Profile
            </Button>
          ) : undefined
        }
      />

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span className="font-medium">{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            aria-label="Dismiss success notification"
            className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full bg-[#2563EB] text-white font-bold text-sm flex items-center justify-center shrink-0">
                {profile.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Personal & Address Details</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Member since {formatDate(profile.joinedDate)} • {profile.loyaltyTier} Tier
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={getEffectiveVerificationStatus(profile)} />
              {!isEditing && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={handleStartEdit}
                  className="sm:hidden"
                >
                  Edit Profile
                </Button>
              )}
            </div>
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-[#DC2626] font-medium"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {isEditing ? (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  placeholder="Enter your full name"
                  {...register('name')}
                  error={errors.name?.message}
                />
                <Input
                  label="Email Address"
                  type="email"
                  value={profile.email}
                  readOnly
                  disabled
                  hint="Email address is read-only and verified for your account."
                  rightAddon={<Lock className="h-3.5 w-3.5 text-slate-400" />}
                  className="bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Mobile Number"
                  type="tel"
                  placeholder="+91 9876543210"
                  {...register('phone')}
                  error={errors.phone?.message}
                />
                <Input
                  label="Date of Birth"
                  type="date"
                  {...register('dateOfBirth')}
                  error={errors.dateOfBirth?.message}
                />
              </div>

              <Input
                label="Address"
                placeholder="House / Flat no., Street, Locality"
                {...register('address')}
                error={errors.address?.message}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="City"
                  placeholder="Bengaluru"
                  {...register('city')}
                  error={errors.city?.message}
                />
                <Input
                  label="State"
                  placeholder="Karnataka"
                  {...register('state')}
                  error={errors.state?.message}
                />
                <Input
                  label="PIN Code"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="560038"
                  {...register('pinCode')}
                  error={errors.pinCode?.message}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <Input
                  label="Emergency Contact Name"
                  placeholder="Parent / Spouse / Guardian"
                  {...register('emergencyContactName')}
                  error={errors.emergencyContactName?.message}
                />
                <Input
                  label="Emergency Contact Phone"
                  type="tel"
                  placeholder="+91 9988776655"
                  {...register('emergencyContactPhone')}
                  error={errors.emergencyContactPhone?.message}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button type="submit" loading={saving}>
                  Save Changes
                </Button>
                <Button type="button" variant="outline" onClick={handleCancelEdit} disabled={saving}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <ReadOnlyField label="Full Name" value={profile.name} icon={<User className="h-3.5 w-3.5" />} />
                <ReadOnlyField
                  label="Email Address"
                  value={profile.email}
                  icon={<Mail className="h-3.5 w-3.5" />}
                  badge="Read-only"
                />
                <ReadOnlyField label="Mobile Number" value={profile.phone} icon={<Phone className="h-3.5 w-3.5" />} />
                <ReadOnlyField
                  label="Date of Birth"
                  value={profile.dateOfBirth ? formatDate(profile.dateOfBirth) : 'Not provided'}
                  icon={<Calendar className="h-3.5 w-3.5" />}
                />
              </div>

              <ReadOnlyField label="Address" value={profile.address} icon={<MapPin className="h-3.5 w-3.5" />} />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <ReadOnlyField label="City" value={profile.city} />
                <ReadOnlyField label="State" value={profile.state} />
                <ReadOnlyField label="PIN Code" value={profile.pinCode} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <ReadOnlyField
                  label="Emergency Contact"
                  value={profile.emergencyContactName}
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                />
                <ReadOnlyField
                  label="Emergency Contact Phone"
                  value={profile.emergencyContactPhone}
                  icon={<Phone className="h-3.5 w-3.5" />}
                />
              </div>
            </div>
          )}

        </Card>

        <Card className="lg:col-span-5 space-y-5">
          <DrivingLicenceStatusCard
            profile={profile}
            onRequestResubmit={() => {
              document.getElementById('driving-licence')?.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold">Saved Payment Placeholders</h2>
            <p className="text-xs text-slate-500">Masked demo identifiers only — no real card numbers stored.</p>
            {profile.savedPaymentMasks.map((mask) => (
              <div key={mask} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono">
                {mask}
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Notification Preferences</h2>
              <Link
                to="/customer/notification-preferences"
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                Manage all →
              </Link>
            </div>
            <Switch
              checked={notifPrefs.emailEnabled}
              onChange={(checked) => {
                const next = { ...notifPrefs, emailEnabled: checked };
                setNotifPrefs(next);
                void notificationService.saveCustomerPreferences(next, profile.id);
                toast.success('Email notification preference saved');
              }}
              label="Email Notifications"
            />
            <Switch
              checked={notifPrefs.smsEnabled}
              onChange={(checked) => {
                const next = { ...notifPrefs, smsEnabled: checked };
                setNotifPrefs(next);
                void notificationService.saveCustomerPreferences(next, profile.id);
                toast.success('SMS notification preference saved');
              }}
              label="SMS Notifications"
            />
            <Switch
              checked={notifPrefs.inAppEnabled}
              onChange={(checked) => {
                const next = { ...notifPrefs, inAppEnabled: checked };
                setNotifPrefs(next);
                void notificationService.saveCustomerPreferences(next, profile.id);
                toast.success('In-App notification preference saved');
              }}
              label="In-App Notifications"
            />
          </div>
        </Card>
      </div>

      <CustomerSavedAddressesSection />

      <DrivingLicenceSection
        profile={profile}
        onUpdated={(updated) => {
          setProfile(updated);
        }}
      />
    </div>
  );
};
