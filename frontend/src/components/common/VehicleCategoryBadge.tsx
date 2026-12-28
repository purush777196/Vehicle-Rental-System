import React from 'react';
import { Bike, Bus, Car, Crown, Truck, Zap } from 'lucide-react';
import type { VehicleCategory } from '../../types/domain';
import { getVehicleCategoryMeta } from '../../config/vehicleCategories';

const ICON_MAP = {
  Car,
  Bike,
  Zap,
  Truck,
  Crown,
  Bus,
};

interface VehicleCategoryBadgeProps {
  category: VehicleCategory;
  className?: string;
}

export const VehicleCategoryBadge: React.FC<VehicleCategoryBadgeProps> = ({
  category,
  className = '',
}) => {
  const meta = getVehicleCategoryMeta(category);
  const Icon = ICON_MAP[meta.iconName];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
};
