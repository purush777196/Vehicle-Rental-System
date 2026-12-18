import React from 'react';
import { Navigate } from 'react-router-dom';
import type { UserRole } from '../config/roles';
import { useAppStore } from '../store/appStore';

/**
 * Demo-mode route guard.
 * IMPORTANT: Frontend route guards provide UX routing only and are NOT a security boundary.
 * Real authentication & role-based authorization MUST be enforced by Spring Security on the backend.
 */
export const DemoProtectedRoute: React.FC<{ allowedRole: UserRole; children: React.ReactNode }> = ({
  allowedRole,
  children,
}) => {
  const currentUser = useAppStore((s) => s.currentUser);
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (currentUser.role !== allowedRole && currentUser.role !== 'SUPER_ADMIN') {
    return <Navigate to="/unauthorized" replace />;
  }
  return <>{children}</>;
};
