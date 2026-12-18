import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPage, RegisterPage } from '../pages/auth/AuthPages';
import { useMockRepository } from '../mocks/mockRepository';
import { useAppStore } from '../store/appStore';
import { authService } from '../services/authService';
import { toast } from 'sonner';

describe('Customer Registration (RegisterPage & authService)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useMockRepository.getState().resetDemoData();
    useAppStore.getState().logout();
  });

  it('validates password confirmation, strength indicator, show/hide toggles, and terms acceptance', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>
    );

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    const confirmInput = screen.getByLabelText(/^confirm password$/i) as HTMLInputElement;

    expect(passwordInput.type).toBe('password');
    expect(confirmInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: /toggle password visibility/i }));
    await user.click(screen.getByRole('button', { name: /toggle confirm password visibility/i }));
    expect(passwordInput.type).toBe('text');
    expect(confirmInput.type).toBe('text');

    await user.type(passwordInput, 'weak');
    expect(screen.getByText('Weak')).toBeInTheDocument();

    await user.clear(passwordInput);
    await user.type(passwordInput, 'StrongPass@1');
    expect(screen.getByText('Strong')).toBeInTheDocument();

    await user.type(confirmInput, 'DifferentPass@1');
    await user.type(screen.getByLabelText(/full name/i), 'Neha Kulkarni');
    await user.type(screen.getByLabelText(/email address/i), 'neha.kulkarni@example.in');
    await user.type(screen.getByLabelText(/mobile number/i), '+91 9876543210');

    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(screen.getByText(/you must accept the terms and conditions/i)).toBeInTheDocument();
  });

  it('detects duplicate email addresses and prevents registration', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Aarav Duplicate');
    const emailInput = screen.getByLabelText(/email address/i);
    await user.type(emailInput, 'aarav.sharma@example.in');
    await user.tab();

    expect(await screen.findByText(/an account with this email address already exists/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/mobile number/i), '+91 9876543210');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass@1');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'StrongPass@1');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getAllByText(/an account with this email address already exists/i).length).toBeGreaterThanOrEqual(1);
  });

  it('registers a new customer, never persists plaintext password, notifies, and redirects to /login', async () => {
    const user = userEvent.setup();
    const successSpy = vi.spyOn(toast, 'success');
    const registerSpy = vi.spyOn(authService, 'register');

    render(
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Rhea Deshmukh');
    await user.type(screen.getByLabelText(/email address/i), 'rhea.deshmukh@example.in');
    await user.type(screen.getByLabelText(/mobile number/i), '+91 9812345678');
    await user.type(screen.getByLabelText(/^password$/i), 'SecureRide@2026');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'SecureRide@2026');
    await user.click(screen.getByRole('checkbox'));

    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/sign in to drivesphere/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/rhea\.deshmukh@example\.in/i)).toBeInTheDocument();
    expect(successSpy).toHaveBeenCalledWith(expect.stringMatching(/registration successful/i));

    const storedCustomer = useMockRepository
      .getState()
      .customers.find((c) => c.email === 'rhea.deshmukh@example.in');
    expect(storedCustomer).toBeDefined();
    expect(storedCustomer?.name).toBe('Rhea Deshmukh');
    expect('password' in (storedCustomer as unknown as Record<string, unknown>)).toBe(false);
  });
});
