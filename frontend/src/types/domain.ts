export type VehicleCategory =
  | 'CAR'
  | 'BIKE'
  | 'SCOOTER'
  | 'SUV'
  | 'LUXURY'
  | 'ELECTRIC'
  | 'EV'
  | 'VAN'
  | 'COMMERCIAL'
  | 'PICKUP';

export type FuelType = 'PETROL' | 'DIESEL' | 'ELECTRIC' | 'CNG' | 'HYBRID';
export type TransmissionType = 'MANUAL' | 'AUTOMATIC' | 'CVT';

export type VehicleStatus =
  | 'AVAILABLE'
  | 'RENTED'
  | 'RESERVED'
  | 'MAINTENANCE'
  | 'INACTIVE'
  | 'PENDING_APPROVAL';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'READY_FOR_PICKUP'
  | 'ACTIVE'
  | 'RETURN_PENDING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'NO_SHOW';

export type VerificationStatus = 'VERIFIED' | 'PENDING' | 'REJECTED' | 'NOT_SUBMITTED' | 'EXPIRED';

export type LicenceCategory = 'LMV' | 'MCWG' | 'MCWOG' | 'LMV_MCWG' | 'TRANSPORT';

export type PaymentStatus = 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED' | 'PARTIAL_REFUND';

export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'EMERGENCY';
export type MaintenancePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'PENDING_CUSTOMER' | 'ESCALATED' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketCategory =
  | 'BOOKING'
  | 'PAYMENT'
  | 'VEHICLE'
  | 'REFUND'
  | 'CANCELLATION'
  | 'OTHER'
  | 'REFUND_DISPUTE'
  | 'DAMAGE_DISPUTE'
  | 'ROADSIDE_ASSISTANCE'
  | 'GENERAL';

export interface CustomerTicketCreatePayload {
  subject: string;
  description: string;
  category: 'BOOKING' | 'PAYMENT' | 'VEHICLE' | 'REFUND' | 'CANCELLATION' | 'OTHER';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  bookingRef?: string;
}

export interface Branch {
  id: string;
  name: string;
  city: string;
  state: string;
  address: string;
  phone: string;
  openingHours: string;
  managerName: string;
  capacity: number;
  activeVehicles: number;
  coordinates: { lat: number; lng: number };
}

export interface VehiclePricing {
  hourlyRate: number;
  dailyRate: number;
  weeklyRate: number;
  monthlyRate: number;
  weekendMultiplier: number;
  seasonalMultiplier: number;
  securityDeposit: number;
  discountPercent?: number;
  minRentalHours?: number;
  maxRentalDays?: number;
  extraKmRate?: number;
  includedKmPerDay?: number;
}

export interface Vehicle {
  id: string;
  name: string;
  brand: string;
  model: string;
  year: number;
  category: VehicleCategory;
  fuelType: FuelType;
  transmission: TransmissionType;
  seatingCapacity: number;
  registrationNumber: string;
  registrationDate?: string;
  registrationState?: string;
  registrationAuthority?: string;
  chassisNumber: string;
  color: string;
  engineCapacityCc?: number | null;
  luggageCapacityLitres?: number | null;
  mileageKmpl: number;
  odometerKm: number;
  fuelLevelPercent: number;
  branchId: string;
  city: string;
  locationName: string;
  ownerId: string;
  ownerName: string;
  status: VehicleStatus;
  approvalStatus: 'APPROVED' | 'PENDING' | 'UNDER_REVIEW' | 'REJECTED';
  approvalSubmittedAt?: string;
  approvalReviewedAt?: string;
  approvalRejectionReason?: string;
  rating: number;
  reviewCount: number;
  totalTrips: number;
  images: string[];
  features: string[];
  pricing: VehiclePricing;
  insuranceProvider: string;
  insurancePolicyNumber: string;
  insuranceStartDate?: string;
  insuranceExpiry: string;
  insuranceDocumentName?: string;
  registrationExpiry: string;
  lastServiceDate: string;
  nextServiceDueKm: number;
  blockedDates: string[];
  isFeatured?: boolean;
  isRecommended?: boolean;
  archived?: boolean;
  healthScore: number;
  description: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  city: string;
  state: string;
  pinCode: string;
  address: string;
  drivingLicenceNumber: string;
  drivingLicenceIssueDate?: string;
  drivingLicenceExpiry: string;
  drivingLicenceCategory?: LicenceCategory;
  licencePreviewLabel: string;
  licenceBackLabel?: string;
  verificationStatus: VerificationStatus;
  verificationSubmittedAt?: string;
  verificationReviewedAt?: string;
  verificationRejectionReason?: string;
  licenceRejectionReason?: string;
  licenceSubmittedAt?: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  joinedDate: string;
  totalBookings: number;
  totalSpend: number;
  loyaltyTier: LoyaltyTier;
  status: 'ACTIVE' | 'SUSPENDED';
  savedPaymentMasks: string[];
  notificationPreferences?: CustomerNotificationPreferences;
}

export type AddressLabel = 'HOME' | 'WORK' | 'OTHER';

export interface SavedAddress {
  id: string;
  customerId: string;
  label: AddressLabel;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  landmark?: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedAddressPayload {
  label: AddressLabel;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  landmark?: string;
  isDefault?: boolean;
}

export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
export type LoyaltyTransactionType = 'EARNED' | 'REDEEMED' | 'BONUS' | 'EXPIRED';

export interface LoyaltyTransaction {
  id: string;
  customerId: string;
  type: LoyaltyTransactionType;
  points: number;
  title: string;
  description: string;
  bookingId?: string;
  bookingRef?: string;
  rewardId?: string;
  createdAt: string;
}

export interface LoyaltyReward {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  discountType: 'FLAT' | 'PERCENT';
  discountValue: number;
  maxDiscount: number;
  minBookingAmount: number;
  minTier: LoyaltyTier;
  badge: string;
  active: boolean;
}

export interface RedeemedRewardVoucher {
  id: string;
  rewardId: string;
  rewardTitle: string;
  customerId: string;
  voucherCode: string;
  pointsSpent: number;
  discountType: 'FLAT' | 'PERCENT';
  discountValue: number;
  maxDiscount: number;
  minBookingAmount: number;
  status: 'AVAILABLE' | 'USED';
  redeemedAt: string;
  usedBookingId?: string;
  usedBookingRef?: string;
  usedAt?: string;
}

export interface CustomerNotificationPreferences {
  emailEnabled: boolean;
  smsEnabled: boolean;
  inAppEnabled: boolean;
  categories: {
    bookingUpdates: boolean;
    paymentUpdates: boolean;
    cancellationUpdates: boolean;
    reschedulingUpdates: boolean;
    extensionUpdates: boolean;
    vehicleReminders: boolean;
    promotionalOffers: boolean;
  };
  updatedAt?: string;
}

export interface CustomerProfileUpdatePayload {
  name: string;
  phone: string;
  dateOfBirth: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
}

export interface DrivingLicenceSubmitPayload {
  licenceNumber: string;
  issueDate: string;
  expiryDate: string;
  category: LicenceCategory;
  frontFile: File;
  backFile: File;
}

export type OwnerOnboardingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';

export interface OwnerOnboardingDocument {
  id: string;
  label: string;
  required: boolean;
  checked: boolean;
  fileName?: string;
}

export interface OwnerOnboardingDraft {
  currentStep: number;
  status: OwnerOnboardingStatus;
  submittedAt?: string;
  name: string;
  email: string;
  phone: string;
  businessName: string;
  businessRegistrationNumber: string;
  gstNumber: string;
  businessAddress: string;
  city: string;
  state: string;
  pinCode: string;
  documents: OwnerOnboardingDocument[];
  declarationAccepted: boolean;
}

export type OwnerDocumentCategory = 'IDENTITY' | 'BUSINESS';
export type OwnerDocumentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface OwnerDocumentRecord {
  id: string;
  category: OwnerDocumentCategory;
  documentType: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
  status: OwnerDocumentStatus;
  rejectionReason?: string;
}

export interface VehicleOwner {
  id: string;
  name: string;
  businessName: string;
  email: string;
  phone: string;
  profileImage?: string;
  businessRegistrationNumber?: string;
  businessAddress?: string;
  city: string;
  state?: string;
  pinCode?: string;
  gstNumber: string;
  panMasked: string;
  verificationStatus: VerificationStatus | 'UNDER_REVIEW';
  verificationSubmittedAt?: string;
  verificationReviewedAt?: string;
  verificationRejectionReason?: string;
  commissionRatePercent: number;
  totalEarnings: number;
  pendingPayout: number;
  rating: number;
  vehicleCount: number;
  acceptanceRate: number;
  joinedDate: string;
  status: 'ACTIVE' | 'SUSPENDED';
  bankAccountMasked: string;
  onboarding?: OwnerOnboardingDraft;
  documents?: OwnerDocumentRecord[];
}

export interface OwnerProfileUpdatePayload {
  name: string;
  email: string;
  phone: string;
  profileImage?: string;
  businessName: string;
  businessRegistrationNumber: string;
  businessAddress: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role:
    | 'FLEET_MANAGER'
    | 'BOOKING_MANAGER'
    | 'OPERATIONS_STAFF'
    | 'MAINTENANCE_MANAGER'
    | 'FINANCE_MANAGER'
    | 'CUSTOMER_SUPPORT'
    | 'ANALYTICS_MANAGER'
    | 'SUPER_ADMIN';
  branchId: string;
  branchName: string;
  department: string;
  joinedDate: string;
  status: 'ACTIVE' | 'ON_LEAVE' | 'SUSPENDED';
}

export interface BookingAddon {
  id: string;
  name: string;
  dailyPrice: number;
  description: string;
  eligibleCategories?: VehicleCategory[];
  available?: boolean;
  maxQuantity?: number;
  incompatibleWith?: string[];
}

export interface InsurancePlan {
  id: 'BASIC' | 'STANDARD' | 'ZERO_DEP';
  tierLabel?: 'Basic' | 'Standard' | 'Premium';
  name: string;
  dailyPrice: number;
  coverageLimit: string;
  deductible: number;
  description: string;
  exclusions?: string[];
}

export interface BookingStatusEvent {
  status: BookingStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export type RescheduleRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface BookingExtensionRecord {
  id: string;
  originalReturnDate: string;
  requestedReturnDate: string;
  additionalHours: number;
  additionalDurationLabel: string;
  originalTotalAmount: number;
  additionalAmount: number;
  revisedTotalAmount: number;
  reason: string;
  status: RescheduleRequestStatus;
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
}

export interface BookingRescheduleRecord {
  id: string;
  requestedPickupDate: string;
  requestedReturnDate: string;
  originalPickupDate: string;
  originalReturnDate: string;
  originalTotalAmount: number;
  revisedTotalAmount: number;
  priceDifference: number;
  reason: string;
  status: RescheduleRequestStatus;
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
}

export interface Booking {
  id: string;
  referenceCode: string;
  vehicleId: string;
  vehicleName: string;
  vehicleCategory: VehicleCategory;
  vehicleRegistration: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  ownerId: string;
  branchId: string;
  pickupLocation: string;
  returnLocation: string;
  pickupAddress?: string;
  returnAddress?: string;
  pickupAddressLabel?: AddressLabel;
  returnAddressLabel?: AddressLabel;
  pickupDate: string;
  returnDate: string;
  durationType: 'HOURLY' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  durationUnits: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  addons: string[];
  addonQuantities?: Record<string, number>;
  additionalDriver?: boolean;
  additionalDriverName?: string;
  insurancePlan: 'BASIC' | 'STANDARD' | 'ZERO_DEP';
  baseAmount: number;
  addonsAmount: number;
  insuranceAmount: number;
  discountAmount: number;
  taxAmount: number;
  securityDeposit: number;
  lateFeeAmount: number;
  damageChargeAmount: number;
  totalAmount: number;
  couponCode?: string;
  rewardVoucherCode?: string;
  cancellationReason?: string;
  cancellationRemarks?: string;
  cancelledAt?: string;
  cancellationFeeAmount?: number;
  refundAmount?: number;
  extensionRequestedTo?: string;
  extensionStatus?: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  extensionRequest?: BookingExtensionRecord | null;
  extensionHistory?: BookingExtensionRecord[];
  rescheduleRequest?: BookingRescheduleRecord | null;
  rescheduleHistory?: BookingRescheduleRecord[];
  createdAt: string;
  otpCode: string;
  waitlisted?: boolean;
  timeline: BookingStatusEvent[];
  notes?: string;
}

export interface PaymentTransaction {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  bookingRef: string;
  customerId: string;
  customerName: string;
  ownerId: string;
  vehicleName?: string;
  type: 'RENTAL_PAYMENT' | 'SECURITY_DEPOSIT' | 'REFUND' | 'OWNER_PAYOUT' | 'LATE_FEE' | 'DAMAGE_CHARGE';
  method: 'UPI' | 'NET_BANKING' | 'CARD_SIMULATED' | 'WALLET' | 'BANK_TRANSFER';
  amount: number;
  taxAmount: number;
  commissionAmount: number;
  status: 'SUCCESS' | 'PENDING' | 'FAILED' | 'PROCESSING' | 'REFUNDED';
  refundAmount?: number;
  createdAt: string;
  referenceId: string;
  notes?: string;
}

export type InvoicePaymentStatus = 'PAID' | 'UNPAID' | 'PARTIALLY_PAID';

export interface CustomerInvoice {
  id: string;
  invoiceNumber: string;
  bookingId: string;
  bookingRef: string;
  customerId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  customerAddress?: string;
  vehicleName: string;
  vehicleRegistration: string;
  rentalDurationLabel: string;
  pickupLocation: string;
  returnLocation: string;
  pickupDate: string;
  returnDate: string;
  baseAmount: number;
  addonsAmount: number;
  insurancePlan: Booking['insurancePlan'];
  insuranceAmount: number;
  extensionAmount: number;
  lateFeeAmount: number;
  damageChargeAmount: number;
  discountAmount: number;
  taxAmount: number;
  securityDeposit: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: InvoicePaymentStatus;
  issuedAt: string;
  isDemo: boolean;
}

export interface InspectionRecord {
  id: string;
  bookingId: string;
  bookingRef: string;
  vehicleId: string;
  vehicleName: string;
  type: 'PRE_RENTAL' | 'POST_RENTAL';
  inspectorName: string;
  odometerKm: number;
  fuelLevelPercent: number;
  exteriorCondition: 'EXCELLENT' | 'GOOD' | 'MINOR_SCRATCHES' | 'DAMAGED';
  interiorCondition: 'CLEAN' | 'FAIR' | 'NEEDS_DETAILING';
  tyresCondition: 'GOOD' | 'WORN' | 'REPLACE';
  existingDamages: string[];
  newDamagesReported: string[];
  estimatedDamageCharge: number;
  customerSignatureName: string;
  checklistPassed: boolean;
  photoLabels: string[];
  createdAt: string;
  notes: string;
}

export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  vehicleName: string;
  registrationNumber: string;
  registrationDate?: string;
  registrationState?: string;
  registrationAuthority?: string;
  branchId: string;
  type: 'PREVENTIVE_SERVICE' | 'REPAIR' | 'BREAKDOWN' | 'TYRE_REPLACEMENT' | 'OIL_CHANGE' | 'BATTERY_REPLACEMENT' | 'INSPECTION';
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  technicianName: string;
  workshopName: string;
  scheduledDate: string;
  completedDate?: string;
  estimatedCost: number;
  actualCost: number;
  odometerAtService: number;
  partsUsed: { partName: string; quantity: number; unitCost: number }[];
  checklistItems: { label: string; done: boolean }[];
  description: string;
}

export interface SparePart {
  id: string;
  sku: string;
  name: string;
  category: string;
  stockQty: number;
  reorderLevel: number;
  unitCost: number;
  supplier: string;
}

export interface SupportMessage {
  id: string;
  senderName: string;
  senderRole: 'CUSTOMER' | 'SUPPORT' | 'INTERNAL_NOTE';
  message: string;
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  customerId: string;
  customerName: string;
  bookingRef?: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo: string;
  subject: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  slaDueAt: string;
  satisfactionRating?: number;
  messages: SupportMessage[];
}

export interface ReviewCategoryRatings {
  condition: number;
  cleanliness: number;
  comfort: number;
  serviceQuality: number;
}

export interface VehicleReview {
  id: string;
  vehicleId: string;
  vehicleName: string;
  bookingId: string;
  bookingRef?: string;
  customerId: string;
  customerName: string;
  rating: number;
  categoryRatings?: ReviewCategoryRatings;
  title?: string;
  comment: string;
  verifiedRental?: boolean;
  createdAt: string;
  updatedAt?: string;
  ownerReply?: string;
}

export type NotificationCategory =
  | 'BOOKING'
  | 'PAYMENT'
  | 'CANCELLATION'
  | 'RESCHEDULING'
  | 'EXTENSION'
  | 'VEHICLE_REMINDER'
  | 'PROMOTION'
  | 'MAINTENANCE'
  | 'SYSTEM'
  | 'SUPPORT'
  | 'ALERT';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  targetRole: string;
  customerId?: string;
  read: boolean;
  createdAt: string;
  actionPath?: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  validUntil: string;
  usageCount: number;
  usageLimit: number;
  active: boolean;
  eligibleCategories?: VehicleCategory[];
  singleUsePerCustomer?: boolean;
}

export interface CouponUsageRecord {
  id: string;
  couponId: string;
  couponCode: string;
  customerId: string;
  bookingId: string;
  bookingRef: string;
  discountAmount: number;
  originalAmount: number;
  finalAmount: number;
  usedAt: string;
}

export interface AuditLog {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  timestamp: string;
  details: string;
}

export interface FleetTransferRequest {
  id: string;
  vehicleId: string;
  vehicleName: string;
  fromBranch: string;
  toBranch: string;
  requestedBy: string;
  status: 'PENDING' | 'IN_TRANSIT' | 'COMPLETED' | 'CANCELLED';
  requestedDate: string;
  reason: string;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}
