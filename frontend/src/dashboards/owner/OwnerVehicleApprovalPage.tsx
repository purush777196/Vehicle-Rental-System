import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { ownerService } from '../../services/ownerService';
import { useAppStore } from '../../store/appStore';
import type { Vehicle } from '../../types/domain';
import { formatDate } from '../../utils/formatters';

export const OwnerVehicleApprovalPage: React.FC = () => {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const navigate = useNavigate();
  const user = useAppStore(s => s.currentUser);
  const [submitting, setSubmitting] = useState(false);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    if (user?.role !== 'VEHICLE_OWNER' || !vehicleId) {
      setError('Vehicle not found');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fresh = await ownerService.getOwnerVehicleApprovalStatus('me', vehicleId);
      setVehicle(fresh);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load approval status';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [user, vehicleId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  if (loading) {
    return (
      <div className="space-y-6" data-testid="vehicle-approval-loading">
        <PageHeader title="Vehicle Approval Status" subtitle="Read-only admin review status." />
        <Card className="space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-20 w-full" />
        </Card>
      </div>
    );
  }

  if (error || !vehicle) {
    return (
      <div className="space-y-6">
        <PageHeader title="Vehicle Approval Status" subtitle="Read-only admin review status." />
        <Card className="p-8 text-center space-y-4">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold">
            {error ? 'Unable to load approval status' : 'Vehicle not found'}
          </h2>
          <p className="text-sm text-slate-500">{error || 'Could not locate this vehicle.'}</p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
              Back
            </Button>
            <Button onClick={() => void loadStatus()}>Retry</Button>
          </div>
        </Card>
      </div>
    );
  }

  const submittedAt = vehicle.approvalSubmittedAt;
  const resubmit = async () => {
    setSubmitting(true);
    try {
      setVehicle(await ownerService.resubmitVehicle(vehicle.id));
      toast.success('Vehicle resubmitted for review');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to resubmit vehicle');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Approval — ${vehicle.name}`}
        subtitle="Only DriveSphere administrators can approve or reject vehicles."
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={vehicle.approvalStatus} />
            <Button variant="outline" size="sm" disabled={submitting} onClick={() => void loadStatus()}>
              <RefreshCw className="h-3.5 w-3.5 mr-1" />
              Refresh
            </Button>
          </div>
        }
      />

      <Card
        className={
          vehicle.approvalStatus === 'APPROVED'
            ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20'
            : vehicle.approvalStatus === 'REJECTED'
            ? 'border-red-200 dark:border-red-900 bg-red-50/60 dark:bg-red-950/20'
            : 'border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20'
        }
      >
        <div className="flex items-start gap-3">
          {vehicle.approvalStatus === 'APPROVED' ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
          ) : vehicle.approvalStatus === 'REJECTED' ? (
            <XCircle className="h-6 w-6 text-red-600 shrink-0 mt-0.5" />
          ) : (
            <Clock className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {vehicle.approvalStatus === 'APPROVED'
                ? 'Vehicle Approved'
                : vehicle.approvalStatus === 'REJECTED'
                ? 'Vehicle Rejected'
                : vehicle.approvalStatus === 'UNDER_REVIEW' ? 'Under Review' : 'Pending Admin Review'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {vehicle.approvalStatus === 'APPROVED'
                ? 'This vehicle has passed administrator review.'
                : vehicle.approvalStatus === 'REJECTED'
                ? 'This vehicle was rejected. Please review the reason below and resubmit after corrections.'
                : vehicle.approvalStatus === 'UNDER_REVIEW'
                ? 'An administrator is reviewing this vehicle. Bookings are disabled until approval.'
                : 'This vehicle is waiting for administrator review.'}
            </p>
            {vehicle.approvalStatus === 'REJECTED' && (
              <div className="flex flex-wrap gap-2 py-2">
                <Button variant="outline" size="sm" onClick={() => navigate(`/owner/vehicles/${vehicle.id}/edit`)}>Edit vehicle</Button>
                <Button variant="outline" size="sm" onClick={() => navigate(`/owner/vehicles/${vehicle.id}/documents`)}>Documents</Button>
                {vehicle.archived ? <span>Restore this vehicle before resubmitting.</span> : (
                  <Button size="sm" disabled={submitting} onClick={resubmit}>
                    {submitting ? 'Submitting…' : 'Resubmit for review'}
                  </Button>
                )}
              </div>
            )}
            {vehicle.approvalStatus === 'REJECTED' && vehicle.approvalRejectionReason && (
              <div className="mt-2 p-3 rounded-lg bg-red-100/70 dark:bg-red-900/40 text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Rejection reason:</strong> {vehicle.approvalRejectionReason}
                </span>
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
          <p className="text-xs text-slate-500">Submission Date</p>
          <p className="font-semibold mt-0.5">{submittedAt ? formatDate(submittedAt) : 'No submission date recorded'}</p>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
          <p className="text-xs text-slate-500">Review Date</p>
          <p className="font-semibold mt-0.5">
            {vehicle.approvalReviewedAt ? formatDate(vehicle.approvalReviewedAt) : 'Not reviewed yet'}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
          <p className="text-xs text-slate-500">Status</p>
          <div className="mt-1">
            <StatusBadge status={vehicle.approvalStatus} />
          </div>
        </div>
      </Card>
    </div>
  );
};
