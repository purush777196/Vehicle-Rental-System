import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { ownerService } from '../../services/ownerService';
import type { VehicleOwner } from '../../types/domain';
import { formatDate } from '../../utils/formatters';

function getDisplayStatus(owner: VehicleOwner) {
  const status = owner.verificationStatus;
  if (status === 'VERIFIED' || status === 'REJECTED') return status;
  if (status === 'UNDER_REVIEW' || (status === 'PENDING' && owner.onboarding?.status === 'SUBMITTED')) {
    return 'UNDER_REVIEW';
  }
  return 'PENDING';
}

export const OwnerVerificationStatusPage: React.FC = () => {
  const [owner, setOwner] = useState<VehicleOwner | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ownerService.getOwnerVerificationStatus();
      setOwner(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load verification status';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  if (loading) {
    return (
      <div className="space-y-6" data-testid="owner-verification-loading">
        <PageHeader title="Verification Status" subtitle="Track your owner KYC verification." />
        <Card className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-20 w-full" />
        </Card>
      </div>
    );
  }

  if (error || !owner) {
    return (
      <div className="space-y-6">
        <PageHeader title="Verification Status" subtitle="Track your owner KYC verification." />
        <Card className="p-8 text-center space-y-4">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {error ? 'Unable to load verification status' : 'No owner account found'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {error || 'We could not locate an owner verification record.'}
          </p>
          <Button onClick={() => void loadStatus()}>Retry</Button>
        </Card>
      </div>
    );
  }

  const displayStatus = getDisplayStatus(owner);
  const submittedDate = owner.onboarding?.submittedAt || owner.verificationSubmittedAt;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verification Status"
        subtitle="Only administrators can approve or reject your application."
        actions={<StatusBadge status={displayStatus} />}
      />

      <Card
        className={
          displayStatus === 'VERIFIED'
            ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20'
            : displayStatus === 'REJECTED'
            ? 'border-red-200 dark:border-red-900 bg-red-50/60 dark:bg-red-950/20'
            : 'border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20'
        }
      >
        <div className="flex items-start gap-3">
          {displayStatus === 'VERIFIED' ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : displayStatus === 'REJECTED' ? (
            <XCircle className="h-6 w-6 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          ) : (
            <Clock className="h-6 w-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {displayStatus === 'VERIFIED'
                ? 'Account Verified'
                : displayStatus === 'REJECTED'
                ? 'Verification Rejected'
                : displayStatus === 'UNDER_REVIEW' ? 'Under Review' : 'Verification Pending'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {displayStatus === 'VERIFIED'
                ? 'Your owner account and business details have been approved by DriveSphere administrators.'
                : displayStatus === 'REJECTED'
                ? 'Your verification could not be approved. Please review the reason below and update your documents.'
                : displayStatus === 'UNDER_REVIEW'
                ? 'Your application is awaiting an administrator’s decision.'
                : 'Complete your onboarding details and submit them for review.'}
            </p>
            {(displayStatus === 'REJECTED' || displayStatus === 'PENDING') && (
              <div className="flex flex-wrap gap-4 pt-2 text-sm font-semibold text-blue-700 dark:text-blue-300">
                <Link to="/owner/documents" className="underline">Update documents</Link>
                <Link to="/owner/onboarding" className="underline">
                  {displayStatus === 'REJECTED' ? 'Review and resubmit' : 'Complete onboarding'}
                </Link>
              </div>
            )}
            {displayStatus === 'REJECTED' && owner.verificationRejectionReason && (
              <div className="mt-2 p-3 rounded-lg bg-red-100/70 dark:bg-red-900/40 text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Rejection reason:</strong> {owner.verificationRejectionReason}
                </span>
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Verification Details
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">Owner Name</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{owner.name}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">Business Name</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {owner.businessName}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">GSTIN</p>
            <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {owner.gstNumber}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">Submission Date</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {submittedDate ? formatDate(submittedDate) : 'No submission date recorded'}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">Status</p>
            <div className="mt-1">
              <StatusBadge status={displayStatus} />
            </div>
          </div>
          {owner.verificationReviewedAt && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Last Reviewed</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatDate(owner.verificationReviewedAt)}
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
