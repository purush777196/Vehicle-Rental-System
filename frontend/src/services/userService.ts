import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import type {
  CustomerProfile,
  CustomerProfileUpdatePayload,
  DrivingLicenceSubmitPayload,
  StaffMember,
  VerificationStatus,
} from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export const ALLOWED_LICENCE_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export const ALLOWED_LICENCE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf'] as const;
export const MAX_LICENCE_FILE_BYTES = 5 * 1024 * 1024;

export function validateLicenceFile(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasValidMime = (ALLOWED_LICENCE_MIME_TYPES as readonly string[]).includes(file.type);
  const hasValidExt = ALLOWED_LICENCE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

  if (!hasValidMime && !hasValidExt) {
    return 'Only JPG, PNG, or PDF files are allowed.';
  }
  if (file.size > MAX_LICENCE_FILE_BYTES) {
    return 'File size must not exceed 5 MB.';
  }
  if (file.size === 0) {
    return 'Selected file is empty.';
  }
  return null;
}

export function getEffectiveVerificationStatus(profile: CustomerProfile): VerificationStatus {
  if (profile.verificationStatus === 'NOT_SUBMITTED' || profile.verificationStatus === 'REJECTED') {
    return profile.verificationStatus;
  }
  if (profile.drivingLicenceExpiry) {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (profile.drivingLicenceExpiry < todayStr) {
      return 'EXPIRED';
    }
  }
  return profile.verificationStatus;
}

function resolveMockCustomer(customerId?: string): CustomerProfile {
  const { customers } = useMockRepository.getState();
  const activeUserId = customerId || useAppStore.getState().currentUser?.id;
  const matched =
    (activeUserId && customers.find((c) => c.id === activeUserId)) ||
    customers.find((c) => c.id === 'cust-01') ||
    customers[0];

  if (!matched) {
    throw new Error('Customer profile record could not be found.');
  }

  return matched;
}

export const userService = {
  /**
   * Fetch the currently authenticated customer's profile.
   * Connects to GET /api/customers/me when backend mode is enabled;
   * falls back to the mock repository while Spring Boot backend is pending.
   */
  async getMyProfile(customerId?: string): Promise<CustomerProfile> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerProfile>('/customers/me');
      return data;
    }
    return resolveMockCustomer(customerId);
  },

  /**
   * Update the currently authenticated customer's editable profile fields.
   * Connects to PUT /api/customers/me when backend mode is enabled;
   * persists to the mock repository and syncs the active session summary in mock mode.
   */
  async updateMyProfile(
    payload: CustomerProfileUpdatePayload,
    customerId?: string
  ): Promise<CustomerProfile> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.put<CustomerProfile>('/customers/me', payload);
      const { currentUser, loginUser } = useAppStore.getState();
      if (currentUser) {
        loginUser({ ...currentUser, name: data.name });
      }
      await syncDashboardFromBackend();
      return data;
    }

    const target = resolveMockCustomer(customerId);
    useMockRepository.getState().updateCustomer(target.id, payload);

    const { currentUser, loginUser } = useAppStore.getState();
    if (currentUser && (currentUser.id === target.id || currentUser.role === 'CUSTOMER')) {
      loginUser({ ...currentUser, name: payload.name });
    }

    return resolveMockCustomer(target.id);
  },

  async submitDrivingLicence(
    payload: DrivingLicenceSubmitPayload,
    customerId?: string
  ): Promise<CustomerProfile> {
    const frontErr = validateLicenceFile(payload.frontFile);
    if (frontErr) throw new Error(`Front document: ${frontErr}`);
    const backErr = validateLicenceFile(payload.backFile);
    if (backErr) throw new Error(`Back document: ${backErr}`);

    const todayStr = new Date().toISOString().slice(0, 10);
    if (payload.expiryDate <= todayStr) {
      throw new Error('Driving licence is expired. Please provide a valid future expiry date.');
    }

    if (!ENV.USE_MOCK_API) {
      const formData = new FormData();
      formData.append('licenceNumber', payload.licenceNumber.trim().toUpperCase());
      formData.append('issueDate', payload.issueDate);
      formData.append('expiryDate', payload.expiryDate);
      formData.append('category', payload.category);
      formData.append('frontDocument', payload.frontFile);
      formData.append('backDocument', payload.backFile);

      const { data } = await apiClient.post<CustomerProfile>('/customers/me/driving-licence', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await syncDashboardFromBackend();
      return data;
    }

    const target = resolveMockCustomer(customerId);
    // Persist non-sensitive metadata labels only; never store real identity documents in localStorage.
    useMockRepository.getState().updateCustomer(target.id, {
      drivingLicenceNumber: payload.licenceNumber.trim().toUpperCase(),
      drivingLicenceIssueDate: payload.issueDate,
      drivingLicenceExpiry: payload.expiryDate,
      drivingLicenceCategory: payload.category,
      licencePreviewLabel: payload.frontFile.name,
      licenceBackLabel: payload.backFile.name,
      verificationStatus: 'PENDING',
      licenceRejectionReason: undefined,
      licenceSubmittedAt: todayStr,
    });

    return resolveMockCustomer(target.id);
  },

  async getCustomers(): Promise<CustomerProfile[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<CustomerProfile[]>('/customers');
      return data;
    }
    return useMockRepository.getState().customers;
  },

  async updateCustomerProfile(id: string, patch: Partial<CustomerProfile>): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/customers/${id}`, patch);
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().updateCustomer(id, patch);
  },

  async getStaff(): Promise<StaffMember[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<StaffMember[]>('/admin/staff');
      return data;
    }
    return useMockRepository.getState().staff;
  },
};
