import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Save, ShieldAlert, ShieldCheck, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ownerService } from '../../services/ownerService';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = /\.(pdf|jpe?g|png)$/i;

export function getInsuranceStatus(expiryDate: string): 'Active' | 'Expiring' | 'Expired' {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(exp.getTime()) || exp < now) return 'Expired';
  const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 30) return 'Expiring';
  return 'Active';
}

const insuranceSchema = z
  .object({
    insuranceProvider: z.string().trim().min(2, 'Insurance provider is required'),
    insurancePolicyNumber: z.string().trim().min(4, 'Policy number is required'),
    insuranceStartDate: z.string().trim().min(1, 'Start date is required'),
    insuranceExpiry: z.string().trim().min(1, 'Expiry date is required'),
  })
  .refine((data) => data.insuranceExpiry > data.insuranceStartDate, {
    message: 'Expiry date must be after start date',
    path: ['insuranceExpiry'],
  });

type InsuranceFormValues = z.infer<typeof insuranceSchema>;

export const OwnerVehicleInsurancePage: React.FC = () => {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const navigate = useNavigate();
  const owners = useMockRepository((s) => s.owners);
  const vehicles = useMockRepository((s) => s.vehicles);
  const userEmail = useAppStore((s) => s.currentUser?.email);
  const owner = owners.find((o) => o.email === userEmail) ?? owners[0];
  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [documentName, setDocumentName] = useState(vehicle?.insuranceDocumentName || '');
  const [docError, setDocError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<InsuranceFormValues>({
    resolver: zodResolver(insuranceSchema),
    mode: 'onBlur',
  });

  useEffect(() => {
    if (vehicle) {
      reset({
        insuranceProvider: vehicle.insuranceProvider || '',
        insurancePolicyNumber: vehicle.insurancePolicyNumber || '',
        insuranceStartDate: vehicle.insuranceStartDate || `${vehicle.year}-01-01`,
        insuranceExpiry: vehicle.insuranceExpiry || '',
      });
      setDocumentName(vehicle.insuranceDocumentName || '');
    }
  }, [vehicle, reset]);

  const watchedExpiry = watch('insuranceExpiry');
  const computedStatus = getInsuranceStatus(watchedExpiry || vehicle?.insuranceExpiry || '');

  if (!vehicle) {
    return (
      <div className="space-y-6">
        <PageHeader title="Insurance Details" subtitle="Manage vehicle insurance." />
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto" />
          <h2 className="text-lg font-bold">Vehicle not found</h2>
          <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
            Back to My Vehicles
          </Button>
        </Card>
      </div>
    );
  }

  if (!owner || vehicle.ownerId !== owner.id) {
    return (
      <div className="space-y-6">
        <PageHeader title="Insurance Details" subtitle="Access restricted." />
        <Card className="p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-lg font-bold">Unauthorized</h2>
          <p className="text-sm text-slate-500">
            You can only update insurance details for your own vehicles.
          </p>
          <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
            Back to My Vehicles
          </Button>
        </Card>
      </div>
    );
  }

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_EXT.test(file.name)) {
      setDocError('Only PDF, JPG, and PNG files are allowed.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setDocError('Insurance document must be 5 MB or smaller.');
      return;
    }
    setDocError(null);
    setDocumentName(file.name);
    toast.info(`Selected ${file.name}`);
  };

  const onSubmit = async (values: InsuranceFormValues) => {
    setSubmitError(null);
    try {
      await ownerService.updateOwnerVehicle(owner.id, vehicle.id, {
        insuranceProvider: values.insuranceProvider,
        insurancePolicyNumber: values.insurancePolicyNumber,
        insuranceStartDate: values.insuranceStartDate,
        insuranceExpiry: values.insuranceExpiry,
        insuranceDocumentName: documentName || undefined,
      });
      toast.success('Insurance details updated');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update insurance details';
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Insurance — ${vehicle.name}`}
        subtitle="Manage policy details, validity dates, and insurance document."
        actions={<StatusBadge status={computedStatus} />}
      />

      {submitError && (
        <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-base font-bold">Policy Information</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Insurance Provider"
              placeholder="HDFC ERGO / ICICI Lombard"
              error={errors.insuranceProvider?.message}
              {...register('insuranceProvider')}
            />
            <Input
              label="Policy Number"
              placeholder="POL-2026-123456"
              error={errors.insurancePolicyNumber?.message}
              {...register('insurancePolicyNumber')}
            />
            <Input
              label="Policy Start Date"
              type="date"
              error={errors.insuranceStartDate?.message}
              {...register('insuranceStartDate')}
            />
            <Input
              label="Policy Expiry Date"
              type="date"
              error={errors.insuranceExpiry?.message}
              {...register('insuranceExpiry')}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Insurance Document (PDF, JPG, PNG • max 5 MB)
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-medium cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Upload Document
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="hidden"
                  data-testid="insurance-doc-input"
                  onChange={(e) => {
                    handleFileChange(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {documentName && (
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {documentName}
                </span>
              )}
            </div>
            {docError && <p className="text-xs text-red-600">{docError}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => navigate('/owner/vehicles')}>
              Back
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <Save className="h-4 w-4 mr-1.5" />
              {isSubmitting ? 'Saving...' : 'Save Insurance'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
