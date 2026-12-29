import { ENV } from '../config/env';
import { ROLE_DEFINITIONS, type UserRole } from '../config/roles';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore, type AuthSessionUser } from '../store/appStore';
import type { CustomerProfile } from '../types/domain';
import { apiClient, setInMemoryAccessToken } from './apiClient';
import { syncDashboardFromBackend } from './backendSync';

export interface LoginPayload {
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginResponseDto {
  user?: AuthSessionUser;
  accessToken?: string;
  id?: string;
  name?: string;
  email?: string;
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
    const normalizedEmail = payload.email.trim().toLowerCase();

    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<LoginResponseDto>('/auth/login', {
        email: normalizedEmail,
        password: payload.password,
      });

      if (data.accessToken) {
        setInMemoryAccessToken(data.accessToken);
      }

      const rawUser = data.user ?? data;
      if (!rawUser.id || !rawUser.email || !rawUser.role) {
        throw new Error('Authentication server returned an incomplete user session.');
      }

      const sessionUser: AuthSessionUser = {
        id: String(rawUser.id),
        name: rawUser.name || rawUser.email.split('@')[0],
        email: rawUser.email,
        role: rawUser.role,
        isDemoUser: false,
      };
      await syncDashboardFromBackend(sessionUser.role);
      return sessionUser;
    }

    if (!payload.password || payload.password.length < 6) {
      throw new Error('Invalid email or password.');
    }

    const repo = useMockRepository.getState();
    const matchedCustomer = repo.customers.find((c) => c.email.toLowerCase() === normalizedEmail);
    if (matchedCustomer && !payload.role) {
      if (matchedCustomer.status === 'SUSPENDED') {
        throw new Error('Your account is suspended. Please contact customer support.');
      }
      return {
        id: matchedCustomer.id,
        name: matchedCustomer.name,
        email: matchedCustomer.email,
        role: 'CUSTOMER',
        isDemoUser: true,
      };
    }

    const matchedOwner = repo.owners.find((o) => o.email.toLowerCase() === normalizedEmail);
    if (matchedOwner && !payload.role) {
      return {
        id: matchedOwner.id,
        name: matchedOwner.name,
        email: matchedOwner.email,
        role: 'VEHICLE_OWNER',
        isDemoUser: true,
      };
    }

    const matchedStaff = repo.staff.find((s) => s.email.toLowerCase() === normalizedEmail);
    if (matchedStaff && !payload.role) {
      return {
        id: matchedStaff.id,
        name: matchedStaff.name,
        email: matchedStaff.email,
        role: matchedStaff.role,
        isDemoUser: true,
      };
    }

    const matchedRoleDef = Object.values(ROLE_DEFINITIONS).find(
      (r) => r.demoEmail.toLowerCase() === normalizedEmail
    );

    if (!matchedRoleDef && !payload.role) {
      throw new Error('Invalid email or password.');
    }

    const resolvedDef = matchedRoleDef || ROLE_DEFINITIONS[payload.role || 'CUSTOMER'];
    return {
      id: resolvedDef.demoUserId,
      name: resolvedDef.demoName,
      email: normalizedEmail,
      role: resolvedDef.role,
      isDemoUser: true,
    };
  },

  async logout(): Promise<void> {
    setInMemoryAccessToken(null);
    if (!ENV.USE_MOCK_API) {
      try {
        await apiClient.post('/auth/logout');
      } catch {
        // Always clear client session state even if server logout call fails
      }
    }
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
      const endpoint = payload.role === 'VEHICLE_OWNER' ? '/auth/register-owner' : '/auth/register';
      const { data } = await apiClient.post<LoginResponseDto>(endpoint, {
        name: trimmedName,
        email: normalizedEmail,
        phone: trimmedPhone,
        password: payload.password,
        city: trimmedCity,
        businessName: payload.businessName?.trim() || `${trimmedName} Mobility`,
        acceptedTerms: payload.acceptedTerms ?? true,
      });
      const rawUser = data.user ?? data;
      return {
        user: {
          id: String(rawUser.id),
          name: rawUser.name || trimmedName,
          email: rawUser.email || normalizedEmail,
          role: rawUser.role || payload.role,
          isDemoUser: false,
        },
        verificationRequired: false,
      };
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

  async requestPasswordReset(email: string): Promise<{ sent: boolean; message: string; devResetTokenPreview?: string }> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<{ message: string; devResetTokenPreview?: string }>('/auth/forgot-password', { email });
      return { sent: true, message: data.message, devResetTokenPreview: data.devResetTokenPreview };
    }
    return { sent: true, message: `Demo reset link prepared for ${email}.` };
  },

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<{ message: string }>('/auth/reset-password', { token, newPassword });
      return data;
    }
    return { message: 'Demo password updated.' };
  },

  async tryRestoreSession(): Promise<AuthSessionUser | null> {
    if (ENV.USE_MOCK_API) return useAppStore.getState().currentUser;
    try {
      const { data } = await apiClient.post<LoginResponseDto>('/auth/refresh');
      if (data.accessToken) {
        setInMemoryAccessToken(data.accessToken);
      }
      const rawUser = data.user ?? data;
      if (!rawUser?.id || !rawUser.email || !rawUser.role) return null;
      const user: AuthSessionUser = {
        id: String(rawUser.id),
        name: rawUser.name || rawUser.email.split('@')[0],
        email: rawUser.email,
        role: rawUser.role,
        isDemoUser: false,
      };
      useAppStore.getState().loginUser(user, (data as { expiresInSeconds?: number }).expiresInSeconds ? ((data as { expiresInSeconds: number }).expiresInSeconds * 1000) : undefined);
      await syncDashboardFromBackend(user.role);
      return user;
    } catch {
      return null;
    }
  },

  async verifyOtp(otp: string): Promise<{ verified: boolean }> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post('/auth/verify-otp', { otp });
      return data;
    }
    return { verified: otp.trim().length >= 4 };
  },
};
