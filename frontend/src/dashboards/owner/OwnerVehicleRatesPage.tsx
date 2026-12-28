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

const rentalRatesSchema = z.object({
  hourlyRate: z.coerce.number().positive('Hourly rate must be greater than 0'),
  dailyRate: z.coerce.number().positive('Daily rate must be greater than 0'),
  weeklyRate: z.coerce.number().positive('Weekly rate must be greater than 0'),
});

type RentalRatesFormValues = z.infer<typeof rentalRatesSchema>;

export const OwnerVehicleRatesPage: React.FC = () => {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const navigate = useNavigate();
  const owners = useMockRepository((s) => s.owners);
  const vehicles = useMockRepository((s) => s.vehicles);
  const userEmail = useAppStore((s) => s.currentUser?.email);
  const owner = owners.find((o) => o.email === userEmail) ?? owners[0];
  const vehicle = vehicles.find((v) => v.id === vehicleId);

  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RentalRatesFormValues>({
    resolver: zodResolver(rentalRatesSchema),
    mode: 'onBlur',
  });

  useEffect(() => {
    if (vehicle) {
      reset({
        hourlyRate: vehicle.pricing.hourlyRate,
        dailyRate: vehicle.pricing.dailyRate,
        weeklyRate: vehicle.pricing.weeklyRate,
      });
    }
  }, [vehicle, reset]);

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

  const onSubmit = async (values: RentalRatesFormValues) => {
    setSubmitError(null);
    try {
      await ownerService.updateOwnerVehicle(owner.id, vehicle.id, {
        pricing: {
          ...vehicle.pricing,
          hourlyRate: values.hourlyRate,
          dailyRate: values.dailyRate,
          weeklyRate: values.weeklyRate,
        },
      });
      toast.success('Rental rates updated successfully');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update rental rates';
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Rental Rates — ${vehicle.name}`}
        subtitle="Set hourly, daily, and weekly rental prices in INR."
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

      {submitError && (
        <div
          role="alert"
          className="p-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-[#2563EB]" />
            <h2 className="text-base font-bold">Pricing Tiers (INR)</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Hourly Rate (INR)"
              type="number"
              error={errors.hourlyRate?.message}
              {...register('hourlyRate')}
            />
            <Input
              label="Daily Rate (INR)"
              type="number"
              error={errors.dailyRate?.message}
              {...register('dailyRate')}
            />
            <Input
              label="Weekly Rate (INR)"
              type="number"
              error={errors.weeklyRate?.message}
              {...register('weeklyRate')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => navigate('/owner/vehicles')}>
              Back
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <Save className="h-4 w-4 mr-1.5" />
              {isSubmitting ? 'Saving...' : 'Save Rates'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
