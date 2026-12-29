import { SAFETY_FEATURES, isSafetyFeature } from '../../config/vehicleSafety';
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, Save, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ENV } from '../../config/env';
import { useOwnerOverview } from '../../services/backendSync';
import { ownerService } from '../../services/ownerService';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { VEHICLE_CATEGORIES } from '../../config/vehicleCategories';
import type { FuelType, TransmissionType, Vehicle } from '../../types/domain';
const FUEL_TYPES: FuelType[] = ['PETROL', 'DIESEL', 'ELECTRIC', 'HYBRID', 'CNG'];
const TRANSMISSIONS: TransmissionType[] = ['MANUAL', 'AUTOMATIC', 'CVT'];
const currentYear = new Date().getFullYear();

const REG_NUMBER_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=(?:[ -]*[A-Z0-9]){4})[A-Z0-9 -]{4,32}$/i;

const editVehicleSchema = z.object({
  category: z.enum(['CAR', 'BIKE', 'SCOOTER', 'SUV', 'LUXURY', 'ELECTRIC', 'EV', 'VAN', 'COMMERCIAL', 'PICKUP']),
  brand: z.string().trim().min(2, 'Brand is required').max(80),
  model: z.string().trim().min(1, 'Model is required').max(80),
  year: z.coerce.number().int().min(1995, 'Year must be 1995 or later').max(currentYear + 1),
  registrationNumber: z
    .string()
    .trim()
    .regex(REG_NUMBER_REGEX, 'Enter a valid registration number (e.g. KA01AB1234)'),
  registrationDate: z.string().trim(),
  registrationExpiry: z.string().trim().min(1, 'Registration expiry date is required'),
  registrationState: z.string().trim().max(60),
  registrationAuthority: z.string().trim().max(80),
  fuelType: z.enum(['PETROL', 'DIESEL', 'ELECTRIC', 'HYBRID', 'CNG']),
  transmission: z.enum(['MANUAL', 'AUTOMATIC', 'CVT']),
  engineCapacityCc: z.number().int().min(1).max(20000).nullable(),
  luggageCapacityLitres: z.number().int().min(0).max(30000).nullable(),
  mileageKmpl: z.coerce.number().positive().max(10000).multipleOf(0.01),
  safetyFeatures: z.array(z.string()),
  seatingCapacity: z.coerce.number().int().min(1, 'At least 1 seat').max(20, 'Max 20 seats'),
  location: z.string().trim().min(2, 'Location is required').max(80),
  dailyRate: z.coerce.number().positive('Rental price must be greater than 0').max(416666666.66).multipleOf(0.01),
  description: z.string().trim(),
});

type EditVehicleFormValues = z.infer<typeof editVehicleSchema>;

export const OwnerVehicleEditPage: React.FC = () => {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const navigate = useNavigate();
  const owners = useMockRepository((s) => s.owners);
  const cachedVehicles = useMockRepository((s) => s.vehicles);
  const user = useAppStore((s) => s.currentUser);
  const live = useOwnerOverview();
  const snapshot = live.user === user ? live.data : undefined;
  const owner = ENV.USE_MOCK_API
    ? owners.find(o => o.id === user?.id || o.email.toLowerCase() === user?.email.toLowerCase())
    : snapshot?.owner;
  const vehicles = ENV.USE_MOCK_API ? cachedVehicles : snapshot?.vehicles ?? [];
  const vehicle: Vehicle | undefined = vehicles.find((v) => v.id === vehicleId);

  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<EditVehicleFormValues>({
    resolver: zodResolver(editVehicleSchema),
    mode: 'onBlur',
  });

  const electric = watch('fuelType') === 'ELECTRIC';
  const optionalNumber = (value: string) => value === '' || value == null ? null : Number(value);

  useEffect(() => {
    if (vehicle) {
      reset({
        category: vehicle.category,
        brand: vehicle.brand,
        model: vehicle.model,
        year: vehicle.year,
        registrationNumber: vehicle.registrationNumber,
        registrationDate: vehicle.registrationDate || '',
        registrationExpiry: vehicle.registrationExpiry || `${vehicle.year + 15}-01-01`,
        registrationState: vehicle.registrationState || '',
        registrationAuthority: vehicle.registrationAuthority || '',
        fuelType: vehicle.fuelType,
        transmission: vehicle.transmission,
        seatingCapacity: vehicle.seatingCapacity,
        engineCapacityCc: vehicle.engineCapacityCc ?? null,
        luggageCapacityLitres: vehicle.luggageCapacityLitres ?? null,
        mileageKmpl: vehicle.mileageKmpl,
        safetyFeatures: vehicle.features.filter(isSafetyFeature),
        location: vehicle.city,
        dailyRate: vehicle.pricing.dailyRate,
        description: vehicle.description || '',
      });
    }
  }, [vehicle, reset]);

  if (!ENV.USE_MOCK_API && !snapshot) {
    return <Card>{live.failed ? 'Unable to load vehicle details.' : 'Loading vehicle details…'}</Card>;
  }

  if (!vehicle) {
    return (
      <div className="space-y-6">
        <PageHeader title="Edit Vehicle" subtitle="Update your vehicle listing." />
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
        <PageHeader title="Edit Vehicle" subtitle="Access restricted." />
        <Card className="p-8 text-center space-y-3">
          <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
          <h2 className="text-lg font-bold">Unauthorized</h2>
          <p className="text-sm text-slate-500">
            You can only edit vehicles owned by your account.
          </p>
          <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
            Back to My Vehicles
          </Button>
        </Card>
      </div>
    );
  }

  const onSubmit = async (values: EditVehicleFormValues) => {
    setSubmitError(null);
    try {
      const { dailyRate, location, ...details } = values;
      const changes = Object.fromEntries(
        Object.entries(details).filter(([key]) => dirtyFields[key as keyof EditVehicleFormValues])
      );
      const saved = await ownerService.updateOwnerVehicle(owner.id, vehicle.id, {
        ...changes,
        ...(electric && dirtyFields.engineCapacityCc ? { engineCapacityCc: null } : {}),
        ...(dirtyFields.brand || dirtyFields.model ? { name: `${values.brand} ${values.model}` } : {}),
        ...(dirtyFields.location ? { city: location, locationName: location } : {}),
        ...(dirtyFields.dailyRate ? { pricing: { dailyRate } } : {}),
      });
      toast.success(saved.approvalStatus === 'PENDING' && vehicle.approvalStatus === 'APPROVED'
        ? 'Vehicle updated and submitted for reverification' : 'Vehicle updated successfully');
      navigate('/owner/vehicles');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update vehicle';
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Edit ${vehicle.name}`}
        subtitle="Changes to registration, fuel, transmission or seating require another review. Existing bookings keep their original prices."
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="edit-category" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Vehicle Category
              </label>
              <select
                id="edit-category"
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                {...register('category')}
              >
                {!VEHICLE_CATEGORIES.some(c => c.value === vehicle.category) && (
                  <option value={vehicle.category}>{vehicle.category}</option>
                )}
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <Input label="Brand" error={errors.brand?.message} {...register('brand')} />
            <Input label="Model" error={errors.model?.message} {...register('model')} />
            <Input label="Year" type="number" error={errors.year?.message} {...register('year')} />
            <Input label="Registration Number" error={errors.registrationNumber?.message} {...register('registrationNumber')} />
            <Input label="Registration Date" type="date" error={errors.registrationDate?.message} {...register('registrationDate')} />
            <Input label="Registration Expiry" type="date" error={errors.registrationExpiry?.message} {...register('registrationExpiry')} />
            <Input label="Issuing State" error={errors.registrationState?.message} {...register('registrationState')} />
            <Input label="Registration Authority" error={errors.registrationAuthority?.message} {...register('registrationAuthority')} />

            <div className="space-y-1.5">
              <label htmlFor="edit-fuel" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Fuel Type
              </label>
              <select
                id="edit-fuel"
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                {...register('fuelType')}
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-transmission" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Transmission
              </label>
              <select
                id="edit-transmission"
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                {...register('transmission')}
              >
                {TRANSMISSIONS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <Input label="Seating Capacity" type="number" error={errors.seatingCapacity?.message} {...register('seatingCapacity')} />
            {!electric && <Input label="Engine capacity (cc)" type="number" min={1} max={20000}
              error={errors.engineCapacityCc?.message} {...register('engineCapacityCc', { setValueAs: optionalNumber })} />}
            <Input label={electric ? 'Range (km)' : 'Mileage (km/l)'} type="number" step="0.01" min="0.01"
              error={errors.mileageKmpl?.message} {...register('mileageKmpl')} />
            <Input label="Luggage capacity (litres)" type="number" min={0} max={30000}
              error={errors.luggageCapacityLitres?.message} {...register('luggageCapacityLitres', { setValueAs: optionalNumber })} />
            <Input label="Location" error={errors.location?.message} {...register('location')} />
            <Input label="Rental Price (INR / day)" step="0.01" type="number" error={errors.dailyRate?.message} {...register('dailyRate')} />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-bold">Safety features</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {SAFETY_FEATURES.map(feature => (
                <label key={feature} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="h-4 w-4 accent-blue-600" value={feature} {...register('safetyFeatures')} />
                  {feature}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor="edit-description" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              id="edit-description"
              rows={3}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs text-red-600">{errors.description.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => navigate('/owner/vehicles')} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <Save className="h-4 w-4 mr-1.5" />
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
