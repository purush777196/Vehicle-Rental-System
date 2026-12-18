import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  getEffectiveVerificationStatus,
  userService,
  validateLicenceFile,
} from '../../services/userService';
import type { CustomerProfile, LicenceCategory, VerificationStatus } from '../../types/domain';
import { formatDate } from '../../utils/formatters';

const LICENCE_NUMBER_REGEX = /^[A-Za-z0-9][A-Za-z0-9\s-]{7,20}$/;

const LICENCE_CATEGORY_OPTIONS: { value: LicenceCategory; label: string }[] = [
  { value: 'LMV', label: 'LMV — Light Motor Vehicle (Cars & SUVs)' },
  { value: 'MCWG', label: 'MCWG — Motorcycle With Gear' },
  { value: 'MCWOG', label: 'MCWOG — Scooter / Without Gear' },
  { value: 'LMV_MCWG', label: 'LMV + MCWG — Combined Car & Bike' },
  { value: 'TRANSPORT', label: 'TRANSPORT — Commercial / Van' },
];

const STATUS_DESCRIPTIONS: Record<VerificationStatus, string> = {
  NOT_SUBMITTED: 'Upload front and back scans of your driving licence to unlock vehicle pickups.',
  PENDING: 'Your driving licence is under review by DriveSphere Operations staff. Customers cannot self-approve verification.',
  VERIFIED: 'Your driving licence has been verified for vehicle rentals.',
  REJECTED: 'Your submission was rejected. Review the reason below and resubmit clear documents.',
  EXPIRED: 'Your driving licence has expired. Submit renewed licence documents to continue booking.',
};

interface SelectedDocState {
  file: File;
  previewUrl: string | null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

function createSafePreviewUrl(file: File): string | null {
  if (isPdfFile(file)) return null;
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return URL.createObjectURL(file);
  }
  return null;
}

function revokeSafePreviewUrl(url: string | null) {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

interface DocumentDropZoneProps {
  id: string;
  label: string;
  selected: SelectedDocState | null;
  existingLabel?: string;
  error?: string;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

const DocumentUploadField: React.FC<DocumentDropZoneProps> = ({
  id,
  label,
  selected,
  existingLabel,
  error,
  onSelect,
  onRemove,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelect(file);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
        {label}
      </label>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
        className="sr-only"
        onChange={handleFileChange}
      />

      {selected ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {isPdfFile(selected.file) ? (
                <FileText className="h-5 w-5 text-[#2563EB] shrink-0" />
              ) : (
                <FileCheck2 className="h-5 w-5 text-[#16A34A] shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {selected.file.name}
                </p>
                <p className="text-xs text-slate-500">
                  {formatFileSize(selected.file.size)} • {isPdfFile(selected.file) ? 'PDF Document' : 'Image Preview'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => inputRef.current?.click()}
              >
                Replace
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Remove ${label}`}
                onClick={onRemove}
              >
                <Trash2 className="h-3.5 w-3.5 text-[#DC2626]" />
              </Button>
            </div>
          </div>

          {selected.previewUrl && (
            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 max-h-36 flex items-center justify-center">
              <img
                src={selected.previewUrl}
                alt={`${label} preview`}
                className="max-h-36 w-auto object-contain"
              />
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`w-full text-left flex items-center justify-between gap-3 p-3.5 rounded-xl border border-dashed transition-colors ${
            error
              ? 'border-[#DC2626] bg-red-50/40 dark:bg-red-950/20'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 hover:border-[#2563EB]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <UploadCloud className="h-5 w-5 text-[#2563EB] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                {existingLabel ? `Current: ${existingLabel} (click to replace)` : 'Upload JPG, PNG, or PDF (max 5 MB)'}
              </p>
              <p className="text-xs text-slate-500">
                Transient preview only — identity documents are never persisted in localStorage.
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
            Browse
          </span>
        </button>
      )}

      {error && (
        <p className="text-xs text-[#DC2626] font-medium" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

export const DrivingLicenceStatusCard: React.FC<{
  profile: CustomerProfile;
  onRequestResubmit?: () => void;
}> = ({ profile, onRequestResubmit }) => {
  const effectiveStatus = getEffectiveVerificationStatus(profile);

  return (
    <div className="space-y-3" data-testid="licence-verification-status-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">Driving Licence Verification</h2>
        <StatusBadge status={effectiveStatus} />
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">{STATUS_DESCRIPTIONS[effectiveStatus]}</p>

      {effectiveStatus === 'REJECTED' && profile.licenceRejectionReason && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-[#DC2626] space-y-1"
        >
          <p className="font-bold flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0" /> Verification Rejected
          </p>
          <p>{profile.licenceRejectionReason}</p>
        </div>
      )}

      {effectiveStatus === 'EXPIRED' && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1"
        >
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" /> Driving Licence Expired
          </p>
          <p>
            Expired on {formatDate(profile.drivingLicenceExpiry)}. Upload a renewed licence to stay eligible for rentals.
          </p>
        </div>
      )}

      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Licence Number</span>
          <span className="font-mono font-semibold text-slate-900 dark:text-white">
            {profile.drivingLicenceNumber && profile.drivingLicenceNumber !== 'PENDING_KYC'
              ? profile.drivingLicenceNumber
              : 'Not submitted'}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Category</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {profile.drivingLicenceCategory || 'LMV'}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Issue Date</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {profile.drivingLicenceIssueDate ? formatDate(profile.drivingLicenceIssueDate) : '—'}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Valid Until</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {profile.drivingLicenceExpiry ? formatDate(profile.drivingLicenceExpiry) : '—'}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Front Document</span>
          <span className="font-mono truncate max-w-[160px] text-slate-700 dark:text-slate-300">
            {profile.licencePreviewLabel || 'Not uploaded'}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-slate-500">Back Document</span>
          <span className="font-mono truncate max-w-[160px] text-slate-700 dark:text-slate-300">
            {profile.licenceBackLabel || 'Not uploaded'}
          </span>
        </div>
      </div>

      {(effectiveStatus === 'REJECTED' || effectiveStatus === 'EXPIRED' || effectiveStatus === 'NOT_SUBMITTED') &&
        onRequestResubmit && (
          <Button type="button" size="sm" variant="outline" className="w-full" onClick={onRequestResubmit}>
            {effectiveStatus === 'REJECTED'
              ? 'Resubmit Driving Licence'
              : effectiveStatus === 'EXPIRED'
                ? 'Submit Renewed Licence'
                : 'Upload Driving Licence'}
          </Button>
        )}
    </div>
  );
};

interface DrivingLicenceSectionProps {
  profile: CustomerProfile;
  onUpdated: (updated: CustomerProfile) => void;
}

export const DrivingLicenceSection: React.FC<DrivingLicenceSectionProps> = ({ profile, onUpdated }) => {
  const effectiveStatus = getEffectiveVerificationStatus(profile);
  const needsAction =
    effectiveStatus === 'NOT_SUBMITTED' || effectiveStatus === 'REJECTED' || effectiveStatus === 'EXPIRED';

  const [isFormOpen, setIsFormOpen] = useState(needsAction);
  const [licenceNumber, setLicenceNumber] = useState(
    profile.drivingLicenceNumber && profile.drivingLicenceNumber !== 'PENDING_KYC'
      ? profile.drivingLicenceNumber
      : ''
  );
  const [issueDate, setIssueDate] = useState(profile.drivingLicenceIssueDate || '');
  const [expiryDate, setExpiryDate] = useState(profile.drivingLicenceExpiry || '');
  const [category, setCategory] = useState<LicenceCategory>(profile.drivingLicenceCategory || 'LMV');
  const [frontDoc, setFrontDoc] = useState<SelectedDocState | null>(null);
  const [backDoc, setBackDoc] = useState<SelectedDocState | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const frontUrlRef = useRef<string | null>(null);
  const backUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      revokeSafePreviewUrl(frontUrlRef.current);
      revokeSafePreviewUrl(backUrlRef.current);
    };
  }, []);

  useEffect(() => {
    setLicenceNumber(
      profile.drivingLicenceNumber && profile.drivingLicenceNumber !== 'PENDING_KYC'
        ? profile.drivingLicenceNumber
        : ''
    );
    setIssueDate(profile.drivingLicenceIssueDate || '');
    setExpiryDate(profile.drivingLicenceExpiry || '');
    setCategory(profile.drivingLicenceCategory || 'LMV');
  }, [profile]);

  const handleSelectFront = (file: File) => {
    const err = validateLicenceFile(file);
    if (err) {
      setFieldErrors((prev) => ({ ...prev, frontFile: err }));
      toast.error(err);
      return;
    }
    revokeSafePreviewUrl(frontUrlRef.current);
    const previewUrl = createSafePreviewUrl(file);
    frontUrlRef.current = previewUrl;
    setFrontDoc({ file, previewUrl });
    setFieldErrors((prev) => ({ ...prev, frontFile: '' }));
  };

  const handleSelectBack = (file: File) => {
    const err = validateLicenceFile(file);
    if (err) {
      setFieldErrors((prev) => ({ ...prev, backFile: err }));
      toast.error(err);
      return;
    }
    revokeSafePreviewUrl(backUrlRef.current);
    const previewUrl = createSafePreviewUrl(file);
    backUrlRef.current = previewUrl;
    setBackDoc({ file, previewUrl });
    setFieldErrors((prev) => ({ ...prev, backFile: '' }));
  };

  const handleRemoveFront = () => {
    revokeSafePreviewUrl(frontUrlRef.current);
    frontUrlRef.current = null;
    setFrontDoc(null);
  };

  const handleRemoveBack = () => {
    revokeSafePreviewUrl(backUrlRef.current);
    backUrlRef.current = null;
    setBackDoc(null);
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const todayStr = new Date().toISOString().slice(0, 10);

    if (!LICENCE_NUMBER_REGEX.test(licenceNumber.trim())) {
      nextErrors.licenceNumber = 'Enter a valid driving licence number (e.g. KA01 20210012345).';
    }
    if (!issueDate) {
      nextErrors.issueDate = 'Licence issue date is required.';
    } else if (issueDate > todayStr) {
      nextErrors.issueDate = 'Issue date cannot be in the future.';
    }

    if (!expiryDate) {
      nextErrors.expiryDate = 'Licence expiry date is required.';
    } else if (expiryDate <= todayStr) {
      nextErrors.expiryDate = 'Driving licence is expired. Please enter a valid future expiry date.';
    } else if (issueDate && expiryDate <= issueDate) {
      nextErrors.expiryDate = 'Expiry date must be after the issue date.';
    }

    if (!frontDoc) {
      nextErrors.frontFile = 'Please upload the front side of your driving licence (JPG, PNG, or PDF).';
    }
    if (!backDoc) {
      nextErrors.backFile = 'Please upload the back side of your driving licence (JPG, PNG, or PDF).';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    if (!validateForm() || !frontDoc || !backDoc) {
      return;
    }

    setSubmitting(true);
    try {
      const updated = await userService.submitDrivingLicence(
        {
          licenceNumber: licenceNumber.trim().toUpperCase(),
          issueDate,
          expiryDate,
          category,
          frontFile: frontDoc.file,
          backFile: backDoc.file,
        },
        profile.id
      );

      onUpdated(updated);
      handleRemoveFront();
      handleRemoveBack();
      setIsFormOpen(false);
      setSubmitSuccess('Driving licence submitted for verification (Status: PENDING).');
      toast.success('Driving licence submitted for verification');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to submit driving licence.';
      setSubmitError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card id="driving-licence" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Driving Licence Upload & Verification
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Submit your licence details and front/back scans (JPG, PNG, or PDF up to 5 MB).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={effectiveStatus} />
          {!isFormOpen && (
            <Button type="button" size="sm" variant="outline" onClick={() => setIsFormOpen(true)}>
              {effectiveStatus === 'REJECTED' ? 'Resubmit Licence' : 'Update / Replace Licence'}
            </Button>
          )}
        </div>
      </div>

      {submitSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200 font-medium"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
          <span>{submitSuccess}</span>
        </div>
      )}

      {effectiveStatus === 'REJECTED' && profile.licenceRejectionReason && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-[#DC2626]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Verification Rejected — Resubmission Required</p>
            <p className="mt-0.5">{profile.licenceRejectionReason}</p>
          </div>
        </div>
      )}

      {effectiveStatus === 'PENDING' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
          <Clock className="h-4 w-4 shrink-0 mt-0.5 text-[#F59E0B]" />
          <span>
            Verification is <strong>PENDING</strong> review by Operations staff. Customers cannot approve their own driving licence verification.
          </span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-[#DC2626] font-medium"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {isFormOpen ? (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Licence Number"
              placeholder="KA01 20210012345"
              value={licenceNumber}
              onChange={(e) => {
                setLicenceNumber(e.target.value);
                setFieldErrors((prev) => ({ ...prev, licenceNumber: '' }));
              }}
              error={fieldErrors.licenceNumber}
            />
            <Select
              label="Licence Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as LicenceCategory)}
              options={LICENCE_CATEGORY_OPTIONS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Licence Issue Date"
              type="date"
              value={issueDate}
              onChange={(e) => {
                setIssueDate(e.target.value);
                setFieldErrors((prev) => ({ ...prev, issueDate: '' }));
              }}
              error={fieldErrors.issueDate}
            />
            <Input
              label="Licence Expiry Date"
              type="date"
              value={expiryDate}
              onChange={(e) => {
                setExpiryDate(e.target.value);
                setFieldErrors((prev) => ({ ...prev, expiryDate: '' }));
              }}
              error={fieldErrors.expiryDate}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DocumentUploadField
              id="dl-front-upload"
              label="Front Side Document"
              selected={frontDoc}
              existingLabel={profile.licencePreviewLabel || undefined}
              error={fieldErrors.frontFile}
              onSelect={handleSelectFront}
              onRemove={handleRemoveFront}
            />
            <DocumentUploadField
              id="dl-back-upload"
              label="Back Side Document"
              selected={backDoc}
              existingLabel={profile.licenceBackLabel || undefined}
              error={fieldErrors.backFile}
              onSelect={handleSelectBack}
              onRemove={handleRemoveBack}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" loading={submitting}>
              {effectiveStatus === 'REJECTED' ? 'Resubmit for Verification' : 'Submit Driving Licence'}
            </Button>
            {!needsAction && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsFormOpen(false);
                  setFieldErrors({});
                  setSubmitError('');
                }}
                disabled={submitting}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-slate-500">Licence Number</p>
            <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
              {profile.drivingLicenceNumber}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-slate-500">Category</p>
            <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
              {profile.drivingLicenceCategory || 'LMV'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-slate-500">Issue Date</p>
            <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
              {profile.drivingLicenceIssueDate ? formatDate(profile.drivingLicenceIssueDate) : '—'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <p className="text-slate-500">Expiry Date</p>
            <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
              {profile.drivingLicenceExpiry ? formatDate(profile.drivingLicenceExpiry) : '—'}
            </p>
          </div>
        </div>
      )}
    </Card>
  );
};
