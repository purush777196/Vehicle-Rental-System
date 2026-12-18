import { ENV } from '../config/env';
import { ROLE_DEFINITIONS, type UserRole } from '../config/roles';
import type { AuthSessionUser } from '../store/appStore';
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
  role: 'CUSTOMER' | 'VEHICLE_OWNER';
  city: string;
  businessName?: string;
}

export const authService = {
  async login(payload: LoginPayload): Promise<AuthSessionUser> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<AuthSessionUser>('/auth/login', payload);
      return data;
    }
    const matchedRole =
      payload.role ||
      (Object.values(ROLE_DEFINITIONS).find((r) => r.demoEmail.toLowerCase() === payload.email.toLowerCase())?.role ??
        'CUSTOMER');
    const def = ROLE_DEFINITIONS[matchedRole];
    return {
      id: def.demoUserId,
      name: payload.email === def.demoEmail ? def.demoName : payload.email.split('@')[0],
      email: payload.email,
      role: matchedRole,
      isDemoUser: true,
    };
  },

  async register(payload: RegisterPayload): Promise<{ user: AuthSessionUser; verificationRequired: boolean }> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post('/auth/register', payload);
      return data;
    }
    return {
      user: {
        id: `${payload.role === 'VEHICLE_OWNER' ? 'own' : 'cust'}-${Date.now()}`,
        name: payload.name,
        email: payload.email,
        role: payload.role,
        isDemoUser: true,
      },
      verificationRequired: true,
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
