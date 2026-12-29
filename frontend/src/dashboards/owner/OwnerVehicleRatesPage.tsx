import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Eye, IndianRupee, Save, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ownerService } from '../../services/ownerService';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';

import type { Vehicle } from '../../types/domain';
import { ENV } from '../../config/env';
import { useOwnerOverview } from '../../services/backendSync';

const rate = (label: string) => z.coerce.number().positive(`${label} rate must be greater than 0`)
  .max(9999999999.99).multipleOf(0.01, 'Enter at most two decimal places');
const rentalRatesSchema = z.object({
  hourlyRate: rate('Hourly'),
  dailyRate: rate('Daily'),
  weeklyRate: rate('Weekly'),
  monthlyRate: rate('Monthly'),
  securityDeposit: z.coerce.number().min(0).max(9999999999.99).multipleOf(0.01),
  discountPercent: z.coerce.number().int().min(0).max(100),
});
type Rates = z.infer<typeof rentalRatesSchema>;

export function usePricingFleet() {
  const repo = useMockRepository();
  const user = useAppStore(s => s.currentUser);
  const live = useOwnerOverview();
  const data = live.user === user ? live.data : undefined;
  const owner = ENV.USE_MOCK_API
    ? repo.owners.find(o => o.id === user?.id || o.email === user?.email)
    : data?.owner;
  const vehicles = ENV.USE_MOCK_API ? repo.vehicles : data?.vehicles ?? [];
  return { owner, vehicles, loading: !ENV.USE_MOCK_API && !data && !live.failed };
}

export const OwnerVehicleRatesPage: React.FC = () => {
  const { vehicleId } = useParams();
  const navigate = useNavigate();
  const { owner, vehicles, loading } = usePricingFleet();
  const vehicle = vehicles.find(v => v.id === vehicleId);
  if (loading) return <Card>Loading rental rates…</Card>;
  if (!vehicle) {
    return (
      <div className="space-y-6">
        <PageHeader title="Rental Rates" subtitle="Manage vehicle pricing." />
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
        <PageHeader title="Rental Rates" subtitle="Access restricted." />
        <Card className="p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-lg font-bold">Unauthorized</h2>
          <p className="text-sm text-slate-500">
            You can only update rental rates for your own vehicles.
          </p>
          <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
            Back to My Vehicles
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Rental Rates — ${vehicle.name}`}
        subtitle="Rates in INR (₹) apply to new bookings only."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/owner/vehicles/${vehicle.id}/preview`)}
          >
            <Eye className="h-3.5 w-3.5 mr-1" />
            Preview Listing
          </Button>
        }
      />

      <Card>
        <RentalRatesForm key={vehicle.id} vehicle={vehicle} onCancel={() => navigate('/owner/vehicles')} />
      </Card>
    </div>
  );
};

export function RentalRatesForm({ vehicle, onCancel }: { vehicle: Vehicle; onCancel?: () => void }) {
  const [submitError, setSubmitError] = useState('');
  const { register, handleSubmit, reset, formState: { errors, dirtyFields, isSubmitting } } = useForm<Rates>({
    resolver: zodResolver(rentalRatesSchema),
  });
  const saved = (v: Vehicle) => ({
    hourlyRate: v.pricing.hourlyRate, dailyRate: v.pricing.dailyRate,
    weeklyRate: v.pricing.weeklyRate, monthlyRate: v.pricing.monthlyRate,
    securityDeposit: v.pricing.securityDeposit, discountPercent: v.pricing.discountPercent ?? 0,
  });
  useEffect(() => { reset(saved(vehicle)); }, [vehicle, reset]);

  async function submit(values: Rates) {
    setSubmitError('');
    const pricing = Object.fromEntries(Object.entries(values).filter(([key]) => dirtyFields[key as keyof Rates]));
    if (!Object.keys(pricing).length) return;
    try {
      const updated = await ownerService.updateOwnerVehicle(vehicle.ownerId, vehicle.id, { pricing });
      reset(saved(updated));
      toast.success('Rental rates updated successfully');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to update rental rates');
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-5" noValidate>
      <h2 className="flex items-center gap-2 font-bold">
        <IndianRupee className="h-5 w-5 text-[#2563EB]" /> Rental prices (INR)
      </h2>
      {submitError && <p role="alert" className="text-sm text-red-600">{submitError}</p>}
      <fieldset disabled={isSubmitting} className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {(['dailyRate', 'weeklyRate', 'monthlyRate', 'hourlyRate'] as const).map(key => (
          <Input key={key} label={`${key[0].toUpperCase()}${key.slice(1, -4)} Rate (₹)`}
            type="number" min="0.01" step="0.01" error={errors[key]?.message} {...register(key)} />
        ))}
        <Input label="Security Deposit (₹)" type="number" step="0.01" min="0"
          error={errors.securityDeposit?.message} {...register('securityDeposit')} />
        <Input label="Discount (%)" type="number" min="0" max="100"
          error={errors.discountPercent?.message} {...register('discountPercent')} />
      </fieldset>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" disabled={isSubmitting}
          onClick={() => { reset(saved(vehicle)); setSubmitError(''); onCancel?.(); }}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          <Save className="h-4 w-4 mr-1.5" />{isSubmitting ? 'Saving…' : 'Save Rates'}
        </Button>
      </div>
    </form>
  );
}
