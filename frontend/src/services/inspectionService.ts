import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type { InspectionRecord } from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend, syncPublicCatalogFromBackend } from './backendSync';

export const inspectionService = {
  async listInspections(): Promise<InspectionRecord[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<InspectionRecord[]>('/inspections');
      return data;
    }
    return useMockRepository.getState().inspections;
  },

  async submitInspection(record: InspectionRecord): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/inspections', record);
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().addInspection(record);
  },

  async recordPickup(
    bookingId: string,
    inspection: Omit<InspectionRecord, 'id' | 'createdAt'>,
    otpCode: string
  ): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post(`/bookings/${bookingId}/pickup`, {
        otpCode,
        odometerKm: inspection.odometerKm,
        fuelLevelPercent: inspection.fuelLevelPercent,
        exteriorCondition: inspection.exteriorCondition,
        interiorCondition: inspection.interiorCondition,
        tyresCondition: inspection.tyresCondition,
        damageNotes: inspection.existingDamages.join('; '),
        existingDamages: inspection.existingDamages,
        customerSignatureName: inspection.customerSignatureName,
        checklistPassed: inspection.checklistPassed,
        notes: inspection.notes,
      });
      await syncPublicCatalogFromBackend();
      await syncDashboardFromBackend();
      return;
    }

    const repo = useMockRepository.getState();
    repo.addInspection({
      ...inspection,
      id: `insp-${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
    const res = repo.transitionBookingStatus(
      bookingId,
      'ACTIVE',
      `${inspection.inspectorName} (Ops)`,
      'Pre-rental inspection passed & vehicle handed over'
    );
    if (!res.ok) throw new Error(res.error || 'Unable to transition booking to ACTIVE');
  },

  async recordReturn(
    bookingId: string,
    inspection: Omit<InspectionRecord, 'id' | 'createdAt'> & { lateFee?: number }
  ): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post(`/bookings/${bookingId}/return`, {
        odometerKm: inspection.odometerKm,
        fuelLevelPercent: inspection.fuelLevelPercent,
        exteriorCondition: inspection.exteriorCondition,
        interiorCondition: inspection.interiorCondition,
        tyresCondition: inspection.tyresCondition,
        damageNotes: inspection.newDamagesReported.join('; '),
        newDamagesReported: inspection.newDamagesReported,
        estimatedDamageCharge: inspection.estimatedDamageCharge,
        lateFeeCharges: inspection.lateFee ?? 0,
        customerSignatureName: inspection.customerSignatureName,
        checklistPassed: inspection.checklistPassed,
        clearanceComplete: inspection.estimatedDamageCharge <= 0,
        notes: inspection.notes,
      });
      await apiClient.post(`/settlements/${bookingId}/settle`);
      await syncPublicCatalogFromBackend();
      await syncDashboardFromBackend();
      return;
    }

    const repo = useMockRepository.getState();
    repo.addInspection({
      ...inspection,
      id: `insp-${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
    const res = repo.transitionBookingStatus(
      bookingId,
      'COMPLETED',
      `${inspection.inspectorName} (Ops)`,
      'Post-rental return inspection completed'
    );
    if (!res.ok) throw new Error(res.error || 'Unable to complete booking return');
  },
};
