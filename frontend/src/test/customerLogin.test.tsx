import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ForgotPasswordPage, LoginPage } from '../pages/auth/AuthPages';
import { DemoProtectedRoute, GuestOnlyRoute } from '../routes/RouteGuards';
import { useAppStore } from '../store/appStore';
import { authService } from '../services/authService';

describe('Customer Login, Protected Routes & Session Lifecycle', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    useAppStore.getState().logout();
  });

  it('validates email/password, toggles password visibility, and navigates to forgot password', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Routes>
      </MemoryRouter>
    );

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: /toggle password visibility/i }));
    expect(passwordInput.type).toBe('text');

    await user.type(screen.getByLabelText(/email address/i), 'not-an-email');
    await user.type(passwordInput, '123');
    await user.click(screen.getByRole('button', { name: /sign in \(demo mode\)/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 6 characters/i)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /forgot password\?/i }));
    expect(await screen.findByRole('heading', { name: /forgot password/i })).toBeInTheDocument();
  });

  it('shows invalid credentials error and button loading state on failed login', async () => {
    const user = userEvent.setup();
    let rejectLogin!: (err: Error) => void;
    vi.spyOn(authService, 'login').mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectLogin = reject;
        })
    );

    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email address/i), 'unknown@example.in');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass123');

    const submitBtn = screen.getByRole('button', { name: /sign in \(demo mode\)/i });
    await user.click(submitBtn);

    expect(submitBtn).toBeDisabled();

    rejectLogin(new Error('Invalid email or password.'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    await waitFor(() => {
      expect(submitBtn).not.toBeDisabled();
    });
  });

  it('redirects successful customer login to /customer and never stores passwords/tokens in localStorage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/customer"
            element={
              <DemoProtectedRoute allowedRole="CUSTOMER">
                <div>Customer Portal Home</div>
              </DemoProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email address/i), 'aarav.sharma@example.in');
    await user.type(screen.getByLabelText(/^password$/i), 'CustomerPass@1');
    await user.click(screen.getByRole('button', { name: /sign in \(demo mode\)/i }));

    expect(await screen.findByText('Customer Portal Home')).toBeInTheDocument();

    const persistedSession = localStorage.getItem('drivesphere-ui-session-v1') || '';
    expect(persistedSession).not.toContain('CustomerPass@1');
    expect(persistedSession).not.toContain('accessToken');
  });

  it('prevents authenticated customers from accessing /login and redirects expired sessions to /login', async () => {
    useAppStore.getState().loginAsDemoRole('CUSTOMER');

    const { unmount } = render(
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route path="/customer" element={<div>Customer Portal Home</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Customer Portal Home')).toBeInTheDocument();
    unmount();

    // Simulate expired session timestamp
    useAppStore.setState({ sessionExpiresAt: Date.now() - 1000 });

    render(
      <MemoryRouter initialEntries={['/customer']}>
        <Routes>
          <Route
            path="/customer"
            element={
              <DemoProtectedRoute allowedRole="CUSTOMER">
                <div>Customer Portal Home</div>
              </DemoProtectedRoute>
            }
          />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/your session has expired\. please sign in again to continue\./i)
    ).toBeInTheDocument();
    expect(useAppStore.getState().currentUser).toBeNull();
  });

  it('clears session cleanly on logout', async () => {
    useAppStore.getState().loginAsDemoRole('CUSTOMER');
    await authService.logout();
    useAppStore.getState().logout();

    expect(useAppStore.getState().currentUser).toBeNull();
    expect(useAppStore.getState().sessionExpiresAt).toBeNull();
  });
});
