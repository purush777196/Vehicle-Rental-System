import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CarFront, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { FileUploadPreview } from '../../components/common/FileUploadPreview';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ownerService } from '../../services/ownerService';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { VEHICLE_CATEGORIES } from '../../config/vehicleCategories';
import type { FuelType, TransmissionType, Vehicle } from '../../types/domain';
import { getVehicleGalleryImages } from '../../utils/vehicleImages';
const FUEL_TYPES: FuelType[] = ['PETROL', 'DIESEL', 'ELECTRIC', 'HYBRID', 'CNG'];
const TRANSMISSIONS: TransmissionType[] = ['MANUAL', 'AUTOMATIC', 'CVT'];

const currentYear = new Date().getFullYear();

const createVehicleSchema = z.object({
  category: z.enum(['CAR', 'BIKE', 'SCOOTER', 'SUV', 'LUXURY', 'EV', 'VAN', 'PICKUP']),
  brand: z.string().trim().min(2, 'Brand is required').max(80),
  model: z.string().trim().min(1, 'Model is required').max(80),
  year: z.coerce
    .number()
    .int()
    .min(1995, 'Year must be 1995 or later')
    .max(currentYear + 1, `Year must not exceed ${currentYear + 1}`),
  registrationNumber: z.string().trim().min(4, 'Registration number is required').max(32)
    .regex(/^[a-zA-Z0-9 -]+$/, 'Use letters, digits, spaces or hyphens')
    .transform(value => value.replace(/[ -]/g, '').toUpperCase())
    .refine(value => value.length >= 4 && /[A-Z]/.test(value) && /[0-9]/.test(value),
      'Registration must include letters and digits'),
  fuelType: z.enum(['PETROL', 'DIESEL', 'ELECTRIC', 'HYBRID', 'CNG']),
  transmission: z.enum(['MANUAL', 'AUTOMATIC', 'CVT']),
  seatingCapacity: z.coerce.number().int().min(1, 'At least 1 seat').max(20, 'Max 20 seats'),
  location: z.string().trim().max(80),
  branchId: z.string(),
  description: z.string().trim(),
  dailyRate: z.coerce.number().positive('Rental price must be greater than 0').max(416666666.66).multipleOf(0.01),
});

type CreateVehicleFormValues = z.infer<typeof createVehicleSchema>;

export const OwnerVehicleCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const owners = useMockRepository((s) => s.owners);
  const branches = useMockRepository((s) => s.branches);
  const user = useAppStore((s) => s.currentUser);
  const owner = owners.find(o => o.id === user?.id || o.email.toLowerCase() === user?.email.toLowerCase());

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdVehicleName, setCreatedVehicleName] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateVehicleFormValues>({
    resolver: zodResolver(createVehicleSchema),
    mode: 'onBlur',
    defaultValues: {
      category: 'CAR',
      brand: '',
      model: '',
      year: currentYear,
      registrationNumber: '',
      fuelType: 'PETROL',
      transmission: 'MANUAL',
      seatingCapacity: 5,
      branchId: '',
      location: owner?.city || '',
      description: '',
      dailyRate: 2500,
    },
  });

  const onSubmit = async (values: CreateVehicleFormValues) => {
    if (!owner) {
      const msg = 'No owner account found to register this vehicle.';
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    setSubmitError(null);
    setCreatedVehicleName(null);

    const vehicleName = `${values.brand} ${values.model}`;
    const branch = branches.find(b => b.id === values.branchId)
      ?? branches.find(b => b.city === (values.location || owner.city)) ?? branches[0];
    const city = values.location || branch?.city || owner.city;
    const newVehicle: Vehicle = {
      id: `veh-${Date.now()}`,
      name: vehicleName,
      brand: values.brand,
      model: values.model,
      year: values.year,
      category: values.category,
      fuelType: values.fuelType,
      transmission: values.transmission,
      seatingCapacity: values.seatingCapacity,
      registrationNumber: values.registrationNumber.toUpperCase(),
      chassisNumber: `CHS${Date.now().toString().slice(-8)}`,
      color: 'White',
      mileageKmpl: 18,
      odometerKm: 0,
      fuelLevelPercent: 100,
      branchId: branch?.id ?? 'br-blr',
      city,
      locationName: city,
      ownerId: owner.id,
      ownerName: owner.name,
      status: 'PENDING_APPROVAL',
      approvalStatus: 'PENDING',
      approvalSubmittedAt: new Date().toISOString(),
      rating: 0,
      reviewCount: 0,
      totalTrips: 0,
      images: getVehicleGalleryImages(values.category, vehicleName),
      features: [],
      pricing: {
        hourlyRate: Math.max(0.01, Math.round(values.dailyRate * 100 / 8) / 100),
        dailyRate: values.dailyRate,
        weeklyRate: Math.round(values.dailyRate * 620) / 100,
        monthlyRate: Math.round(values.dailyRate * 2400) / 100,
        securityDeposit: Math.round(values.dailyRate * 2),
        weekendMultiplier: 1.15,
        seasonalMultiplier: 1,
        extraKmRate: 12,
        includedKmPerDay: 250,
      },
      insuranceProvider: 'Pending Verification',
      insurancePolicyNumber: 'PENDING',
      insuranceExpiry: '2027-12-31',
      registrationExpiry: '2035-12-31',
      lastServiceDate: new Date().toISOString().slice(0, 10),
      nextServiceDueKm: 10000,
      blockedDates: [],
      archived: false,
      healthScore: 95,
      description: values.description,
    };

    try {
      await ownerService.addOwnerVehicle(newVehicle);
      setCreatedVehicleName(vehicleName);
      toast.success(`${vehicleName} submitted for approval`);
      reset();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to register vehicle';
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Register New Vehicle"
        subtitle="List a vehicle in your DriveSphere owner fleet for admin review."
        actions={
          <Button variant="outline" onClick={() => navigate('/owner/vehicles')}>
            Back to My Vehicles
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

      {createdVehicleName && (
        <div
          role="status"
          className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            <strong>{createdVehicleName}</strong> has been registered and is pending approval.
          </span>
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="vehicle-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Vehicle Category
              </label>
              <select
                id="vehicle-category"
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                {...register('category')}
              >
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="text-xs text-red-600">{errors.category.message}</p>
              )}
            </div>

            <Input
              label="Brand"
              placeholder="Hyundai"
              error={errors.brand?.message}
              {...register('brand')}
            />
            <Input
              label="Model"
              placeholder="Creta"
              error={errors.model?.message}
              {...register('model')}
            />
            <Input
              label="Manufacturing Year"
              type="number"
              error={errors.year?.message}
              {...register('year')}
            />
            <Input
              label="Registration Number"
              placeholder="KA01AB1234"
              error={errors.registrationNumber?.message}
              {...register('registrationNumber')}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="vehicle-fuel"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Fuel Type
              </label>
              <select
                id="vehicle-fuel"
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                {...register('fuelType')}
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vehicle-transmission"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Transmission
              </label>
              <select
                id="vehicle-transmission"
                className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100"
                {...register('transmission')}
              >
                {TRANSMISSIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Seating Capacity"
              type="number"
              error={errors.seatingCapacity?.message}
              {...register('seatingCapacity')}
            />
            <Input
              label="Location"
              placeholder="Bengaluru"
              error={errors.location?.message}
              {...register('location')}
            />
            <Input
              label="Rental Price (INR / day)" step="0.01"
              type="number"
              error={errors.dailyRate?.message}
              {...register('dailyRate')}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="vehicle-description"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="vehicle-description"
              rows={3}
              placeholder="Describe the vehicle condition, features, and pickup details..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              {...register('description')}
            />
            {errors.description && (
              <p className="text-xs text-red-600">{errors.description.message}</p>
            )}
          </div>

          <label className="block text-xs font-semibold">
            Home Branch
            <select {...register('branchId')} className="mt-1 block w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm">
              <option value="">Select automatically by city</option>
              {branches.map(b => <option key={b.id} value={b.id}>{b.city} — {b.name}</option>)}
            </select>
          </label>
          <FileUploadPreview label="RC & Insurance Document Preview" />
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => reset()} disabled={isSubmitting}>
              Reset
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              <CarFront className="h-4 w-4 mr-1.5" />
              {isSubmitting ? 'Registering...' : 'Register Vehicle'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
