import { isSafetyFeature } from '../config/vehicleSafety';
import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type {
  OwnerDocumentCategory,
  OwnerDocumentRecord,
  OwnerOnboardingDraft,
  OwnerProfileUpdatePayload,
  Vehicle,
  VehicleOwner,
} from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend, syncPublicCatalogFromBackend } from './backendSync';

export const DEFAULT_ONBOARDING_DOCUMENTS = [
  { id: 'pan', label: 'PAN Card (Owner / Entity)', required: true, checked: false },
  { id: 'gst', label: 'GST Registration Certificate', required: true, checked: false },
  { id: 'biz_reg', label: 'Business Registration Proof (Udyam / COI)', required: true, checked: false },
  { id: 'addr_proof', label: 'Business Address Proof', required: true, checked: false },
  { id: 'bank_cheque', label: 'Cancelled Cheque / Bank Proof', required: true, checked: false },
];

export const ownerService = {
  async getOwners(): Promise<VehicleOwner[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<VehicleOwner[]>('/owners');
      return data;
    }
    return useMockRepository.getState().owners;
  },

  async getOwnerProfile(ownerId?: string): Promise<VehicleOwner | null> {
    if (!ENV.USE_MOCK_API) {
      const endpoint = ownerId ? `/owners/${ownerId}/profile` : '/owners/me/profile';
      const { data } = await apiClient.get<VehicleOwner>(endpoint);
      return data;
    }
    const owners = useMockRepository.getState().owners;
    if (!owners.length) return null;
    if (ownerId) {
      return owners.find((o) => o.id === ownerId) ?? null;
    }
    const currentUser = useAppStore.getState().currentUser;
    if (currentUser) {
      const matched = owners.find(
        (o) =>
          o.id === currentUser.id ||
          (currentUser.email && o.email.toLowerCase() === currentUser.email.toLowerCase())
      );
      if (matched) return matched;
    }
    return owners[0];
  },

  async updateOwnerProfile(ownerId: string, payload: OwnerProfileUpdatePayload): Promise<VehicleOwner> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<VehicleOwner>(`/owners/${ownerId}/profile`, payload);
      const { currentUser, loginUser } = useAppStore.getState();
      if (currentUser && currentUser.role === 'VEHICLE_OWNER') {
        loginUser({ ...currentUser, name: data.name });
      }
      await syncDashboardFromBackend();
      return data;
    }
    const repo = useMockRepository.getState();
    const existing = repo.owners.find((o) => o.id === ownerId);
    if (!existing) {
      throw new Error('Owner profile not found');
    }
    repo.updateOwner(ownerId, payload);
    const updated = useMockRepository.getState().owners.find((o) => o.id === ownerId);
    if (!updated) {
      throw new Error('Failed to update owner profile');
    }
    const { currentUser, loginUser } = useAppStore.getState();
    if (currentUser && currentUser.id === ownerId) {
      loginUser({ ...currentUser, name: updated.name });
    }
    return updated;
  },

  async getOwnerOnboarding(ownerId?: string): Promise<{ owner: VehicleOwner; draft: OwnerOnboardingDraft } | null> {
    if (!ENV.USE_MOCK_API) {
      const endpoint = ownerId ? `/owners/${ownerId}/onboarding` : '/owners/me/onboarding';
      const { data } = await apiClient.get<{ owner: VehicleOwner; draft: OwnerOnboardingDraft }>(endpoint);
      return data;
    }
    const owner = await this.getOwnerProfile(ownerId);
    if (!owner) return null;
    const draft: OwnerOnboardingDraft = owner.onboarding ?? {
      currentStep: 0,
      status: owner.verificationStatus === 'VERIFIED' ? 'APPROVED' : 'NOT_STARTED',
      name: owner.name || '',
      email: owner.email || '',
      phone: owner.phone || '',
      businessName: owner.businessName || '',
      businessRegistrationNumber: owner.businessRegistrationNumber || owner.gstNumber || '',
      gstNumber: owner.gstNumber || '',
      businessAddress: owner.businessAddress || '',
      city: owner.city || '',
      state: owner.state || '',
      pinCode: owner.pinCode || '',
      documents: DEFAULT_ONBOARDING_DOCUMENTS.map((d) => ({ ...d })),
      declarationAccepted: false,
    };
    return { owner, draft };
  },

  async saveOwnerOnboardingDraft(ownerId: string, draft: OwnerOnboardingDraft): Promise<OwnerOnboardingDraft> {
    const nextDraft: OwnerOnboardingDraft = {
      ...draft,
      // Prevent client-side self-approval; only an admin can mark onboarding APPROVED.
      status:
        draft.status === 'NOT_STARTED' || draft.status === 'APPROVED'
          ? 'IN_PROGRESS'
          : draft.status,
    };
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<OwnerOnboardingDraft>(`/owners/${ownerId}/onboarding`, nextDraft);
      await syncDashboardFromBackend();
      return data;
    }
    useMockRepository.getState().updateOwner(ownerId, { onboarding: nextDraft });
    return nextDraft;
  },

  async submitOwnerOnboarding(ownerId: string, draft: OwnerOnboardingDraft): Promise<OwnerOnboardingDraft> {
    const submittedDraft: OwnerOnboardingDraft = {
      ...draft,
      status: 'SUBMITTED',
      submittedAt: new Date().toISOString(),
      currentStep: 4,
    };
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<OwnerOnboardingDraft>(`/owners/${ownerId}/onboarding/submit`, submittedDraft);
      await syncDashboardFromBackend();
      return data;
    }
    useMockRepository.getState().updateOwner(ownerId, {
      name: draft.name,
      email: draft.email,
      phone: draft.phone,
      businessName: draft.businessName,
      businessRegistrationNumber: draft.businessRegistrationNumber,
      gstNumber: draft.gstNumber,
      businessAddress: draft.businessAddress,
      city: draft.city,
      state: draft.state,
      pinCode: draft.pinCode,
      verificationStatus: 'PENDING',
      verificationRejectionReason: undefined,
      verificationSubmittedAt: submittedDraft.submittedAt,
      onboarding: submittedDraft,
    });
    return submittedDraft;
  },

  async getOwnerDocuments(ownerId?: string): Promise<{ owner: VehicleOwner; documents: OwnerDocumentRecord[] } | null> {
    if (!ENV.USE_MOCK_API) {
      const endpoint = ownerId ? `/owners/${ownerId}/documents` : '/owners/me/documents';
      const { data } = await apiClient.get<OwnerDocumentRecord[]>(endpoint);
      const owner = await this.getOwnerProfile(ownerId);
      if (!owner) return null;
      return { owner, documents: data };
    }
    const owner = await this.getOwnerProfile(ownerId);
    if (!owner) return null;
    return { owner, documents: owner.documents ?? [] };
  },

  async uploadOwnerDocument(
    ownerId: string,
    payload: {
      category: OwnerDocumentCategory;
      documentType: string;
      file: File;
      replaceDocId?: string;
    }
  ): Promise<OwnerDocumentRecord> {
    if (!ENV.USE_MOCK_API) {
      const formData = new FormData();
      formData.append('category', payload.category);
      formData.append('documentType', payload.documentType);
      formData.append('file', payload.file);
      const url = payload.replaceDocId
        ? `/owners/${ownerId}/documents/${payload.replaceDocId}`
        : `/owners/${ownerId}/documents`;
      const { data } = await apiClient.post<OwnerDocumentRecord>(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await syncDashboardFromBackend();
      return data;
    }

    const repo = useMockRepository.getState();
    const owner = repo.owners.find((o) => o.id === ownerId);
    if (!owner) throw new Error('Owner not found');

    // Store metadata only (never persist raw identity document bytes in localStorage)
    const record: OwnerDocumentRecord = {
      id: payload.replaceDocId || `doc-${Date.now()}`,
      category: payload.category,
      documentType: payload.documentType,
      fileName: payload.file.name,
      mimeType: payload.file.type || 'application/octet-stream',
      fileSize: payload.file.size,
      uploadedAt: new Date().toISOString(),
      status: 'PENDING',
    };

    const existing = owner.documents ?? [];
    if (payload.replaceDocId && !existing.some((doc) => doc.id === payload.replaceDocId)) {
      throw new Error('Document not found');
    }
    const nextDocs = payload.replaceDocId
      ? existing.map((d) => (d.id === payload.replaceDocId ? record : d))
      : [record, ...existing];

    repo.updateOwner(ownerId, { documents: nextDocs, verificationStatus: 'PENDING' });
    return record;
  },

  async removeOwnerDocument(ownerId: string, docId: string): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.delete(`/owners/${ownerId}/documents/${docId}`);
      await syncDashboardFromBackend();
      return;
    }
    const repo = useMockRepository.getState();
    const owner = repo.owners.find((o) => o.id === ownerId);
    if (!owner) throw new Error('Owner not found');
    const nextDocs = (owner.documents ?? []).filter((d) => d.id !== docId);
    repo.updateOwner(ownerId, { documents: nextDocs, verificationStatus: 'PENDING' });
  },

  async getOwnerVerificationStatus(ownerId?: string): Promise<VehicleOwner | null> {
    if (!ENV.USE_MOCK_API) {
      const endpoint = ownerId
        ? `/owners/${ownerId}/verification-status`
        : '/owners/me/verification-status';
      const { data } = await apiClient.get<VehicleOwner>(endpoint);
      return data;
    }
    return this.getOwnerProfile(ownerId);
  },

  async getOwnerVehicleApprovalStatus(ownerId: string, vehicleId: string): Promise<Vehicle> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle>(
        `/owners/${ownerId}/vehicles/${vehicleId}/approval-status`
      );
      return data;
    }
    const user = useAppStore.getState().currentUser;
    const repo = useMockRepository.getState();
    const owner = repo.owners.find(o => o.id === user?.id || o.email === user?.email);
    if (user?.role !== 'VEHICLE_OWNER' || !owner || (ownerId !== 'me' && owner.id !== ownerId)) {
      throw new Error('Unauthorized vehicle');
    }
    const vehicle = repo.vehicles.find(v => v.id === vehicleId && v.ownerId === owner.id);
    if (!vehicle) {
      throw new Error('Vehicle not found');
    }
    return vehicle;
  },

  async resubmitVehicle(vehicleId: string): Promise<Vehicle> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Vehicle>(`/owners/me/vehicles/${vehicleId}/resubmit`);
      await syncDashboardFromBackend();
      return data;
    }
    const vehicle = await this.getOwnerVehicleApprovalStatus('me', vehicleId);
    if (vehicle.archived || vehicle.approvalStatus !== 'REJECTED') {
      throw new Error('Only rejected, unarchived vehicles can be resubmitted');
    }
    const updated: Vehicle = {
      ...vehicle, approvalStatus: 'PENDING', status: 'PENDING_APPROVAL',
      approvalSubmittedAt: new Date().toISOString(), approvalReviewedAt: undefined,
      approvalRejectionReason: undefined,
    };
    useMockRepository.getState().updateVehicle(vehicleId, updated);
    return updated;
  },

  async getOwnerVehicles(ownerId: string): Promise<Vehicle[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Vehicle[]>(`/owners/${ownerId}/vehicles`);
      return data;
    }
    return useMockRepository.getState().vehicles.filter((v) => v.ownerId === ownerId);
  },

  async addOwnerVehicle(vehicle: Vehicle): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.post('/vehicles', vehicle);
      await syncPublicCatalogFromBackend();
      await syncDashboardFromBackend();
      return;
    }
    const repo = useMockRepository.getState();
    const key = (value: string) => value.replace(/[ -]/g, '').toUpperCase();
    if (repo.vehicles.some(v => key(v.registrationNumber) === key(vehicle.registrationNumber))) {
      throw new Error('Vehicle with this registration number already exists');
    }
    repo.addVehicle(vehicle);
  },

  async updateOwnerVehicle(
    ownerId: string,
    vehicleId: string,
    patch: Omit<Partial<Vehicle>, 'pricing'> & { pricing?: Partial<Vehicle['pricing']>; safetyFeatures?: string[] }
  ): Promise<Vehicle> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<Vehicle>(`/owners/${ownerId}/vehicles/${vehicleId}`, patch);
      await syncPublicCatalogFromBackend();
      await syncDashboardFromBackend();
      return data;
    }
    const repo = useMockRepository.getState();
    const existing = repo.vehicles.find((v) => v.id === vehicleId);
    if (!existing) {
      throw new Error('Vehicle not found');
    }
    const user = useAppStore.getState().currentUser;
    const authenticated = repo.owners.find(o => o.id === user?.id || o.email.toLowerCase() === user?.email.toLowerCase());
    if (existing.ownerId !== ownerId || authenticated?.id !== ownerId) {
      throw new Error('Unauthorized: you can only edit your own vehicles');
    }
    const key = (value: string) => value.replace(/[ -]/g, '').toUpperCase();
    if (patch.registrationNumber && repo.vehicles.some(v =>
      v.id !== vehicleId && key(v.registrationNumber) === key(patch.registrationNumber!))) {
      throw new Error('Vehicle with this registration number already exists');
    }
    const deactivating = patch.status === 'INACTIVE' && existing.status !== 'INACTIVE';
    if (((patch.archived && !existing.archived) || deactivating) && repo.bookings.some(b =>
      b.vehicleId === vehicleId && (
        b.status === 'ACTIVE' || b.status === 'RETURN_PENDING' ||
        ((b.status === 'CONFIRMED' || b.status === 'READY_FOR_PICKUP') && Date.parse(b.returnDate) > Date.now())
      )
    )) {
      throw new Error(`Cannot ${deactivating ? 'deactivate' : 'archive'} a vehicle with an active rental or upcoming confirmed booking`);
    }
    if (patch.status && patch.status !== existing.status) {
      if (existing.approvalStatus !== 'APPROVED' || existing.archived ||
          !['AVAILABLE', 'INACTIVE'].includes(existing.status) || !['AVAILABLE', 'INACTIVE'].includes(patch.status)) {
        throw new Error('Only eligible, approved vehicles can be toggled');
      }
      if (patch.status === 'AVAILABLE') {
        const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
        if (!existing.insuranceExpiry || !existing.registrationExpiry ||
            existing.insuranceExpiry < today || existing.registrationExpiry < today) {
          throw new Error('Renew registration and insurance before activation');
        }
        if (repo.maintenance.some(m => m.vehicleId === vehicleId && (
          ['IN_PROGRESS', 'EMERGENCY', 'OVERDUE'].includes(m.status) ||
          (m.status === 'SCHEDULED' && m.scheduledDate.startsWith(today))
        ))) throw new Error('Vehicle is blocked for maintenance');
      }
    }
    const { safetyFeatures, ...fields } = patch;
    const merged: Vehicle = {
      ...existing,
      ...fields,
      pricing: patch.pricing ? { ...existing.pricing, ...patch.pricing } : existing.pricing,
    };
    if (safetyFeatures) {
      merged.features = [...existing.features.filter(f => !isSafetyFeature(f)), ...safetyFeatures];
    }
    if (merged.fuelType === 'ELECTRIC') merged.engineCapacityCc = null;
    merged.approvalStatus = existing.approvalStatus;
    merged.approvalSubmittedAt = existing.approvalSubmittedAt;
    merged.approvalReviewedAt = existing.approvalReviewedAt;
    merged.approvalRejectionReason = existing.approvalRejectionReason;
    const identity = ['brand', 'model', 'year', 'category', 'fuelType', 'transmission', 'seatingCapacity',
      'registrationDate', 'registrationExpiry', 'registrationState', 'registrationAuthority'] as const;
    if (identity.some(field => existing[field] !== merged[field]) ||
        key(existing.registrationNumber) !== key(merged.registrationNumber)) {
      merged.approvalStatus = 'PENDING';
      merged.status = 'PENDING_APPROVAL';
      merged.approvalSubmittedAt = new Date().toISOString();
      merged.approvalReviewedAt = undefined;
      merged.approvalRejectionReason = undefined;
    }
    repo.updateVehicle(vehicleId, merged);
    return merged;
  },

  async saveVehicleImages(vehicle: Vehicle, images: { url: string; file?: File }[]): Promise<string[]> {
    if (ENV.USE_MOCK_API) {
      const urls = await Promise.all(images.map(({ url, file }) => {
        if (!file) return url;
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Unable to read image'));
          reader.readAsDataURL(file);
        });
      }));
      await this.updateOwnerVehicle(vehicle.ownerId, vehicle.id, { images: urls });
      return urls;
    }
    const form = new FormData();
    const order = images.map(img => img.file ? '' : img.url);
    form.append('gallery', new Blob([JSON.stringify({ previous: vehicle.images, order })], { type: 'application/json' }));
    for (const image of images) {
      if (image.file) form.append('files', image.file);
    }
    const { data } = await apiClient.post<string[]>(`/vehicles/${vehicle.id}/images`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    await syncDashboardFromBackend();
    return data;
  },

  async setVehicleArchived(
    ownerId: string,
    vehicleId: string,
    archived: boolean
  ): Promise<Vehicle> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<Vehicle>(
        `/owners/${ownerId}/vehicles/${vehicleId}/archive`,
        { archived }
      );
      await syncPublicCatalogFromBackend();
      await syncDashboardFromBackend();
      return data;
    }
    return this.updateOwnerVehicle(ownerId, vehicleId, { archived });
  },
};
