import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { favoriteService } from '../../services/favoriteService';
import { recommendationService } from '../../services/recommendationService';
import { useAppStore } from '../../store/appStore';
import {
  getRecommendedVehiclesForCustomer,
  MAX_RECENTLY_VIEWED,
  resolveRecentlyViewedVehicles,
} from '../../utils/vehicleRecommendations';
import { VehicleCard } from '../../components/common/VehicleCard';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';

export const CustomerRecommendationsSection: React.FC = () => {
  const navigate = useNavigate();
  const currentUser = useAppStore((s) => s.currentUser);
  const {
    vehicles,
    bookings,
    favoriteVehicleIds,
    compareVehicleIds,
    recentlyViewedIds,
    toggleCompare,
  } = useMockRepository();

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const recommendationResult = useMemo(
    () =>
      getRecommendedVehiclesForCustomer({
        customerId,
        vehicles,
        bookings,
        favoriteVehicleIds,
        recentlyViewedIds,
        limit: 6,
      }),
    [customerId, vehicles, bookings, favoriteVehicleIds, recentlyViewedIds]
  );

  const recentlyViewedVehicles = useMemo(
    () => resolveRecentlyViewedVehicles(recentlyViewedIds, vehicles, MAX_RECENTLY_VIEWED),
    [recentlyViewedIds, vehicles]
  );

  const handleClearViewingHistory = async () => {
    await recommendationService.clearRecentlyViewed();
    toast.success('Viewing history cleared.');
  };

  return (
    <div className="space-y-8">
      {/* Recommended for You */}
      <section className="space-y-4" data-testid="recommended-for-you-section">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <Sparkles className="h-5 w-5 text-[#2563EB]" /> Recommended for You
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-[#2563EB]">
                {recommendationResult.isFallbackPopular
                  ? 'Popular for New Renters'
                  : 'Personalized from Trips & Favorites'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {recommendationResult.isFallbackPopular
                ? 'Top-booked and highest-rated available vehicles across DriveSphere.'
                : 'Available vehicles matched to your booking history, favorites, and category preferences.'}
            </p>
          </div>
          <Link to="/customer/browse" className="text-xs font-semibold text-[#2563EB] hover:underline">
            Explore all →
          </Link>
        </div>

        {recommendationResult.items.length === 0 ? (
          <EmptyState
            title="No available vehicles to recommend right now"
            description="Check back shortly or browse the full fleet catalog for upcoming availability."
            actionLabel="Browse Vehicles"
            onAction={() => navigate('/customer/browse')}
            icon={<Sparkles className="h-6 w-6 text-[#2563EB]" />}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recommendationResult.items.map(({ vehicle, reason }) => (
              <div key={vehicle.id} className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <Sparkles className="h-3 w-3 text-[#2563EB]" />
                  <span>{reason}</span>
                </div>
                <VehicleCard
                  vehicle={vehicle}
                  isFavorite={favoriteVehicleIds.includes(vehicle.id)}
                  isCompared={compareVehicleIds.includes(vehicle.id)}
                  onToggleFavorite={(vid) => {
                    void favoriteService.toggleFavorite(vid, vehicle.name);
                  }}
                  onToggleCompare={toggleCompare}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed Vehicles */}
      <section className="space-y-4" data-testid="recently-viewed-section">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <Clock className="h-5 w-5 text-[#2563EB]" /> Recently Viewed Vehicles
              </h2>
              <span
                data-testid="recently-viewed-count"
                className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                {recentlyViewedVehicles.length} of {MAX_RECENTLY_VIEWED}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Quickly revisit up to the latest {MAX_RECENTLY_VIEWED} vehicles you opened.
            </p>
          </div>
          {recentlyViewedVehicles.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              data-testid="clear-viewing-history-btn"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => void handleClearViewingHistory()}
            >
              Clear Viewing History
            </Button>
          )}
        </div>

        {recentlyViewedVehicles.length === 0 ? (
          <EmptyState
            title="No recently viewed vehicles"
            description="Open any vehicle details page to automatically save it here for quick comparison and booking."
            actionLabel="Browse Vehicles"
            onAction={() => navigate('/customer/browse')}
            icon={<Clock className="h-6 w-6" />}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {recentlyViewedVehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                isFavorite={favoriteVehicleIds.includes(vehicle.id)}
                isCompared={compareVehicleIds.includes(vehicle.id)}
                onToggleFavorite={(vid) => {
                  void favoriteService.toggleFavorite(vid, vehicle.name);
                }}
                onToggleCompare={toggleCompare}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
