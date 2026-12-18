import axios from 'axios';
import { ENV } from '../config/env';

/**
 * Centralized Axios client ready for future Spring Boot REST integration.
 * When VITE_USE_MOCK_API is true, service modules route calls to mockRepository
 * instead of firing live HTTP requests.
 */
export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'X-Client-App': 'DriveSphere-Frontend',
  },
});

apiClient.interceptors.request.use((config) => {
  // Future Spring Security JWT bearer attachment will occur here via in-memory / HttpOnly cookie auth
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      'An unexpected network error occurred.';
    return Promise.reject(new Error(message));
  }
);
