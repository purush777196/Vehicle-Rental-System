import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Fuel, Gauge, Heart, MapPin, Scale, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import type { Vehicle } from '../../types/domain';
import { formatINR, cn } from '../../utils/formatters';
import { CATEGORY_IMAGE_MAP, vehicleImageUrl } from '../../utils/vehicleImages';
import { StatusBadge } from '../ui/StatusBadge';
import { RatingStars } from '../ui/RatingStars';
import { Button } from '../ui/Button';

export interface VehicleCardProps {
  vehicle: Vehicle;
  isFavorite?: boolean;
  isCompared?: boolean;
  onToggleFavorite?: (id: string) => void;
  onToggleCompare?: (id: string) => void;
  onBook?: (vehicle: Vehicle) => void;
  viewMode?: 'grid' | 'list';
  detailPathPrefix?: string;
}

export const VehicleCard: React.FC<VehicleCardProps> = ({
  vehicle,
  isFavorite = false,
  isCompared = false,
  onToggleFavorite,
  onToggleCompare,
  onBook,
  viewMode = 'grid',
  detailPathPrefix = '/vehicles',
}) => {
  const isList = viewMode === 'list';
  const fallbackImage = CATEGORY_IMAGE_MAP[vehicle.category] || '/images/car.svg';
  const primaryImage = vehicleImageUrl(vehicle.images?.[0] || fallbackImage);
  const [imgSrc, setImgSrc] = useState(primaryImage);

  useEffect(() => {
    setImgSrc(primaryImage);
  }, [primaryImage]);

  return (
    <div
      className={cn(
        'group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-card hover:shadow-elevated transition-all overflow-hidden flex',
        isList ? 'flex-col md:flex-row' : 'flex-col'
      )}
    >
      <div className={cn('relative bg-slate-900 overflow-hidden', isList ? 'md:w-72 shrink-0 h-48 md:h-auto' : 'h-48')}>
        <Link to={`${detailPathPrefix}/${vehicle.id}`} className="block w-full h-full">
          <img
            src={imgSrc}
            alt={vehicle.name}
            loading="lazy"
            onError={() => {
              if (imgSrc !== fallbackImage) {
                setImgSrc(fallbackImage);
              }
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </Link>
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <StatusBadge status={vehicle.status} />
          <span className="px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-semibold uppercase">
            {vehicle.category}
          </span>
        </div>
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(vehicle.id)}
              aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={cn(
                'p-1.5 rounded-full backdrop-blur-md transition-colors',
                isFavorite ? 'bg-red-500 text-white' : 'bg-slate-950/60 text-white hover:bg-slate-950/85'
              )}
            >
              <Heart className={cn('h-4 w-4', isFavorite && 'fill-current')} />
            </button>
          )}
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => {
                if (!isCompared && useMockRepository.getState().compareVehicleIds.length >= 4) {
                  toast.warning('You can compare up to 4 vehicles at a time.');
                  return;
                }
                onToggleCompare(vehicle.id);
              }}
              aria-label={isCompared ? 'Remove from comparison' : 'Compare vehicle'}
              aria-pressed={isCompared}
              className={cn(
                'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md transition-colors',
                isCompared ? 'bg-[#2563EB] text-white' : 'bg-slate-950/65 text-white hover:bg-slate-950/85'
              )}
            >
              <Scale className="h-3.5 w-3.5" />
              <span>{isCompared ? 'Comparing' : 'Compare'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <Link
                to={`${detailPathPrefix}/${vehicle.id}`}
                className="text-base font-bold text-slate-900 dark:text-white hover:text-[#2563EB] transition-colors line-clamp-1"
              >
                {vehicle.name}
              </Link>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {vehicle.brand} • {vehicle.model} • {vehicle.year}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                {vehicle.locationName}
              </p>
            </div>
            <RatingStars rating={vehicle.rating} count={vehicle.reviewCount} />
          </div>

          <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Fuel className="h-3.5 w-3.5 text-slate-400" />
              {vehicle.fuelType}
            </span>
            <span className="inline-flex items-center gap-1">
              <Gauge className="h-3.5 w-3.5 text-slate-400" />
              {vehicle.transmission === 'AUTOMATIC' ? 'Auto' : 'Manual'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              {vehicle.seatingCapacity} Seats
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {formatINR(vehicle.pricing.dailyRate)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400"> / day</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to={`${detailPathPrefix}/${vehicle.id}`}>
              <Button variant="outline" size="sm">
                View Details
              </Button>
            </Link>
            {onBook ? (
              <Button size="sm" disabled={vehicle.status !== 'AVAILABLE'} onClick={() => onBook(vehicle)}>
                {vehicle.status === 'AVAILABLE' ? 'Book Now' : 'Unavailable'}
              </Button>
            ) : (
              <Link to={`/customer/book?vehicleId=${vehicle.id}`}>
                <Button size="sm" disabled={vehicle.status !== 'AVAILABLE'}>
                  {vehicle.status === 'AVAILABLE' ? 'Book Now' : 'Unavailable'}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
