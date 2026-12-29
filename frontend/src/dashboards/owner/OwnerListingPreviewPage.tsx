import { vehicleImageUrl } from '../../utils/vehicleImages';
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Eye,
  Fuel,
  MapPin,
  Pencil,
  Settings2,
  Users,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { VehicleCategoryBadge } from '../../components/common/VehicleCategoryBadge';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useMockRepository } from '../../mocks/mockRepository';
import { formatINR } from '../../utils/formatters';

export const OwnerListingPreviewPage: React.FC = () => {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const navigate = useNavigate();
  const vehicle = useMockRepository((s) => s.vehicles.find((v) => v.id === vehicleId));

  if (!vehicle) {
    return (
      <div className="space-y-6">
        <PageHeader title="Listing Preview" subtitle="Preview your public rental listing." />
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Public Listing Preview"
        subtitle="How renters will see this vehicle. Private owner and registration details are hidden."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/owner/vehicles/${vehicle.id}/edit`)}
            >
              <Pencil className="h-3.5 w-3.5 mr-1" />
              Edit Details
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/owner/vehicles')}>
              Back
            </Button>
          </div>
        }
      />

      <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 text-xs text-blue-800 dark:text-blue-200 flex items-center gap-2">
        <Eye className="h-4 w-4 shrink-0" />
        <span>
          Preview mode — reflects your latest saved vehicle details before publishing.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Images */}
        <Card className="lg:col-span-7 space-y-3">
          <div className="h-64 sm:h-80 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
            {vehicle.images[0] ? (
              <img
                src={vehicleImageUrl(vehicle.images[0])}
                alt={`${vehicle.brand} ${vehicle.model}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-sm text-slate-500">
                No image uploaded
              </div>
            )}
          </div>
          {vehicle.images.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {vehicle.images.slice(1, 5).map((img, idx) => (
                <div key={idx} className="h-16 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img src={img} alt={`${vehicle.name} view ${idx + 2}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Public Listing Summary */}
        <Card className="lg:col-span-5 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <VehicleCategoryBadge category={vehicle.category} />
              <StatusBadge status={vehicle.status} />
              <StatusBadge status={vehicle.approvalStatus} />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {vehicle.brand} {vehicle.model}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {vehicle.city}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">Daily Rental Rate</p>
            <p className="text-2xl font-extrabold text-[#2563EB]">
              {formatINR(vehicle.pricing.dailyRate)}
              <span className="text-xs font-medium text-slate-500"> / day</span>
            </p>
            <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300 pt-1">
              <span>Hourly: {formatINR(vehicle.pricing.hourlyRate)}</span>
              <span>•</span>
              <span>Weekly: {formatINR(vehicle.pricing.weeklyRate)}</span>
              <span>Monthly: {formatINR(vehicle.pricing.monthlyRate)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span>{vehicle.year}</span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Fuel className="h-4 w-4 text-slate-400" />
              <span>{vehicle.fuelType}</span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-slate-400" />
              <span>{vehicle.transmission}</span>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Users className="h-4 w-4 text-slate-400" />
              <span>{vehicle.seatingCapacity} seats</span>
            </div>
          </div>

          {vehicle.description && (
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">About this vehicle</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{vehicle.description}</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
