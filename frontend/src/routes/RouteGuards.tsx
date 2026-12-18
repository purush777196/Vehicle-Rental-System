import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROLE_DEFINITIONS, type UserRole } from '../config/roles';
import { isSessionActive, useAppStore } from '../store/appStore';

/**
 * Route guard for dashboard modules.
 * IMPORTANT: Frontend route guards provide UX routing and session-expiry redirects only.
 * Real authentication & role-based authorization MUST be enforced by Spring Security on the backend.
 */
export const DemoProtectedRoute: React.FC<{ allowedRole: UserRole; children: React.ReactNode }> = ({
  allowedRole,
  children,
}) => {
  const currentUser = useAppStore((s) => s.currentUser);
  const sessionExpiresAt = useAppStore((s) => s.sessionExpiresAt);
  const sessionExpiredReason = useAppStore((s) => s.sessionExpiredReason);
  const expireSession = useAppStore((s) => s.expireSession);
  const location = useLocation();

  const hasExpired = Boolean(
    currentUser && sessionExpiresAt !== null && Date.now() > sessionExpiresAt
  );

  useEffect(() => {
    if (hasExpired) {
      expireSession();
    }
  }, [hasExpired, expireSession]);

  if (!currentUser || hasExpired) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          sessionExpired: hasExpired || sessionExpiredReason === 'EXPIRED',
          from: location.pathname,
        }}
      />
    );
  }

  if (currentUser.role !== allowedRole && currentUser.role !== 'SUPER_ADMIN') {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
};

export const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const currentUser = useAppStore((s) => s.currentUser);
  const sessionExpiresAt = useAppStore((s) => s.sessionExpiresAt);

  if (isSessionActive(currentUser, sessionExpiresAt) && currentUser) {
    return <Navigate to={ROLE_DEFINITIONS[currentUser.role].dashboardPath} replace />;
  }

  return <>{children}</>;
};
