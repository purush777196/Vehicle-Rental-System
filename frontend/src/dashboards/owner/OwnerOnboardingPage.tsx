import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  MapPin,
  Save,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { DEFAULT_ONBOARDING_DOCUMENTS, ownerService } from '../../services/ownerService';
import type {
  OwnerOnboardingDocument,
  OwnerOnboardingDraft,
  OwnerOnboardingStatus,
} from '../../types/domain';
import { formatDate } from '../../utils/formatters';

const MOBILE_REGEX = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;
const PIN_CODE_REGEX = /^[1-9]\d{5}$/;

const onboardingSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number (e.g. +91 9876543210)'),
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters'),
  businessRegistrationNumber: z
    .string()
    .trim()
    .min(4, 'Registration number must be at least 4 characters'),
  gstNumber: z.string().trim().min(5, 'GSTIN must be at least 5 characters'),
  businessAddress: z.string().trim().min(5, 'Business address must be at least 5 characters'),
  city: z.string().trim().min(2, 'City must be at least 2 characters'),
  state: z.string().trim().min(2, 'State must be at least 2 characters'),
  pinCode: z.string().trim().regex(PIN_CODE_REGEX, 'Enter a valid 6-digit PIN code'),
  declarationAccepted: z.boolean(),
});

type OnboardingFormValues = z.infer<typeof onboardingSchema>;

const STEPS = [
  { id: 0, title: 'Personal Info', icon: User },
  { id: 1, title: 'Business Info', icon: Building2 },
  { id: 2, title: 'Address & Contact', icon: MapPin },
  { id: 3, title: 'Documents', icon: FileText },
  { id: 4, title: 'Review & Submit', icon: ClipboardCheck },
] as const;

const STEP_FIELDS: Record<number, (keyof OnboardingFormValues)[]> = {
  0: ['name', 'email', 'phone'],
  1: ['businessName', 'businessRegistrationNumber', 'gstNumber'],
  2: ['businessAddress', 'city', 'state', 'pinCode'],
  3: [],
  4: ['declarationAccepted'],
};

const STATUS_BADGE_MAP: Record<OwnerOnboardingStatus, string> = {
  NOT_STARTED: 'PENDING',
  IN_PROGRESS: 'PENDING',
  SUBMITTED: 'PENDING',
  APPROVED: 'VERIFIED',
  REJECTED: 'REJECTED',
};

export const OwnerOnboardingPage: React.FC = () => {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [status, setStatus] = useState<OwnerOnboardingStatus>('NOT_STARTED');
  const [submittedAt, setSubmittedAt] = useState<string | undefined>();
  const [currentStep, setCurrentStep] = useState(0);
  const [documents, setDocuments] = useState<OwnerOnboardingDocument[]>(
    DEFAULT_ONBOARDING_DOCUMENTS.map((d) => ({ ...d }))
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  const {
    register,
    getValues,
    watch,
    reset,
    trigger,
    setError: setFormError,
    clearErrors,
    formState: { errors },
  } = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      businessName: '',
      businessRegistrationNumber: '',
      gstNumber: '',
      businessAddress: '',
      city: '',
      state: '',
      pinCode: '',
      declarationAccepted: false,
    },
  });

  const loadOnboarding = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await ownerService.getOwnerOnboarding();
      if (!result) {
        setOwnerId(null);
        return;
      }
      setOwnerId(result.owner.id);
      setStatus(result.draft.status);
      setSubmittedAt(result.draft.submittedAt);
      setCurrentStep(result.draft.currentStep ?? 0);
      setDocuments(
        result.draft.documents?.length
          ? result.draft.documents
          : DEFAULT_ONBOARDING_DOCUMENTS.map((d) => ({ ...d }))
      );
      reset({
        name: result.draft.name,
        email: result.draft.email,
        phone: result.draft.phone,
        businessName: result.draft.businessName,
        businessRegistrationNumber: result.draft.businessRegistrationNumber,
        gstNumber: result.draft.gstNumber,
        businessAddress: result.draft.businessAddress,
        city: result.draft.city,
        state: result.draft.state,
        pinCode: result.draft.pinCode,
        declarationAccepted: result.draft.declarationAccepted,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load onboarding data';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    void loadOnboarding();
  }, [loadOnboarding]);

  const buildDraft = (stepOverride = currentStep): OwnerOnboardingDraft => {
    const values = getValues();
    return {
      currentStep: stepOverride,
      status,
      submittedAt,
      ...values,
      documents,
    };
  };

  const toggleDocument = (docId: string) => {
    setDocError(null);
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, checked: !d.checked } : d))
    );
  };

  const updateDocumentFileName = (docId: string, fileName: string) => {
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId ? { ...d, fileName, checked: fileName.trim().length > 0 ? true : d.checked } : d
      )
    );
  };

  const handleSaveDraft = async () => {
    if (!ownerId) return;
    setSaving(true);
    try {
      const saved = await ownerService.saveOwnerOnboardingDraft(ownerId, buildDraft());
      setStatus(saved.status);
      toast.success('Onboarding progress saved');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save progress';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = async () => {
    const fields = STEP_FIELDS[currentStep];
    if (fields.length > 0) {
      const valid = await trigger(fields);
      if (!valid) return;
    }
    if (currentStep === 3) {
      const missingRequired = documents.some((d) => d.required && !d.checked);
      if (missingRequired) {
        setDocError('Please confirm all required documents before continuing.');
        return;
      }
      setDocError(null);
    }
    const nextStep = Math.min(currentStep + 1, STEPS.length - 1);
    setCurrentStep(nextStep);
    if (ownerId) {
      void ownerService
        .saveOwnerOnboardingDraft(ownerId, buildDraft(nextStep))
        .then((saved) => {
          setStatus(saved.status);
        })
        .catch(() => {
          // Non-blocking draft persistence failure
        });
    }
  };

  const handleBack = () => {
    setDocError(null);
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  };

  const handleSubmitFinal = async () => {
    if (!ownerId) return;
    const valid = await trigger();
    if (!valid) {
      toast.error('Please complete all required fields before submitting.');
      return;
    }
    const missingRequired = documents.some((d) => d.required && !d.checked);
    if (missingRequired) {
      setDocError('Please confirm all required documents before submitting.');
      setCurrentStep(3);
      return;
    }
    if (!getValues('declarationAccepted')) {
      setFormError('declarationAccepted', {
        type: 'manual',
        message: 'You must accept the declaration to submit onboarding.',
      });
      return;
    }
    clearErrors('declarationAccepted');
    setSubmitting(true);
    try {
      const result = await ownerService.submitOwnerOnboarding(ownerId, buildDraft(4));
      setStatus(result.status);
      setSubmittedAt(result.submittedAt);
      toast.success('Owner onboarding submitted for verification');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit onboarding';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const checkedCount = documents.filter((d) => d.checked).length;
  const requiredCount = documents.filter((d) => d.required).length;
  const checkedRequiredCount = documents.filter((d) => d.required && d.checked).length;
  const liveValues = watch();

  const profileCompleted =
    (liveValues.name?.trim().length ?? 0) >= 2 &&
    Boolean(liveValues.email?.includes('@')) &&
    MOBILE_REGEX.test(liveValues.phone?.trim() || '');
  const businessCompleted =
    (liveValues.businessName?.trim().length ?? 0) >= 2 &&
    (liveValues.businessRegistrationNumber?.trim().length ?? 0) >= 4 &&
    (liveValues.gstNumber?.trim().length ?? 0) >= 5 &&
    (liveValues.businessAddress?.trim().length ?? 0) >= 5 &&
    (liveValues.city?.trim().length ?? 0) >= 2 &&
    (liveValues.state?.trim().length ?? 0) >= 2 &&
    PIN_CODE_REGEX.test(liveValues.pinCode?.trim() || '');
  const documentsCompleted = requiredCount > 0 && checkedRequiredCount >= requiredCount;

  const checklistItems = [
    {
      id: 'profile',
      label: 'Profile Completion',
      done: profileCompleted,
      targetStep: 0,
      hint: profileCompleted ? 'Personal contact details complete' : 'Complete name, email & mobile',
    },
    {
      id: 'business',
      label: 'Business Details',
      done: businessCompleted,
      targetStep: 1,
      hint: businessCompleted ? 'Business registration & address complete' : 'Complete business & address info',
    },
    {
      id: 'documents',
      label: 'Required Documents',
      done: documentsCompleted,
      targetStep: 3,
      hint: `${checkedRequiredCount}/${requiredCount} required documents confirmed`,
    },
  ];
  const pendingChecklistItems = checklistItems.filter((item) => !item.done);
  const completedChecklistCount = checklistItems.length - pendingChecklistItems.length;
  const checklistCompletionPercent = Math.round(
    (completedChecklistCount / checklistItems.length) * 100
  );

  const progressPercent =
    status === 'SUBMITTED' || status === 'APPROVED'
      ? 100
      : Math.round((currentStep / (STEPS.length - 1)) * 100);
  const valuesSnapshot = liveValues;

  if (loading) {
    return (
      <div className="space-y-6" data-testid="owner-onboarding-loading">
        <PageHeader title="Owner Onboarding" subtitle="Complete your partner verification steps." />
        <Card className="space-y-4">
          <Skeleton className="h-6 w-64" />
          <Skeleton className="h-3 w-full rounded-full" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      </div>
    );
  }

  if (error || !ownerId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Owner Onboarding" subtitle="Complete your partner verification steps." />
        <Card className="p-8 text-center space-y-4">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {error ? 'Unable to load onboarding' : 'No owner account found'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {error || 'Please sign in as a vehicle owner to access onboarding.'}
          </p>
          <Button onClick={() => void loadOnboarding()}>Retry</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Onboarding"
        subtitle="Complete your details and document checklist to activate your partner account."
        actions={
          <div className="flex items-center gap-3">
            <StatusBadge status={STATUS_BADGE_MAP[status]} />
            {status !== 'SUBMITTED' && (
              <Button variant="outline" size="sm" onClick={() => void handleSaveDraft()} disabled={saving}>
                <Save className="h-4 w-4 mr-1" />
                {saving ? 'Saving...' : 'Save Progress'}
              </Button>
            )}
          </div>
        }
      />

      {status === 'SUBMITTED' && (
        <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <h2 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  Onboarding Submitted for Review
                </h2>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                  Your application is currently pending verification
                  {submittedAt ? ` (submitted on ${formatDate(submittedAt)})` : ''}.
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              Status: {status}
            </span>
          </div>
        </Card>
      )}

      {/* Step Progress */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>
            Step {currentStep + 1} of {STEPS.length}: {STEPS[currentStep].title}
          </span>
          <span>{progressPercent}% complete</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-[#2563EB] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Onboarding Checklist Summary */}
        <div
          className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/60 dark:bg-slate-900/40"
          data-testid="onboarding-checklist-summary"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Onboarding Checklist — {checklistCompletionPercent}% Complete
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pendingChecklistItems.length === 0
                  ? 'All checklist items completed. Ready for admin verification.'
                  : `Pending steps (${pendingChecklistItems.length}): ${pendingChecklistItems
                      .map((p) => p.label)
                      .join(', ')}`}
              </p>
            </div>
            {status !== 'SUBMITTED' && (
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={() => {
                  if (pendingChecklistItems.length > 0) {
                    setCurrentStep(pendingChecklistItems[0].targetStep);
                    toast.info(`Please complete ${pendingChecklistItems[0].label} first.`);
                  } else if (currentStep < STEPS.length - 1) {
                    setCurrentStep(STEPS.length - 1);
                  } else {
                    void handleSubmitFinal();
                  }
                }}
              >
                Submit for Verification
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {checklistItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentStep(item.targetStep)}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  item.done
                    ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20'
                    : 'border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      item.done
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {item.done ? 'Completed' : 'Pending'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{item.hint}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            const isActive = step.id === currentStep;
            const isCompleted = step.id < currentStep || status === 'SUBMITTED' || status === 'APPROVED';
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => {
                  if (step.id <= currentStep || isCompleted) setCurrentStep(step.id);
                }}
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-left text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB]'
                    : isCompleted
                    ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{step.title}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Step Content */}
      <Card className="space-y-6">
        {currentStep === 0 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Personal Information
            </h2>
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
            </div>
          </div>
        )}

        {currentStep === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Business Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Business Name"
                placeholder="Registered legal name"
                error={errors.businessName?.message}
                {...register('businessName')}
              />
              <Input
                label="Business Registration Number"
                placeholder="UDYAM / COI number"
                error={errors.businessRegistrationNumber?.message}
                {...register('businessRegistrationNumber')}
              />
              <Input
                label="GSTIN"
                placeholder="29AABCU1000R1Z1"
                error={errors.gstNumber?.message}
                {...register('gstNumber')}
              />
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Business Address & Contact
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        )}

        {currentStep === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Required Document Checklist
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {checkedCount} / {requiredCount} ready
              </span>
            </div>
            {docError && (
              <p className="text-xs text-red-600 dark:text-red-400 font-medium">{docError}</p>
            )}
            <div className="space-y-3">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={doc.checked}
                      onChange={() => toggleDocument(doc.id)}
                      className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {doc.label}
                      {doc.required && <span className="text-red-500 ml-1">*</span>}
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="Document ref / filename (optional)"
                    value={doc.fileName || ''}
                    onChange={(e) => updateDocumentFileName(doc.id, e.target.value)}
                    className="sm:w-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {currentStep === 4 && (
          <div className="space-y-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Review & Submit
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                <p className="text-xs text-slate-500">Personal Info</p>
                <p className="font-semibold">{valuesSnapshot.name}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{valuesSnapshot.email}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{valuesSnapshot.phone}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                <p className="text-xs text-slate-500">Business Info</p>
                <p className="font-semibold">{valuesSnapshot.businessName}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Reg: {valuesSnapshot.businessRegistrationNumber}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  GSTIN: {valuesSnapshot.gstNumber}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 sm:col-span-2 space-y-1">
                <p className="text-xs text-slate-500">Business Address</p>
                <p className="font-semibold">{valuesSnapshot.businessAddress}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {valuesSnapshot.city}, {valuesSnapshot.state} - {valuesSnapshot.pinCode}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 sm:col-span-2 space-y-1">
                <p className="text-xs text-slate-500">Documents Confirmed</p>
                <p className="font-semibold">
                  {checkedCount} of {documents.length} documents checked
                </p>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                {...register('declarationAccepted')}
              />
              <span className="text-slate-700 dark:text-slate-300">
                I confirm that all information and business documents provided are accurate and
                authorized for DriveSphere verification.
              </span>
            </label>
            {errors.declarationAccepted && (
              <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                {errors.declarationAccepted.message}
              </p>
            )}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={handleBack} disabled={currentStep === 0}>
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
          {currentStep < STEPS.length - 1 ? (
            <Button type="button" onClick={() => void handleNext()}>
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => void handleSubmitFinal()}
              disabled={submitting || status === 'SUBMITTED'}
            >
              <CheckCircle2 className="h-4 w-4 mr-1" />
              {status === 'SUBMITTED'
                ? 'Already Submitted'
                : submitting
                ? 'Submitting...'
                : 'Submit Onboarding'}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};
