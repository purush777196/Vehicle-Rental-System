import { ENV } from '../config/env';
import { ROLE_DEFINITIONS, type UserRole } from '../config/roles';
import { useMockRepository } from '../mocks/mockRepository';
import type { AuthSessionUser } from '../store/appStore';
import type { CustomerProfile } from '../types/domain';
import { apiClient } from './apiClient';

export interface LoginPayload {
  email: string;
  password?: string;
  role?: UserRole;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password?: string;
  role: 'CUSTOMER' | 'VEHICLE_OWNER';
  city?: string;
  businessName?: string;
  acceptedTerms?: boolean;
}

function isEmailRegisteredInMock(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const repo = useMockRepository.getState();

  return (
    repo.customers.some((c) => c.email.toLowerCase() === normalized) ||
    repo.owners.some((o) => o.email.toLowerCase() === normalized) ||
    repo.staff.some((s) => s.email.toLowerCase() === normalized) ||
    Object.values(ROLE_DEFINITIONS).some((r) => r.demoEmail.toLowerCase() === normalized)
  );
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthSessionUser> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<AuthSessionUser>('/auth/login', payload);
      return data;
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const matchedCustomer = useMockRepository
      .getState()
      .customers.find((c) => c.email.toLowerCase() === normalizedEmail);

    if (matchedCustomer && !payload.role) {
      return {
        id: matchedCustomer.id,
        name: matchedCustomer.name,
        email: matchedCustomer.email,
        role: 'CUSTOMER',
        isDemoUser: true,
      };
    }

    const matchedRole =
      payload.role ||
      (Object.values(ROLE_DEFINITIONS).find((r) => r.demoEmail.toLowerCase() === normalizedEmail)?.role ??
        'CUSTOMER');
    const def = ROLE_DEFINITIONS[matchedRole];
    return {
      id: def.demoUserId,
      name: normalizedEmail === def.demoEmail.toLowerCase() ? def.demoName : payload.email.split('@')[0],
      email: payload.email.trim(),
      role: matchedRole,
      isDemoUser: true,
    };
  },

  async checkEmailAvailable(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;

    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<{ available: boolean }>('/auth/check-email', {
        params: { email: normalized },
      });
      return data.available;
    }

    return !isEmailRegisteredInMock(normalized);
  },

  async register(payload: RegisterPayload): Promise<{ user: AuthSessionUser; verificationRequired: boolean }> {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const trimmedName = payload.name.trim();
    const trimmedPhone = payload.phone.trim();
    const trimmedCity = payload.city?.trim() || 'Bengaluru';

    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post('/auth/register', {
        name: trimmedName,
        email: normalizedEmail,
        phone: trimmedPhone,
        password: payload.password,
        city: trimmedCity,
        role: payload.role,
        businessName: payload.businessName?.trim(),
        acceptedTerms: payload.acceptedTerms ?? true,
      });
      return data;
    }

    if (isEmailRegisteredInMock(normalizedEmail)) {
      throw new Error('An account with this email address already exists.');
    }

    const userId = `${payload.role === 'VEHICLE_OWNER' ? 'own' : 'cust'}-${Date.now()}`;

    // Store non-sensitive profile data only; never persist plaintext passwords.
    if (payload.role === 'CUSTOMER') {
      const newCustomer: CustomerProfile = {
        id: userId,
        name: trimmedName,
        email: normalizedEmail,
        phone: trimmedPhone,
        dateOfBirth: '',
        city: trimmedCity,
        state: '',
        pinCode: '',
        address: '',
        drivingLicenceNumber: 'PENDING_KYC',
        drivingLicenceExpiry: '',
        licencePreviewLabel: 'Upload pending',
        verificationStatus: 'NOT_SUBMITTED',
        emergencyContactName: '',
        emergencyContactPhone: '',
        joinedDate: new Date().toISOString().slice(0, 10),
        totalBookings: 0,
        totalSpend: 0,
        loyaltyTier: 'SILVER',
        status: 'ACTIVE',
        savedPaymentMasks: [],
      };
      useMockRepository.getState().addCustomer(newCustomer);
    }

    return {
      user: {
        id: userId,
        name: trimmedName,
        email: normalizedEmail,
        role: payload.role,
        isDemoUser: true,
      },
      verificationRequired: false,
    };
  },

  async requestPasswordReset(email: string): Promise<{ sent: boolean; message: string }> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post('/auth/forgot-password', { email });
      return data;
    }
    return { sent: true, message: `Demo reset link prepared for ${email}.` };
  },

  async verifyOtp(otp: string): Promise<{ verified: boolean }> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post('/auth/verify-otp', { otp });
      return data;
    }
    return { verified: otp.trim().length >= 4 };
  },
};
