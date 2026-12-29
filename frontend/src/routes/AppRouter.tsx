import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { DemoProtectedRoute, GuestOnlyRoute } from './RouteGuards';
import { Skeleton } from '../components/ui/Skeleton';

// Public Pages
import { HomePage } from '../pages/public/HomePage';
import { VehicleListingPage } from '../pages/public/VehicleListingPage';
import { VehicleDetailsPage } from '../pages/public/VehicleDetailsPage';
import { CompareVehiclesPage } from '../pages/public/CompareVehiclesPage';
import {
  AboutPage,
  BecomeOwnerPage,
  ContactPage,
  FaqPage,
  HelpCenterPage,
  HowItWorksPage,
  LegalPage,
  NotFoundPage,
  OffersPage,
  PackagesPage,
  UnauthorizedPage,
} from '../pages/public/InfoPages';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from '../pages/auth/AuthPages';

// Lazy-loaded Dashboard Modules
const CustomerOverviewPage = lazy(() => import('../dashboards/customer/CustomerOverviewPage').then((m) => ({ default: m.CustomerOverviewPage })));
const CustomerBookingWizardPage = lazy(() => import('../dashboards/customer/CustomerBookingWizardPage').then((m) => ({ default: m.CustomerBookingWizardPage })));
const CustomerBookingsPage = lazy(() => import('../dashboards/customer/CustomerBookingsPage').then((m) => ({ default: m.CustomerBookingsPage })));
const CustomerBrowsePage = lazy(() => import('../dashboards/customer/CustomerExtraPages').then((m) => ({ default: m.CustomerBrowsePage })));
const CustomerFavoritesPage = lazy(() => import('../dashboards/customer/CustomerExtraPages').then((m) => ({ default: m.CustomerFavoritesPage })));
const CustomerPaymentsPage = lazy(() => import('../dashboards/customer/CustomerExtraPages').then((m) => ({ default: m.CustomerPaymentsPage })));
const CustomerInvoicesSection = lazy(() => import('../dashboards/customer/CustomerInvoicesSection').then((m) => ({ default: m.CustomerInvoicesSection })));
const CustomerReviewsSection = lazy(() => import('../dashboards/customer/CustomerReviewsSection').then((m) => ({ default: m.CustomerReviewsSection })));
const CustomerSupportPage = lazy(() => import('../dashboards/customer/CustomerExtraPages').then((m) => ({ default: m.CustomerSupportPage })));
const CustomerProfilePage = lazy(() => import('../dashboards/customer/CustomerExtraPages').then((m) => ({ default: m.CustomerProfilePage })));
const CustomerNotificationsPage = lazy(() => import('../dashboards/customer/CustomerNotificationsPage').then((m) => ({ default: m.CustomerNotificationsPage })));
const CustomerNotificationPreferencesPage = lazy(() => import('../dashboards/customer/CustomerNotificationPreferencesPage').then((m) => ({ default: m.CustomerNotificationPreferencesPage })));
const CustomerOffersPage = lazy(() => import('../dashboards/customer/CustomerOffersPage').then((m) => ({ default: m.CustomerOffersPage })));
const CustomerLoyaltyPage = lazy(() => import('../dashboards/customer/CustomerLoyaltyPage').then((m) => ({ default: m.CustomerLoyaltyPage })));
const CustomerAddressesPage = lazy(() => import('../dashboards/customer/CustomerAddressesPage').then((m) => ({ default: m.CustomerAddressesPage })));
const CustomerAnalyticsPage = lazy(() => import('../dashboards/customer/CustomerAnalyticsPage').then((m) => ({ default: m.CustomerAnalyticsPage })));

const OwnerOverviewPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerOverviewPage })));
const OwnerVehiclesPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVehiclesPage })));
const OwnerPricingPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerPricingPage })));
const OwnerBookingsPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerBookingsPage })));
const OwnerEarningsPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerEarningsPage })));
const OwnerProfilePage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerProfilePage })));
const OwnerOnboardingPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerOnboardingPage })));
const OwnerDocumentsPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerDocumentsPage })));
const OwnerVerificationStatusPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVerificationStatusPage })));
const OwnerVehicleCreatePage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVehicleCreatePage })));
const OwnerVehicleEditPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVehicleEditPage })));
const OwnerVehicleImagesPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVehicleImagesPage })));
const OwnerVehicleDocumentsPage = lazy(() => import('../dashboards/owner/OwnerVehicleDocumentsPage').then(m => ({ default: m.OwnerVehicleDocumentsPage })));
const OwnerVehicleInsurancePage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVehicleInsurancePage })));
const OwnerVehicleApprovalPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVehicleApprovalPage })));
const OwnerListingPreviewPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerListingPreviewPage })));
const OwnerVehicleRatesPage = lazy(() => import('../dashboards/owner/OwnerPages').then((m) => ({ default: m.OwnerVehicleRatesPage })));

const FleetOverviewPage = lazy(() => import('../dashboards/fleet/FleetPages').then((m) => ({ default: m.FleetOverviewPage })));
const FleetInventoryPage = lazy(() => import('../dashboards/fleet/FleetPages').then((m) => ({ default: m.FleetInventoryPage })));
const FleetBranchesTransfersPage = lazy(() => import('../dashboards/fleet/FleetPages').then((m) => ({ default: m.FleetBranchesTransfersPage })));
const FleetTelemetryCompliancePage = lazy(() => import('../dashboards/fleet/FleetPages').then((m) => ({ default: m.FleetTelemetryCompliancePage })));

const BookingManagerOverviewPage = lazy(() => import('../dashboards/booking/BookingManagerPages').then((m) => ({ default: m.BookingManagerOverviewPage })));
const BookingReservationsPage = lazy(() => import('../dashboards/booking/BookingManagerPages').then((m) => ({ default: m.BookingReservationsPage })));
const BookingScheduleWaitlistPage = lazy(() => import('../dashboards/booking/BookingManagerPages').then((m) => ({ default: m.BookingScheduleWaitlistPage })));
const BookingManualCreatePage = lazy(() => import('../dashboards/booking/BookingManagerPages').then((m) => ({ default: m.BookingManualCreatePage })));

const OperationsOverviewPage = lazy(() => import('../dashboards/operations/OperationsPages').then((m) => ({ default: m.OperationsOverviewPage })));
const OperationsPickupsPage = lazy(() => import('../dashboards/operations/OperationsPages').then((m) => ({ default: m.OperationsPickupsPage })));
const OperationsReturnsPage = lazy(() => import('../dashboards/operations/OperationsPages').then((m) => ({ default: m.OperationsReturnsPage })));
const OperationsVerificationPage = lazy(() => import('../dashboards/operations/OperationsPages').then((m) => ({ default: m.OperationsVerificationPage })));
const OperationsHistoryPage = lazy(() => import('../dashboards/operations/OperationsPages').then((m) => ({ default: m.OperationsHistoryPage })));

const MaintenanceOverviewPage = lazy(() => import('../dashboards/maintenance/MaintenancePages').then((m) => ({ default: m.MaintenanceOverviewPage })));
const MaintenanceJobsPage = lazy(() => import('../dashboards/maintenance/MaintenancePages').then((m) => ({ default: m.MaintenanceJobsPage })));
const MaintenancePartsPage = lazy(() => import('../dashboards/maintenance/MaintenancePages').then((m) => ({ default: m.MaintenancePartsPage })));
const MaintenanceHealthPage = lazy(() => import('../dashboards/maintenance/MaintenancePages').then((m) => ({ default: m.MaintenanceHealthPage })));

const FinanceOverviewPage = lazy(() => import('../dashboards/finance/FinancePages').then((m) => ({ default: m.FinanceOverviewPage })));
const FinanceTransactionsPage = lazy(() => import('../dashboards/finance/FinancePages').then((m) => ({ default: m.FinanceTransactionsPage })));
const FinanceRefundsDepositsPage = lazy(() => import('../dashboards/finance/FinancePages').then((m) => ({ default: m.FinanceRefundsDepositsPage })));
const FinancePayoutsPage = lazy(() => import('../dashboards/finance/FinancePages').then((m) => ({ default: m.FinancePayoutsPage })));
const FinanceReportsPage = lazy(() => import('../dashboards/finance/FinancePages').then((m) => ({ default: m.FinanceReportsPage })));

const SupportOverviewPage = lazy(() => import('../dashboards/support/SupportPages').then((m) => ({ default: m.SupportOverviewPage })));
const SupportTicketsPage = lazy(() => import('../dashboards/support/SupportPages').then((m) => ({ default: m.SupportTicketsPage })));
const SupportDisputesPage = lazy(() => import('../dashboards/support/SupportPages').then((m) => ({ default: m.SupportDisputesPage })));
const SupportRoadsidePage = lazy(() => import('../dashboards/support/SupportPages').then((m) => ({ default: m.SupportRoadsidePage })));
const SupportKnowledgeBasePage = lazy(() => import('../dashboards/support/SupportPages').then((m) => ({ default: m.SupportKnowledgeBasePage })));

const AnalyticsOverviewPage = lazy(() => import('../dashboards/analytics/AnalyticsPages').then((m) => ({ default: m.AnalyticsOverviewPage })));
const AnalyticsForecastingPage = lazy(() => import('../dashboards/analytics/AnalyticsPages').then((m) => ({ default: m.AnalyticsForecastingPage })));
const AnalyticsPerformancePage = lazy(() => import('../dashboards/analytics/AnalyticsPages').then((m) => ({ default: m.AnalyticsPerformancePage })));
const AnalyticsCustomersPage = lazy(() => import('../dashboards/analytics/AnalyticsPages').then((m) => ({ default: m.AnalyticsCustomersPage })));
const AnalyticsReportsPage = lazy(() => import('../dashboards/analytics/AnalyticsPages').then((m) => ({ default: m.AnalyticsReportsPage })));

const AdminOverviewPage = lazy(() => import('../dashboards/admin/AdminPages').then((m) => ({ default: m.AdminOverviewPage })));
const AdminUsersPage = lazy(() => import('../dashboards/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage })));
const AdminVerificationsPage = lazy(() => import('../dashboards/admin/AdminPages').then((m) => ({ default: m.AdminVerificationsPage })));
const AdminOversightPage = lazy(() => import('../dashboards/admin/AdminPages').then((m) => ({ default: m.AdminOversightPage })));
const AdminPromotionsPage = lazy(() => import('../dashboards/admin/AdminPages').then((m) => ({ default: m.AdminPromotionsPage })));
const AdminSettingsPage = lazy(() => import('../dashboards/admin/AdminPages').then((m) => ({ default: m.AdminSettingsPage })));

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const PageLoader: React.FC = () => (
  <div className="p-6 space-y-4">
    <Skeleton className="h-10 w-64" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
      <Skeleton className="h-32" />
    </div>
    <Skeleton className="h-64" />
  </div>
);

export const AppRoutes: React.FC = () => (
  <Suspense fallback={<PageLoader />}>
    <Routes>
      {/* Public Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/vehicles" element={<VehicleListingPage />} />
        <Route path="/vehicles/:id" element={<VehicleDetailsPage />} />
        <Route path="/compare" element={<CompareVehiclesPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/become-owner" element={<BecomeOwnerPage />} />
        <Route path="/packages" element={<PackagesPage />} />
        <Route path="/offers" element={<OffersPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/help" element={<HelpCenterPage />} />
        <Route
          path="/terms"
          element={
            <LegalPage
              title="Terms and Conditions"
              sections={[
                { heading: '1. Eligibility & Driving Licence', body: 'Renters must be 21+ years old and hold a valid Indian Driving Licence verified at pickup.' },
                { heading: '2. Security Deposit & Tolls', body: 'Refundable deposits are held against late fees, traffic challans, and post-rental damage assessments.' },
                { heading: '3. Demo Phase Disclaimer', body: 'This frontend runs in demo mode; production legal enforcement & payments require the Spring Boot backend.' },
              ]}
            />
          }
        />
        <Route
          path="/privacy"
          element={
            <LegalPage
              title="Privacy Policy"
              sections={[
                { heading: '1. Data Collection', body: 'DriveSphere collects only necessary booking and KYC verification fields. No real payment card numbers or sensitive tokens are stored in browser localStorage.' },
                { heading: '2. Security Controls', body: 'Production access controls and encryption at rest will be managed by Spring Security & PostgreSQL.' },
              ]}
            />
          }
        />
        <Route
          path="/cancellation-policy"
          element={
            <LegalPage
              title="Cancellation & Refund Policy"
              sections={[
                { heading: 'Free Cancellation (>24 hrs)', body: '100% refund of rental charges when cancelled more than 24 hours before pickup.' },
                { heading: 'Late Cancellation (<24 hrs)', body: '20% cancellation fee applies within 24 hours of scheduled pickup.' },
                { heading: 'No-Show', body: '50% of booking fee is retained if the customer fails to arrive within the 2-hour pickup window.' },
              ]}
            />
          }
        />
        <Route
          path="/login"
          element={
            <GuestOnlyRoute>
              <LoginPage />
            </GuestOnlyRoute>
          }
        />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/403" element={<UnauthorizedPage />} />
      </Route>

      {/* Dashboard 1: Customer */}
      <Route
        path="/customer"
        element={
          <DemoProtectedRoute allowedRole="CUSTOMER">
            <DashboardLayout role="CUSTOMER" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<CustomerOverviewPage />} />
        <Route path="browse" element={<CustomerBrowsePage />} />
        <Route path="book" element={<CustomerBookingWizardPage />} />
        <Route path="bookings" element={<CustomerBookingsPage />} />
        <Route path="favorites" element={<CustomerFavoritesPage />} />
        <Route path="payments" element={<CustomerPaymentsPage />} />
        <Route path="analytics" element={<CustomerAnalyticsPage />} />
        <Route path="offers" element={<CustomerOffersPage />} />
        <Route path="loyalty" element={<CustomerLoyaltyPage />} />
        <Route path="addresses" element={<CustomerAddressesPage />} />
        <Route path="invoices" element={<CustomerInvoicesSection />} />
        <Route path="reviews" element={<CustomerReviewsSection />} />
        <Route path="notifications" element={<CustomerNotificationsPage />} />
        <Route path="notification-preferences" element={<CustomerNotificationPreferencesPage />} />
        <Route path="support" element={<CustomerSupportPage />} />
        <Route path="profile" element={<CustomerProfilePage />} />
      </Route>

      {/* Dashboard 2: Vehicle Owner */}
      <Route
        path="/owner"
        element={
          <DemoProtectedRoute allowedRole="VEHICLE_OWNER">
            <DashboardLayout role="VEHICLE_OWNER" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<OwnerOverviewPage />} />
        <Route path="vehicles" element={<OwnerVehiclesPage />} />
        <Route path="vehicles/new" element={<OwnerVehicleCreatePage />} />
        <Route path="vehicles/:vehicleId/edit" element={<OwnerVehicleEditPage />} />
        <Route path="vehicles/:vehicleId/images" element={<OwnerVehicleImagesPage />} />
        <Route path="vehicles/:vehicleId/documents" element={<OwnerVehicleDocumentsPage />} />
        <Route path="vehicles/:vehicleId/insurance" element={<OwnerVehicleInsurancePage />} />
        <Route path="vehicles/:vehicleId/approval" element={<OwnerVehicleApprovalPage />} />
        <Route path="vehicles/:vehicleId/preview" element={<OwnerListingPreviewPage />} />
        <Route path="vehicles/:vehicleId/rates" element={<OwnerVehicleRatesPage />} />
        <Route path="pricing" element={<OwnerPricingPage />} />
        <Route path="bookings" element={<OwnerBookingsPage />} />
        <Route path="earnings" element={<OwnerEarningsPage />} />
        <Route path="profile" element={<OwnerProfilePage />} />
        <Route path="onboarding" element={<OwnerOnboardingPage />} />
        <Route path="documents" element={<OwnerDocumentsPage />} />
        <Route path="verification" element={<OwnerVerificationStatusPage />} />
      </Route>

      {/* Dashboard 3: Fleet Manager */}
      <Route
        path="/fleet"
        element={
          <DemoProtectedRoute allowedRole="FLEET_MANAGER">
            <DashboardLayout role="FLEET_MANAGER" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<FleetOverviewPage />} />
        <Route path="inventory" element={<FleetInventoryPage />} />
        <Route path="branches" element={<FleetBranchesTransfersPage />} />
        <Route path="telemetry" element={<FleetTelemetryCompliancePage />} />
        <Route path="compliance" element={<FleetTelemetryCompliancePage />} />
        <Route path="reports" element={<FleetOverviewPage />} />
      </Route>

      {/* Dashboard 4: Booking Manager */}
      <Route
        path="/booking-manager"
        element={
          <DemoProtectedRoute allowedRole="BOOKING_MANAGER">
            <DashboardLayout role="BOOKING_MANAGER" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<BookingManagerOverviewPage />} />
        <Route path="reservations" element={<BookingReservationsPage />} />
        <Route path="schedule" element={<BookingScheduleWaitlistPage />} />
        <Route path="requests" element={<BookingScheduleWaitlistPage />} />
        <Route path="create" element={<BookingManualCreatePage />} />
        <Route path="reports" element={<BookingManagerOverviewPage />} />
      </Route>

      {/* Dashboard 5: Operations */}
      <Route
        path="/operations"
        element={
          <DemoProtectedRoute allowedRole="OPERATIONS_STAFF">
            <DashboardLayout role="OPERATIONS_STAFF" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<OperationsOverviewPage />} />
        <Route path="pickups" element={<OperationsPickupsPage />} />
        <Route path="returns" element={<OperationsReturnsPage />} />
        <Route path="verification" element={<OperationsVerificationPage />} />
        <Route path="history" element={<OperationsHistoryPage />} />
      </Route>

      {/* Dashboard 6: Maintenance */}
      <Route
        path="/maintenance"
        element={
          <DemoProtectedRoute allowedRole="MAINTENANCE_MANAGER">
            <DashboardLayout role="MAINTENANCE_MANAGER" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<MaintenanceOverviewPage />} />
        <Route path="jobs" element={<MaintenanceJobsPage />} />
        <Route path="calendar" element={<MaintenanceOverviewPage />} />
        <Route path="parts" element={<MaintenancePartsPage />} />
        <Route path="health" element={<MaintenanceHealthPage />} />
      </Route>

      {/* Dashboard 7: Finance */}
      <Route
        path="/finance"
        element={
          <DemoProtectedRoute allowedRole="FINANCE_MANAGER">
            <DashboardLayout role="FINANCE_MANAGER" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<FinanceOverviewPage />} />
        <Route path="transactions" element={<FinanceTransactionsPage />} />
        <Route path="refunds" element={<FinanceRefundsDepositsPage />} />
        <Route path="payouts" element={<FinancePayoutsPage />} />
        <Route path="reports" element={<FinanceReportsPage />} />
      </Route>

      {/* Dashboard 8: Support */}
      <Route
        path="/support"
        element={
          <DemoProtectedRoute allowedRole="CUSTOMER_SUPPORT">
            <DashboardLayout role="CUSTOMER_SUPPORT" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<SupportOverviewPage />} />
        <Route path="tickets" element={<SupportTicketsPage />} />
        <Route path="disputes" element={<SupportDisputesPage />} />
        <Route path="roadside" element={<SupportRoadsidePage />} />
        <Route path="knowledge-base" element={<SupportKnowledgeBasePage />} />
      </Route>

      {/* Dashboard 9: Analytics */}
      <Route
        path="/analytics"
        element={
          <DemoProtectedRoute allowedRole="ANALYTICS_MANAGER">
            <DashboardLayout role="ANALYTICS_MANAGER" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<AnalyticsOverviewPage />} />
        <Route path="forecasting" element={<AnalyticsForecastingPage />} />
        <Route path="performance" element={<AnalyticsPerformancePage />} />
        <Route path="customers" element={<AnalyticsCustomersPage />} />
        <Route path="reports" element={<AnalyticsReportsPage />} />
      </Route>

      {/* Dashboard 10: Super Admin */}
      <Route
        path="/admin"
        element={
          <DemoProtectedRoute allowedRole="SUPER_ADMIN">
            <DashboardLayout role="SUPER_ADMIN" />
          </DemoProtectedRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="verifications" element={<AdminVerificationsPage />} />
        <Route path="oversight" element={<AdminOversightPage />} />
        <Route path="promotions" element={<AdminPromotionsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      <Route path="/404" element={<NotFoundPage />} />
      <Route path="*" element={<Navigate to="/404" replace />} />
    </Routes>
  </Suspense>
);

export const AppRouter: React.FC = () => (
  <BrowserRouter>
    <ScrollToTop />
    <AppRoutes />
  </BrowserRouter>
);
