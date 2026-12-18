import axios from 'axios';
import { ENV } from '../config/env';

/**
 * In-memory access token storage for live Spring Boot JWT authentication.
 * Intentionally kept out of localStorage/sessionStorage to avoid XSS token persistence.
 */
let inMemoryAccessToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setInMemoryAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

/**
 * Centralized Axios client ready for future Spring Boot REST integration.
 * When VITE_USE_MOCK_API is true, service modules route calls to mockRepository
 * instead of firing live HTTP requests.
 */
export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Client-App': 'DriveSphere-Frontend',
  },
});

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url || '');
    const isAuthLoginRequest = requestUrl.includes('/auth/login');

    if (status === 401 && !isAuthLoginRequest) {
      inMemoryAccessToken = null;
      unauthorizedHandler?.();
    }

    const message =
      error?.response?.data?.message ||
      (status === 401 && isAuthLoginRequest ? 'Invalid email or password.' : null) ||
      (status === 401 ? 'Your session has expired. Please sign in again.' : null) ||
      error?.message ||
      'An unexpected network error occurred.';
    return Promise.reject(new Error(message));
  }
);
