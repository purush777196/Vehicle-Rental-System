import { useAppStore } from '../store/appStore';
import { ENV } from '../config/env';
import { useMockRepository } from '../mocks/mockRepository';
import type {
  AuditLog,
  Coupon,
  CustomerProfile,
  StaffMember,
  Vehicle,
  VehicleOwner,
} from '../types/domain';
import { apiClient } from './apiClient';
import { syncDashboardFromBackend, syncPublicCatalogFromBackend } from './backendSync';

export const adminService = {
  async listAuditLogs(): Promise<AuditLog[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<AuditLog[]>('/admin/audit-logs');
      return data;
    }
    return useMockRepository.getState().auditLogs;
  },

  async listCoupons(): Promise<Coupon[]> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.get<Coupon[]>('/admin/coupons');
      return data;
    }
    return useMockRepository.getState().coupons;
  },

  async updateCustomerStatus(id: string, status: 'ACTIVE' | 'SUSPENDED'): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/admin/customers/${id}/status`, { status });
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().updateCustomer(id, { status });
  },

  async updateOwnerStatus(id: string, status: 'ACTIVE' | 'SUSPENDED'): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/admin/owners/${id}/status`, { status });
      await syncDashboardFromBackend();
      return;
    }
    useMockRepository.getState().updateOwner(id, { status });
  },

  async verifyCustomer(
    id: string,
    verificationStatus: 'VERIFIED' | 'REJECTED',
    reason?: string
  ): Promise<CustomerProfile> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<CustomerProfile>(`/admin/customers/${id}/verify`, {
        verificationStatus,
        reason,
      });
      await syncDashboardFromBackend();
      return data;
    }
    const repo = useMockRepository.getState();
    repo.updateCustomer(id, {
      verificationStatus,
      verificationReviewedAt: new Date().toISOString().slice(0, 10),
      verificationRejectionReason: reason,
    });
    const updated = repo.customers.find((c) => c.id === id);
    if (!updated) throw new Error('Customer not found');
    return updated;
  },

  async verifyOwner(
    id: string,
    verificationStatus: 'VERIFIED' | 'REJECTED',
    reason?: string
  ): Promise<VehicleOwner> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<VehicleOwner>(`/admin/owners/${id}/verify`, {
        verificationStatus,
        reason,
      });
      await syncDashboardFromBackend();
      return data;
    }
    const repo = useMockRepository.getState();
    repo.updateOwner(id, {
      verificationStatus,
      verificationRejectionReason: reason,
    });
    const updated = repo.owners.find((o) => o.id === id);
    if (!updated) throw new Error('Owner not found');
    return updated;
  },

  async approveVehicle(
    id: string,
    approvalStatus: 'APPROVED' | 'REJECTED' | 'UNDER_REVIEW',
    reason?: string
  ): Promise<Vehicle> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.patch<Vehicle>(`/admin/vehicles/${id}/approval`, {
        approvalStatus,
        reason,
      });
      await syncPublicCatalogFromBackend();
      await syncDashboardFromBackend();
      return data;
    }
    if (useAppStore.getState().currentUser?.role !== 'SUPER_ADMIN') throw new Error('Administrator access required');
    const repo = useMockRepository.getState();
    const vehicle = repo.vehicles.find(v => v.id === id);
    if (!vehicle) throw new Error('Vehicle not found');
    if (approvalStatus === 'REJECTED' && !reason?.trim()) throw new Error('Enter a rejection reason');
    const updated: Vehicle = {
      ...vehicle, approvalStatus,
      status: approvalStatus === 'APPROVED' ? 'AVAILABLE' : approvalStatus === 'REJECTED' ? 'INACTIVE' : 'PENDING_APPROVAL',
      approvalRejectionReason: approvalStatus === 'REJECTED' ? reason : undefined,
      approvalReviewedAt: approvalStatus === 'UNDER_REVIEW' ? undefined : new Date().toISOString(),
    };
    repo.updateVehicle(id, updated);
    return updated;
  },

  async createCoupon(payload: Omit<Coupon, 'usageCount' | 'active'>): Promise<Coupon> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<Coupon>('/admin/coupons', payload);
      await syncDashboardFromBackend();
      return data;
    }
    const coupon: Coupon = { ...payload, usageCount: 0, active: true };
    useMockRepository.getState().addCoupon(coupon);
    return coupon;
  },

  async toggleCoupon(code: string): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.patch(`/admin/coupons/${code}/toggle`);
      await syncDashboardFromBackend();
      return;
    }
    const repo = useMockRepository.getState();
    const found = repo.coupons.find((c) => c.code === code);
    if (found) repo.toggleCoupon(found.id);
  },

  async updateSetting(key: string, value: string): Promise<void> {
    if (!ENV.USE_MOCK_API) {
      await apiClient.put('/admin/settings', { [key]: value });
      await syncDashboardFromBackend();
      return;
    }
    if (key.toUpperCase() === 'PLATFORM_COMMISSION_PERCENT') {
      useMockRepository.getState().setCommissionRate(Number(value));
    }
  },

  async provisionStaff(payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: StaffMember['role'];
    branchId?: string;
    department?: string;
  }): Promise<StaffMember> {
    if (!ENV.USE_MOCK_API) {
      const { data } = await apiClient.post<StaffMember>('/admin/staff', payload);
      await syncDashboardFromBackend();
      return data;
    }
    const created: StaffMember = {
      id: `stf-${Date.now()}`,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      role: payload.role,
      branchId: payload.branchId || 'br-01',
      branchName: 'Koramangala Hub, Bengaluru',
      department: payload.department || 'Operations',
      joinedDate: new Date().toISOString().slice(0, 10),
      status: 'ACTIVE',
    };
    useMockRepository.setState((s) => ({ staff: [created, ...s.staff] }));
    return created;
  },
};
