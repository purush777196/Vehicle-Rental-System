import type {
  AppNotification,
  AuditLog,
  Booking,
  BookingStatus,
  Branch,
  Coupon,
  CouponUsageRecord,
  CustomerProfile,
  FaqItem,
  FleetTransferRequest,
  FuelType,
  InspectionRecord,
  LoyaltyReward,
  LoyaltyTransaction,
  MaintenancePriority,
  MaintenanceRecord,
  PaymentTransaction,
  RedeemedRewardVoucher,
  SavedAddress,
  SparePart,
  StaffMember,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  TransmissionType,
  Vehicle,
  VehicleCategory,
  VehicleOwner,
  VehicleReview,
  VehicleStatus,
} from '../types/domain';
import { getVehicleGalleryImages } from '../utils/vehicleImages';

export const SEED_BRANCHES: Branch[] = [
  {
    id: 'br-blr',
    name: 'Indiranagar Hub',
    city: 'Bengaluru',
    state: 'Karnataka',
    address: '100 Feet Rd, Indiranagar, Bengaluru 560038',
    phone: '+91 80 4123 7801',
    openingHours: '06:00 AM - 11:00 PM',
    managerName: 'Vikram Nair',
    capacity: 25,
    activeVehicles: 14,
    coordinates: { lat: 12.9784, lng: 77.6408 },
  },
  {
    id: 'br-bom',
    name: 'Bandra Kurla Hub',
    city: 'Mumbai',
    state: 'Maharashtra',
    address: 'G Block, BKC, Bandra East, Mumbai 400051',
    phone: '+91 22 6123 9902',
    openingHours: '24 Hours',
    managerName: 'Siddharth Kulkarni',
    capacity: 24,
    activeVehicles: 12,
    coordinates: { lat: 19.0653, lng: 72.8682 },
  },
  {
    id: 'br-del',
    name: 'Connaught Place & Aerocity',
    city: 'Delhi NCR',
    state: 'Delhi',
    address: 'Aerocity Hospitality District, New Delhi 110037',
    phone: '+91 11 4567 2203',
    openingHours: '24 Hours',
    managerName: 'Gaurav Taneja',
    capacity: 22,
    activeVehicles: 10,
    coordinates: { lat: 28.5504, lng: 77.1213 },
  },
  {
    id: 'br-hyd',
    name: 'HITEC City Station',
    city: 'Hyderabad',
    state: 'Telangana',
    address: 'Madhapur Main Rd, HITEC City, Hyderabad 500081',
    phone: '+91 40 2980 4404',
    openingHours: '06:00 AM - 11:30 PM',
    managerName: 'Karthik Reddy',
    capacity: 18,
    activeVehicles: 8,
    coordinates: { lat: 17.4435, lng: 78.3772 },
  },
  {
    id: 'br-pnq',
    name: 'Koregaon Park Hub',
    city: 'Pune',
    state: 'Maharashtra',
    address: 'Lane 7, Koregaon Park, Pune 411001',
    phone: '+91 20 6654 1105',
    openingHours: '07:00 AM - 10:30 PM',
    managerName: 'Neha Joshi',
    capacity: 16,
    activeVehicles: 6,
    coordinates: { lat: 18.5362, lng: 73.894 },
  },
  {
    id: 'br-maa',
    name: 'OMR Guindy Hub',
    city: 'Chennai',
    state: 'Tamil Nadu',
    address: 'Guindy Industrial Estate, Chennai 600032',
    phone: '+91 44 2250 8806',
    openingHours: '06:30 AM - 11:00 PM',
    managerName: 'Arvind Subramanian',
    capacity: 15,
    activeVehicles: 5,
    coordinates: { lat: 13.0067, lng: 80.2206 },
  },
  {
    id: 'br-goi',
    name: 'Panaji & Dabolim Hub',
    city: 'Goa',
    state: 'Goa',
    address: 'MG Road, Panaji, Goa 403001',
    phone: '+91 832 242 5507',
    openingHours: '06:00 AM - 11:00 PM',
    managerName: 'Rohan D’Souza',
    capacity: 16,
    activeVehicles: 5,
    coordinates: { lat: 15.4909, lng: 73.8278 },
  },
];

const OWNER_NAMES: Array<{ name: string; biz: string; city: string }> = [
  { name: 'Rajesh Kapoor', biz: 'Kapoor Mobility LLP', city: 'Bengaluru' },
  { name: 'Sneha Agarwal', biz: 'Apex Drive Fleet', city: 'Mumbai' },
  { name: 'Harpreet Singh', biz: 'NorthStar Rentals', city: 'Delhi NCR' },
  { name: 'Venkatesh Rao', biz: 'Deccan Wheels Pvt Ltd', city: 'Hyderabad' },
  { name: 'Pranav Kulkarni', biz: 'Sahyadri Motors', city: 'Pune' },
  { name: 'Lakshmi Narayanan', biz: 'Coromandel Fleet', city: 'Chennai' },
  { name: 'Mario Fernandes', biz: 'Coastal Cruisers Goa', city: 'Goa' },
  { name: 'Devendra Chauhan', biz: 'Rajputana Auto Hire', city: 'Delhi NCR' },
  { name: 'Anjali Menon', biz: 'Emerald EV Ventures', city: 'Bengaluru' },
  { name: 'Farhan Merchant', biz: 'MetroLux Cars', city: 'Mumbai' },
  { name: 'Deepak Hegde', biz: 'Silicon City Fleet', city: 'Bengaluru' },
  { name: 'Kavita Deshpande', biz: 'WestCoast Wheels', city: 'Pune' },
  { name: 'Sandeep Bansal', biz: 'Capital Transit Co.', city: 'Delhi NCR' },
  { name: 'Nikhil Shetty', biz: 'UrbanScoot India', city: 'Bengaluru' },
  { name: 'Ritu Chatterjee', biz: 'Prime Commercial Rentals', city: 'Hyderabad' },
];

export const SEED_OWNERS: VehicleOwner[] = OWNER_NAMES.map((o, idx) => ({
  id: `own-${String(idx + 1).padStart(2, '0')}`,
  name: o.name,
  businessName: o.biz,
  email: `${o.name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.in`,
  phone: `+91 98${String(11000000 + idx * 137921).slice(0, 8)}`,
  profileImage: '',
  businessRegistrationNumber: `UDYAM-KA-01-${String(1000000 + idx * 12345).slice(0, 7)}`,
  businessAddress: `${10 + idx * 2}, MG Road, Commercial Hub`,
  city: o.city,
  state: 'Karnataka',
  pinCode: `5600${String(10 + idx).slice(-2)}`,
  gstNumber: `29AABCU${1000 + idx}R1Z${(idx % 9) + 1}`,
  panMasked: `ABCDE${1234 + idx}F`,
  verificationStatus: idx < 13 ? 'VERIFIED' : 'PENDING',
  commissionRatePercent: idx % 3 === 0 ? 12 : 15,
  totalEarnings: 420000 + idx * 85000,
  pendingPayout: 18500 + (idx % 5) * 9200,
  rating: Number((4.5 + (idx % 5) * 0.1).toFixed(1)),
  vehicleCount: 4,
  acceptanceRate: 91 + (idx % 9),
  joinedDate: `2025-0${(idx % 9) + 1}-12`,
  status: idx === 14 ? 'SUSPENDED' : 'ACTIVE',
  bankAccountMasked: `HDFC •••• ${4410 + idx}`,
}));

const CUSTOMER_NAMES = [
  'Aarav Sharma', 'Diya Patel', 'Ishaan Verma', 'Mehek Gupta', 'Rohan Mehta',
  'Sanya Nair', 'Vivaan Joshi', 'Ananya Krishnan', 'Kunal Malhotra', 'Pooja Reddy',
  'Arjun Deshmukh', 'Tanya Chatterjee', 'Nitin Kulkarni', 'Shruti Iyer', 'Aditya Kapoor',
  'Neha Bansal', 'Varun Khanna', 'Riya Sen', 'Siddharth Rao', 'Kavya Menon',
  'Prateek Jain', 'Sakshi Agarwal', 'Manish Tiwari', 'Divya Pillai', 'Harshvardhan Roy',
  'Nandini Hegde', 'Omkar Pawar', 'Bhavna Sood', 'Tarun Bose', 'Zoya Khan',
];

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi NCR', 'Hyderabad', 'Pune', 'Chennai', 'Goa'];

const CITY_LOCATIONS: Record<string, { state: string; pinPrefix: string }> = {
  Bengaluru: { state: 'Karnataka', pinPrefix: '5600' },
  Mumbai: { state: 'Maharashtra', pinPrefix: '4000' },
  'Delhi NCR': { state: 'Delhi', pinPrefix: '1100' },
  Hyderabad: { state: 'Telangana', pinPrefix: '5000' },
  Pune: { state: 'Maharashtra', pinPrefix: '4110' },
  Chennai: { state: 'Tamil Nadu', pinPrefix: '6000' },
  Goa: { state: 'Goa', pinPrefix: '4030' },
};

export const SEED_CUSTOMERS: CustomerProfile[] = CUSTOMER_NAMES.map((name, idx) => {
  const city = CITIES[idx % CITIES.length];
  const location = CITY_LOCATIONS[city];
  const dobYear = 1989 + (idx % 10);
  const dobMonth = String((idx % 12) + 1).padStart(2, '0');
  const dobDay = String(((idx * 3) % 27) + 1).padStart(2, '0');

  return {
    id: `cust-${String(idx + 1).padStart(2, '0')}`,
    name,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.in`,
    phone: `+91 97${String(22000000 + idx * 246813).slice(0, 8)}`,
    dateOfBirth: `${dobYear}-${dobMonth}-${dobDay}`,
    city,
    state: location.state,
    pinCode: `${location.pinPrefix}${String(11 + idx).padStart(2, '0')}`,
    address: `${14 + idx}, Parkview Residency, ${city}`,
    drivingLicenceNumber: `KA01 202100${12345 + idx}`,
    drivingLicenceIssueDate: '2021-08-21',
    drivingLicenceExpiry: idx === 28 ? '2025-04-10' : idx % 7 === 0 ? '2027-03-15' : '2031-08-20',
    drivingLicenceCategory: idx % 4 === 0 ? 'LMV_MCWG' : 'LMV',
    licencePreviewLabel: idx >= 29 ? '' : `DL_Front_Demo_${idx + 1}.jpg`,
    licenceBackLabel: idx >= 29 ? '' : `DL_Back_Demo_${idx + 1}.jpg`,
    verificationStatus:
      idx < 24 ? 'VERIFIED' : idx < 27 ? 'PENDING' : idx === 27 ? 'REJECTED' : idx === 28 ? 'EXPIRED' : 'NOT_SUBMITTED',
    licenceRejectionReason:
      idx === 27 ? 'Back side image was blurry; please upload a clear JPG, PNG, or PDF scan.' : undefined,
    licenceSubmittedAt: idx < 29 ? '2026-12-01' : undefined,
    emergencyContactName: `Parent / Guardian (${name.split(' ')[0]})`,
    emergencyContactPhone: `+91 99${String(33000000 + idx * 123457).slice(0, 8)}`,
    joinedDate: `2025-0${(idx % 9) + 1}-${String((idx % 20) + 1).padStart(2, '0')}`,
    totalBookings: 2 + (idx % 6),
    totalSpend: 14500 + (idx % 8) * 9800,
    loyaltyTier: idx === 0 ? 'SILVER' : idx % 5 === 0 ? 'PLATINUM' : idx % 2 === 0 ? 'GOLD' : 'SILVER',
    status: idx === 29 ? 'SUSPENDED' : 'ACTIVE',
    savedPaymentMasks: ['UPI • aarav@okicici', 'Demo Visa •••• 4242'],
  };
});

interface VehicleBlueprint {
  brand: string;
  model: string;
  category: VehicleCategory;
  fuelType: FuelType;
  transmission: TransmissionType;
  seats: number;
  dailyRate: number;
  mileage: number;
  features: string[];
}

const VEHICLE_BLUEPRINTS: VehicleBlueprint[] = [
  { brand: 'Hyundai', model: 'Creta SX(O)', category: 'SUV', fuelType: 'DIESEL', transmission: 'AUTOMATIC', seats: 5, dailyRate: 3400, mileage: 18.4, features: ['Panoramic Sunroof', 'Ventilated Seats', 'ADAS', 'CarPlay'] },
  { brand: 'Mahindra', model: 'XUV700 AX7', category: 'SUV', fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: 7, dailyRate: 4200, mileage: 14.5, features: ['360 Camera', 'Dual HD Screen', '7 Seater', 'ADAS'] },
  { brand: 'Tata', model: 'Nexon EV Max', category: 'ELECTRIC', fuelType: 'ELECTRIC', transmission: 'AUTOMATIC', seats: 5, dailyRate: 2800, mileage: 437, features: ['437km Range', 'Fast Charging', 'Connected App', 'Regen Braking'] },
  { brand: 'Maruti Suzuki', model: 'Swift ZXi+', category: 'CAR', fuelType: 'PETROL', transmission: 'MANUAL', seats: 5, dailyRate: 1650, mileage: 22.3, features: ['Wireless CarPlay', 'Keyless Entry', 'ABS + 6 Airbags', 'USB-C'] },
  { brand: 'Honda', model: 'City e:HEV', category: 'CAR', fuelType: 'HYBRID', transmission: 'AUTOMATIC', seats: 5, dailyRate: 2900, mileage: 26.5, features: ['Hybrid Powertrain', 'LaneWatch', 'Cruise Control', 'Leather Cabin'] },
  { brand: 'Toyota', model: 'Innova Hycross', category: 'VAN', fuelType: 'HYBRID', transmission: 'AUTOMATIC', seats: 7, dailyRate: 4800, mileage: 21.1, features: ['Ottoman Captain Seats', 'Dual-Zone AC', 'Rear Sunshades', 'Large Boot'] },
  { brand: 'BMW', model: '330Li M Sport', category: 'LUXURY', fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: 5, dailyRate: 11500, mileage: 15.3, features: ['Ambient Lighting', 'Harman Kardon', 'Chauffeur Mode', 'Sunroof'] },
  { brand: 'Mercedes-Benz', model: 'E220d Avantgarde', category: 'LUXURY', fuelType: 'DIESEL', transmission: 'AUTOMATIC', seats: 5, dailyRate: 13500, mileage: 16.1, features: ['Burmester Audio', 'Air Suspension', 'MBUX Cockpit', 'Rear Recliner'] },
  { brand: 'Royal Enfield', model: 'Himalayan 450', category: 'BIKE', fuelType: 'PETROL', transmission: 'MANUAL', seats: 2, dailyRate: 1450, mileage: 30, features: ['Tripper Navigation', 'Switchable ABS', 'USD Forks', 'Luggage Mounts'] },
  { brand: 'KTM', model: 'Adventure 390', category: 'BIKE', fuelType: 'PETROL', transmission: 'MANUAL', seats: 2, dailyRate: 1600, mileage: 28, features: ['Quickshifter+', 'Cornering ABS', 'TFT Display', 'Traction Control'] },
  { brand: 'Ather', model: '450X Gen 3', category: 'SCOOTER', fuelType: 'ELECTRIC', transmission: 'AUTOMATIC', seats: 2, dailyRate: 650, mileage: 146, features: ['Warp Mode', 'Google Maps Dash', 'Reverse Assist', 'Underseat LED'] },
  { brand: 'Honda', model: 'Activa 6G Smart', category: 'SCOOTER', fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: 2, dailyRate: 480, mileage: 50, features: ['Smart Key', 'Silent Start', 'USB Charger', '2 Helmets Included'] },
  { brand: 'MG', model: 'ZS EV Exclusive', category: 'ELECTRIC', fuelType: 'ELECTRIC', transmission: 'AUTOMATIC', seats: 5, dailyRate: 3600, mileage: 461, features: ['Panoramic Skyroof', 'PM 2.5 Filter', 'DC Fast Charge', '360 View'] },
  { brand: 'Force', model: 'Urbania 13-Seater', category: 'VAN', fuelType: 'DIESEL', transmission: 'MANUAL', seats: 13, dailyRate: 7800, mileage: 11.5, features: ['Individual AC Vents', 'Reclining Seats', 'PA Mic', 'USB per Seat'] },
  { brand: 'Tata', model: 'Ace Gold EV Cargo', category: 'COMMERCIAL', fuelType: 'ELECTRIC', transmission: 'AUTOMATIC', seats: 2, dailyRate: 2100, mileage: 154, features: ['750kg Payload', 'Telematics GPS', 'Zero Emission Zone', 'Lockable Box'] },
  { brand: 'Mahindra', model: 'Bolero Pik-Up FB', category: 'COMMERCIAL', fuelType: 'DIESEL', transmission: 'MANUAL', seats: 2, dailyRate: 2400, mileage: 13.8, features: ['1700kg Payload', 'Heavy Suspension', 'GPS Tracker', 'Tarpaulin Cover'] },
  { brand: 'Kia', model: 'Seltos GTX+', category: 'SUV', fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: 5, dailyRate: 3300, mileage: 17.7, features: ['Bose 8-Speaker', '360 Camera', 'Ventilated Seats', 'Heads-Up Display'] },
  { brand: 'Volkswagen', model: 'Virtus GT Plus', category: 'CAR', fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: 5, dailyRate: 2750, mileage: 18.8, features: ['DSG Gearbox', 'Digital Cockpit', 'Red Ambient', 'Ventilated Seats'] },
  { brand: 'BYD', model: 'Atto 3 Dynamic', category: 'ELECTRIC', fuelType: 'ELECTRIC', transmission: 'AUTOMATIC', seats: 5, dailyRate: 4500, mileage: 521, features: ['Rotating 12.8" Screen', 'Blade Battery', 'ADAS Level 2', 'NFC Key'] },
  { brand: 'Audi', model: 'Q5 Technology', category: 'LUXURY', fuelType: 'PETROL', transmission: 'AUTOMATIC', seats: 5, dailyRate: 14800, mileage: 13.5, features: ['Quattro AWD', 'Virtual Cockpit', 'B&O 3D Sound', 'Matrix LED'] },
];

const REG_PREFIXES = ['KA-01-DS', 'MH-02-DS', 'DL-03-DS', 'TS-09-DS', 'MH-12-DS', 'TN-01-DS', 'GA-07-DS'];
const COLORS = ['Obsidian Black', 'Glacier White', 'Royal Blue', 'Titanium Silver', 'Amber Metallic', 'Emerald Green'];

const VEHICLE_STATUS_CYCLE: VehicleStatus[] = [
  'AVAILABLE', 'AVAILABLE', 'AVAILABLE', 'RENTED', 'AVAILABLE',
  'RESERVED', 'AVAILABLE', 'MAINTENANCE', 'AVAILABLE', 'PENDING_APPROVAL',
  'AVAILABLE', 'INACTIVE',
];

export const SEED_VEHICLES: Vehicle[] = Array.from({ length: 60 }, (_, idx) => {
  const bp = VEHICLE_BLUEPRINTS[idx % VEHICLE_BLUEPRINTS.length];
  const branch = SEED_BRANCHES[idx % SEED_BRANCHES.length];
  const owner = SEED_OWNERS[idx % SEED_OWNERS.length];
  const status = VEHICLE_STATUS_CYCLE[idx % VEHICLE_STATUS_CYCLE.length];
  const year = 2023 + (idx % 4);
  const fullName = `${bp.brand} ${bp.model}`;
  const dailyRate = bp.dailyRate + (idx % 3) * 150;

  return {
    id: `veh-${String(idx + 1).padStart(3, '0')}`,
    name: fullName,
    brand: bp.brand,
    model: bp.model,
    year,
    category: bp.category,
    fuelType: bp.fuelType,
    transmission: bp.transmission,
    seatingCapacity: bp.seats,
    registrationNumber: `${REG_PREFIXES[idx % REG_PREFIXES.length]}-${1000 + idx * 17}`,
    chassisNumber: `MA3DS${year}IN${String(900100 + idx)}`,
    color: COLORS[idx % COLORS.length],
    mileageKmpl: bp.mileage,
    odometerKm: 8500 + idx * 1450,
    fuelLevelPercent: status === 'MAINTENANCE' ? 35 : 75 + (idx % 25),
    branchId: branch.id,
    city: branch.city,
    locationName: `${branch.name}, ${branch.city}`,
    ownerId: owner.id,
    ownerName: owner.name,
    status,
    approvalStatus: status === 'PENDING_APPROVAL' ? 'PENDING' : 'APPROVED',
    rating: Number((4.3 + (idx % 7) * 0.1).toFixed(1)),
    reviewCount: 12 + (idx % 35),
    totalTrips: 18 + (idx % 42),
    images: getVehicleGalleryImages(bp.category, fullName),
    features: bp.features,
    pricing: {
      hourlyRate: Math.round(dailyRate / 8),
      dailyRate,
      weeklyRate: Math.round(dailyRate * 6.2),
      monthlyRate: Math.round(dailyRate * 23),
      weekendMultiplier: 1.15,
      seasonalMultiplier: 1.1,
      securityDeposit: bp.category === 'LUXURY' ? 25000 : bp.category === 'SCOOTER' || bp.category === 'BIKE' ? 2500 : 5000,
      discountPercent: idx % 5 === 0 ? 10 : 0,
      minRentalHours: 4,
      maxRentalDays: 60,
    },
    insuranceProvider: idx % 2 === 0 ? 'HDFC ERGO General' : 'ICICI Lombard',
    insurancePolicyNumber: `POL-DS-${2026000 + idx}`,
    insuranceExpiry: idx % 9 === 0 ? '2027-01-10' : '2027-11-28',
    registrationExpiry: idx % 11 === 0 ? '2027-01-22' : '2035-06-15',
    lastServiceDate: `2026-${String(8 + (idx % 4)).padStart(2, '0')}-10`,
    nextServiceDueKm: 15000 + idx * 1450,
    blockedDates: idx % 4 === 0 ? ['2026-12-25', '2026-12-26'] : [],
    isFeatured: idx < 8,
    isRecommended: idx >= 4 && idx < 14,
    archived: false,
    healthScore: status === 'MAINTENANCE' ? 68 : 88 + (idx % 12),
    description: `${year} ${fullName} maintained at ${branch.name}. Sanitized before every trip with 24/7 roadside assistance across India.`,
  };
});

export const SEED_STAFF: StaffMember[] = [
  { id: 'staff-01', name: 'Vikram Nair', email: 'vikram.nair@drivesphere.in', phone: '+91 98450 11001', role: 'FLEET_MANAGER', branchId: 'br-blr', branchName: 'Indiranagar Hub', department: 'Fleet Operations', joinedDate: '2024-03-10', status: 'ACTIVE' },
  { id: 'staff-02', name: 'Priya Deshmukh', email: 'priya.deshmukh@drivesphere.in', phone: '+91 98450 11002', role: 'BOOKING_MANAGER', branchId: 'br-bom', branchName: 'Bandra Kurla Hub', department: 'Reservations', joinedDate: '2024-04-18', status: 'ACTIVE' },
  { id: 'staff-03', name: 'Rohan Verma', email: 'rohan.verma@drivesphere.in', phone: '+91 98450 11003', role: 'OPERATIONS_STAFF', branchId: 'br-blr', branchName: 'Indiranagar Hub', department: 'Pickup & Return', joinedDate: '2024-05-02', status: 'ACTIVE' },
  { id: 'staff-04', name: 'Suresh Iyer', email: 'suresh.iyer@drivesphere.in', phone: '+91 98450 11004', role: 'MAINTENANCE_MANAGER', branchId: 'br-maa', branchName: 'OMR Guindy Hub', department: 'Service & Workshop', joinedDate: '2024-02-14', status: 'ACTIVE' },
  { id: 'staff-05', name: 'Ananya Bose', email: 'ananya.bose@drivesphere.in', phone: '+91 98450 11005', role: 'FINANCE_MANAGER', branchId: 'br-bom', branchName: 'Bandra Kurla Hub', department: 'Finance & Billing', joinedDate: '2024-01-20', status: 'ACTIVE' },
  { id: 'staff-06', name: 'Meera Joshi', email: 'meera.joshi@drivesphere.in', phone: '+91 98450 11006', role: 'CUSTOMER_SUPPORT', branchId: 'br-pnq', branchName: 'Koregaon Park Hub', department: 'Customer Experience', joinedDate: '2024-06-11', status: 'ACTIVE' },
  { id: 'staff-07', name: 'Kabir Malhotra', email: 'kabir.malhotra@drivesphere.in', phone: '+91 98450 11007', role: 'ANALYTICS_MANAGER', branchId: 'br-del', branchName: 'Connaught Place & Aerocity', department: 'Business Intelligence', joinedDate: '2024-07-08', status: 'ACTIVE' },
  { id: 'admin-01', name: 'Aditya Menon', email: 'aditya.menon@drivesphere.in', phone: '+91 98450 11008', role: 'SUPER_ADMIN', branchId: 'br-blr', branchName: 'Indiranagar Hub', department: 'Executive Admin', joinedDate: '2023-11-01', status: 'ACTIVE' },
  { id: 'staff-09', name: 'Karan Gill', email: 'karan.gill@drivesphere.in', phone: '+91 98450 11009', role: 'OPERATIONS_STAFF', branchId: 'br-del', branchName: 'Connaught Place & Aerocity', department: 'Pickup & Return', joinedDate: '2024-08-12', status: 'ACTIVE' },
  { id: 'staff-10', name: 'Deepika Nair', email: 'deepika.nair@drivesphere.in', phone: '+91 98450 11010', role: 'CUSTOMER_SUPPORT', branchId: 'br-hyd', branchName: 'HITEC City Station', department: 'Customer Experience', joinedDate: '2024-09-01', status: 'ACTIVE' },
  { id: 'staff-11', name: 'Nilesh Shinde', email: 'nilesh.shinde@drivesphere.in', phone: '+91 98450 11011', role: 'MAINTENANCE_MANAGER', branchId: 'br-pnq', branchName: 'Koregaon Park Hub', department: 'Service & Workshop', joinedDate: '2024-09-19', status: 'ACTIVE' },
  { id: 'staff-12', name: 'Shweta Kulkarni', email: 'shweta.k@drivesphere.in', phone: '+91 98450 11012', role: 'BOOKING_MANAGER', branchId: 'br-hyd', branchName: 'HITEC City Station', department: 'Reservations', joinedDate: '2024-10-03', status: 'ACTIVE' },
  { id: 'staff-13', name: 'Rakesh Yadav', email: 'rakesh.y@drivesphere.in', phone: '+91 98450 11013', role: 'OPERATIONS_STAFF', branchId: 'br-goi', branchName: 'Panaji & Dabolim Hub', department: 'Pickup & Return', joinedDate: '2025-01-15', status: 'ON_LEAVE' },
  { id: 'staff-14', name: 'Pallavi Saxena', email: 'pallavi.s@drivesphere.in', phone: '+91 98450 11014', role: 'FINANCE_MANAGER', branchId: 'br-del', branchName: 'Connaught Place & Aerocity', department: 'Finance & Billing', joinedDate: '2025-02-10', status: 'ACTIVE' },
  { id: 'staff-15', name: 'Arjun Nambiar', email: 'arjun.n@drivesphere.in', phone: '+91 98450 11015', role: 'FLEET_MANAGER', branchId: 'br-maa', branchName: 'OMR Guindy Hub', department: 'Fleet Operations', joinedDate: '2025-03-04', status: 'ACTIVE' },
];

const BOOKING_STATUSES: BookingStatus[] = [
  'PENDING', 'CONFIRMED', 'READY_FOR_PICKUP', 'ACTIVE', 'RETURN_PENDING',
  'COMPLETED', 'COMPLETED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW',
];

export const SEED_BOOKINGS: Booking[] = Array.from({ length: 80 }, (_, idx) => {
  const vehicle = SEED_VEHICLES[idx % SEED_VEHICLES.length];
  const customer = SEED_CUSTOMERS[idx % SEED_CUSTOMERS.length];
  const status = BOOKING_STATUSES[idx % BOOKING_STATUSES.length];
  const dayOffset = (idx % 24) - 10;
  const baseDate = new Date(2026, 11, 18 + dayOffset, 9, 0, 0);
  const days = 1 + (idx % 5);
  const returnDateObj = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);

  const baseAmount = vehicle.pricing.dailyRate * days;
  const addonsAmount = idx % 2 === 0 ? 250 * days : 0;
  const insuranceAmount = idx % 3 === 0 ? 350 * days : 0;
  const discountAmount = idx % 5 === 0 ? Math.round(baseAmount * 0.1) : 0;
  const taxAmount = Math.round((baseAmount + addonsAmount + insuranceAmount - discountAmount) * 0.18);
  const lateFeeAmount = status === 'RETURN_PENDING' && idx % 2 === 0 ? 950 : 0;
  const damageChargeAmount = 0;
  const totalAmount = baseAmount + addonsAmount + insuranceAmount - discountAmount + taxAmount + lateFeeAmount;

  return {
    id: `bkg-${String(idx + 1).padStart(3, '0')}`,
    referenceCode: `DS-2026-${String(1041 + idx)}`,
    vehicleId: vehicle.id,
    vehicleName: vehicle.name,
    vehicleCategory: vehicle.category,
    vehicleRegistration: vehicle.registrationNumber,
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    ownerId: vehicle.ownerId,
    branchId: vehicle.branchId,
    pickupLocation: vehicle.locationName,
    returnLocation: vehicle.locationName,
    pickupDate: baseDate.toISOString(),
    returnDate: returnDateObj.toISOString(),
    durationType: 'DAILY',
    durationUnits: days,
    status,
    paymentStatus: status === 'CANCELLED' ? 'REFUNDED' : status === 'PENDING' ? 'PENDING' : 'PAID',
    addons: idx % 2 === 0 ? ['gps'] : [],
    insurancePlan: idx % 3 === 0 ? 'STANDARD' : 'BASIC',
    baseAmount,
    addonsAmount,
    insuranceAmount,
    discountAmount,
    taxAmount,
    securityDeposit: vehicle.pricing.securityDeposit,
    lateFeeAmount,
    damageChargeAmount,
    totalAmount,
    couponCode: idx % 5 === 0 ? 'DRIVE10' : undefined,
    cancellationReason: status === 'CANCELLED' ? 'Change of travel itinerary' : undefined,
    extensionRequestedTo: idx === 3 ? new Date(returnDateObj.getTime() + 2 * 86400000).toISOString() : undefined,
    extensionStatus: idx === 3 ? 'PENDING' : 'NONE',
    createdAt: new Date(baseDate.getTime() - 2 * 86400000).toISOString(),
    otpCode: String(4200 + ((idx * 137) % 5500)),
    waitlisted: idx === 78 || idx === 79,
    timeline: [
      { status: 'PENDING', timestamp: new Date(baseDate.getTime() - 2 * 86400000).toISOString(), actor: customer.name, note: 'Booking submitted online' },
      ...(status !== 'PENDING'
        ? [{ status, timestamp: new Date(baseDate.getTime() - 86400000).toISOString(), actor: 'System / Staff', note: `Transitioned to ${status}` }]
        : []),
    ],
  };
});

export const SEED_PAYMENTS: PaymentTransaction[] = Array.from({ length: 40 }, (_, idx) => {
  const bkg = SEED_BOOKINGS[idx];
  const types: PaymentTransaction['type'][] = ['RENTAL_PAYMENT', 'SECURITY_DEPOSIT', 'OWNER_PAYOUT', 'REFUND', 'LATE_FEE'];
  const type = types[idx % types.length];
  return {
    id: `pay-${String(idx + 1).padStart(3, '0')}`,
    invoiceNumber: `INV-DS-26-${String(5001 + idx)}`,
    bookingId: bkg.id,
    bookingRef: bkg.referenceCode,
    customerId: bkg.customerId,
    customerName: bkg.customerName,
    ownerId: bkg.ownerId,
    type,
    method: idx % 3 === 0 ? 'UPI' : idx % 3 === 1 ? 'NET_BANKING' : 'CARD_SIMULATED',
    amount: type === 'SECURITY_DEPOSIT' ? bkg.securityDeposit : type === 'REFUND' ? Math.round(bkg.totalAmount * 0.85) : bkg.totalAmount,
    taxAmount: bkg.taxAmount,
    commissionAmount: Math.round(bkg.baseAmount * 0.15),
    status: idx % 10 === 9 ? 'PENDING' : 'SUCCESS',
    createdAt: bkg.createdAt,
    referenceId: `SIM-TXN-${880100 + idx}`,
    notes: `${type.replace('_', ' ')} recorded (Demo Mode)`,
  };
});

export const SEED_INSPECTIONS: InspectionRecord[] = SEED_BOOKINGS.slice(0, 18).map((bkg, idx) => ({
  id: `insp-${String(idx + 1).padStart(3, '0')}`,
  bookingId: bkg.id,
  bookingRef: bkg.referenceCode,
  vehicleId: bkg.vehicleId,
  vehicleName: bkg.vehicleName,
  type: idx % 2 === 0 ? 'PRE_RENTAL' : 'POST_RENTAL',
  inspectorName: idx % 2 === 0 ? 'Rohan Verma' : 'Karan Gill',
  odometerKm: 12000 + idx * 420,
  fuelLevelPercent: idx % 2 === 0 ? 90 : 75,
  exteriorCondition: idx % 6 === 0 ? 'MINOR_SCRATCHES' : 'EXCELLENT',
  interiorCondition: 'CLEAN',
  tyresCondition: 'GOOD',
  existingDamages: idx % 6 === 0 ? ['Light scuff on rear bumper'] : [],
  newDamagesReported: [],
  estimatedDamageCharge: 0,
  customerSignatureName: bkg.customerName,
  checklistPassed: true,
  photoLabels: ['Front.jpg', 'Rear.jpg', 'Left.jpg', 'Odometer.jpg'],
  createdAt: bkg.pickupDate,
  notes: 'All lights, spare wheel, documents, and FASTag verified.',
}));

export const SEED_MAINTENANCE: MaintenanceRecord[] = Array.from({ length: 20 }, (_, idx) => {
  const veh = SEED_VEHICLES[(idx * 3) % SEED_VEHICLES.length];
  const types: MaintenanceRecord['type'][] = [
    'PREVENTIVE_SERVICE', 'OIL_CHANGE', 'TYRE_REPLACEMENT', 'BATTERY_REPLACEMENT', 'REPAIR', 'BREAKDOWN',
  ];
  const statuses: MaintenanceRecord['status'][] = ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE', 'EMERGENCY'];
  const priorities: MaintenancePriority[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

  return {
    id: `mnt-${String(idx + 1).padStart(3, '0')}`,
    vehicleId: veh.id,
    vehicleName: veh.name,
    registrationNumber: veh.registrationNumber,
    branchId: veh.branchId,
    type: types[idx % types.length],
    priority: priorities[idx % priorities.length],
    status: statuses[idx % statuses.length],
    technicianName: idx % 2 === 0 ? 'Suresh Iyer' : 'Nilesh Shinde',
    workshopName: idx % 2 === 0 ? 'DriveSphere Central Garage, Bengaluru' : 'AutoCare Certified Hub, Mumbai',
    scheduledDate: `2026-12-${String(10 + (idx % 20)).padStart(2, '0')}`,
    completedDate: statuses[idx % statuses.length] === 'COMPLETED' ? '2026-12-14' : undefined,
    estimatedCost: 3500 + (idx % 6) * 2200,
    actualCost: statuses[idx % statuses.length] === 'COMPLETED' ? 3800 + (idx % 5) * 1900 : 0,
    odometerAtService: veh.odometerKm,
    partsUsed: [{ partName: 'Synthetic Engine Oil 5W-30 / Filter', quantity: 1, unitCost: 2450 }],
    checklistItems: [
      { label: 'Brake Pad & Rotor Check', done: true },
      { label: 'Battery Voltage & Alternator Test', done: idx % 2 === 0 },
      { label: 'Tyre Tread & Alignment', done: true },
      { label: 'AC Cooling & Cabin Filter', done: idx % 3 === 0 },
    ],
    description: `Scheduled ${types[idx % types.length].toLowerCase().replace('_', ' ')} for ${veh.name}.`,
  };
});

export const SEED_SPARE_PARTS: SparePart[] = [
  { id: 'prt-01', sku: 'DS-OIL-5W30', name: 'Synthetic Engine Oil 5W-30 (4L)', category: 'Lubricants', stockQty: 42, reorderLevel: 15, unitCost: 2400, supplier: 'Castrol India' },
  { id: 'prt-02', sku: 'DS-BRK-FR', name: 'Ceramic Front Brake Pad Set', category: 'Braking', stockQty: 18, reorderLevel: 10, unitCost: 3200, supplier: 'Bosch Auto' },
  { id: 'prt-03', sku: 'DS-TYR-17', name: '215/60 R17 All-Season Radial Tyre', category: 'Tyres', stockQty: 9, reorderLevel: 12, unitCost: 7800, supplier: 'MRF Tyres' },
  { id: 'prt-04', sku: 'DS-BAT-DIN60', name: 'Amaron DIN60 Maintenance-Free Battery', category: 'Electrical', stockQty: 14, reorderLevel: 6, unitCost: 6900, supplier: 'Amaron' },
  { id: 'prt-05', sku: 'DS-FIL-AC', name: 'HEPA Cabin Air Filter', category: 'Filters', stockQty: 35, reorderLevel: 12, unitCost: 850, supplier: 'Mann-Filter' },
  { id: 'prt-06', sku: 'DS-WPR-24', name: 'Frameless Aero Wiper Blade Pair', category: 'Accessories', stockQty: 26, reorderLevel: 10, unitCost: 950, supplier: 'Bosch Auto' },
];

const TICKET_CATEGORIES: TicketCategory[] = [
  'BOOKING', 'PAYMENT', 'VEHICLE', 'REFUND_DISPUTE', 'DAMAGE_DISPUTE', 'ROADSIDE_ASSISTANCE', 'GENERAL',
];
const TICKET_STATUSES: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'PENDING_CUSTOMER', 'ESCALATED', 'RESOLVED', 'CLOSED'];
const TICKET_PRIORITIES: TicketPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const SEED_TICKETS: SupportTicket[] = [
  {
    id: 'tkt-cust-001',
    ticketNumber: 'TKT-8098',
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    bookingRef: SEED_BOOKINGS[0].referenceCode,
    category: 'PAYMENT',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    assignedTo: 'Meera Joshi',
    subject: `GST invoice billing query for ${SEED_BOOKINGS[0].referenceCode}`,
    description: 'Please confirm if corporate GSTIN can be reflected on the invoice for this booking.',
    createdAt: '2026-12-26T09:15:00.000Z',
    updatedAt: '2026-12-27T14:20:00.000Z',
    slaDueAt: '2026-12-28T18:00:00.000Z',
    messages: [
      {
        id: 'msg-c1-1',
        senderName: 'Aarav Sharma',
        senderRole: 'CUSTOMER',
        message: 'Please confirm if corporate GSTIN can be reflected on the invoice for this booking.',
        timestamp: '2026-12-26T09:15:00.000Z',
      },
      {
        id: 'msg-c1-2',
        senderName: 'Meera Joshi',
        senderRole: 'SUPPORT',
        message: 'Hi Aarav, our finance desk is verifying your GSTIN update and will upload the revised PDF shortly.',
        timestamp: '2026-12-27T14:20:00.000Z',
      },
    ],
  },
  {
    id: 'tkt-cust-002',
    ticketNumber: 'TKT-8099',
    customerId: 'cust-01',
    customerName: 'Aarav Sharma',
    bookingRef: SEED_BOOKINGS[3].referenceCode,
    category: 'VEHICLE',
    priority: 'MEDIUM',
    status: 'RESOLVED',
    assignedTo: 'Deepika Nair',
    subject: `FASTag balance verification on ${SEED_BOOKINGS[3].vehicleName}`,
    description: 'The FASTag lane at the airport toll plaza showed low balance during pickup.',
    createdAt: '2026-12-22T11:00:00.000Z',
    updatedAt: '2026-12-23T16:40:00.000Z',
    slaDueAt: '2026-12-24T18:00:00.000Z',
    satisfactionRating: 5,
    messages: [
      {
        id: 'msg-c2-1',
        senderName: 'Aarav Sharma',
        senderRole: 'CUSTOMER',
        message: 'The FASTag lane at the airport toll plaza showed low balance during pickup.',
        timestamp: '2026-12-22T11:00:00.000Z',
      },
      {
        id: 'msg-c2-2',
        senderName: 'Deepika Nair',
        senderRole: 'SUPPORT',
        message: 'We have recharged the FASTag wallet and reimbursed the ₹180 toll fee to your booking ledger.',
        timestamp: '2026-12-23T16:40:00.000Z',
      },
    ],
  },
  ...Array.from({ length: 25 }, (_, idx) => {
    const cust = SEED_CUSTOMERS[idx % SEED_CUSTOMERS.length];
    const bkg = SEED_BOOKINGS[idx % SEED_BOOKINGS.length];
    const cat = TICKET_CATEGORIES[idx % TICKET_CATEGORIES.length];
    const status = TICKET_STATUSES[idx % TICKET_STATUSES.length];
    return {
      id: `tkt-${String(idx + 1).padStart(3, '0')}`,
      ticketNumber: `TKT-${8001 + idx}`,
      customerId: cust.id,
      customerName: cust.name,
      bookingRef: bkg.referenceCode,
      category: cat,
      priority: cat === 'ROADSIDE_ASSISTANCE' ? 'URGENT' : TICKET_PRIORITIES[idx % TICKET_PRIORITIES.length],
      status,
      assignedTo: idx % 2 === 0 ? 'Meera Joshi' : 'Deepika Nair',
      subject: `${cat.replace('_', ' ')} assistance for ${bkg.referenceCode}`,
      description: `Customer ${cust.name} requested support regarding ${cat.toLowerCase().replace('_', ' ')} on ${bkg.vehicleName}.`,
      createdAt: `2026-12-${String(1 + (idx % 17)).padStart(2, '0')}T10:30:00.000Z`,
      updatedAt: '2026-12-18T08:00:00.000Z',
      slaDueAt: '2026-12-19T18:00:00.000Z',
      satisfactionRating: status === 'RESOLVED' || status === 'CLOSED' ? 4 + (idx % 2) : undefined,
      messages: [
        {
          id: `msg-${idx}-1`,
          senderName: cust.name,
          senderRole: 'CUSTOMER' as const,
          message: `Hi team, could you please check my request for booking ${bkg.referenceCode}?`,
          timestamp: '2026-12-17T11:00:00.000Z',
        },
        {
          id: `msg-${idx}-2`,
          senderName: 'Meera Joshi',
          senderRole: 'SUPPORT' as const,
          message: 'We are reviewing your details and will update you shortly.',
          timestamp: '2026-12-17T11:22:00.000Z',
        },
      ],
    };
  }),
];

export const SEED_REVIEWS: VehicleReview[] = SEED_VEHICLES.slice(0, 18).map((v, idx) => ({
  id: `rev-${String(idx + 1).padStart(3, '0')}`,
  vehicleId: v.id,
  vehicleName: v.name,
  bookingId: SEED_BOOKINGS[idx].id,
  customerId: SEED_CUSTOMERS[idx].id,
  customerName: SEED_CUSTOMERS[idx].name,
  rating: idx % 4 === 0 ? 4 : 5,
  comment: `Smooth pickup at ${v.locationName}. ${v.name} was spotless, well-maintained, and delivered great mileage on the highway.`,
  createdAt: '2026-12-12',
  ownerReply: idx % 3 === 0 ? 'Thank you for choosing our fleet! Look forward to hosting your next trip.' : undefined,
}));

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-001',
    title: 'Booking Confirmed',
    message: `Reservation ${SEED_BOOKINGS[0].referenceCode} for ${SEED_BOOKINGS[0].vehicleName} is confirmed. Handover OTP: ${SEED_BOOKINGS[0].otpCode}.`,
    category: 'BOOKING',
    targetRole: 'CUSTOMER',
    read: false,
    createdAt: '2026-12-28T09:30:00.000Z',
    actionPath: '/customer/bookings',
  },
  {
    id: 'notif-002',
    title: 'Payment Receipt Generated',
    message: `Simulated INR payment of ₹${SEED_BOOKINGS[0].totalAmount.toLocaleString('en-IN')} succeeded. GST invoice is ready to view.`,
    category: 'PAYMENT',
    targetRole: 'CUSTOMER',
    read: false,
    createdAt: '2026-12-28T08:45:00.000Z',
    actionPath: '/customer/payments',
  },
  {
    id: 'notif-003',
    title: 'Cancellation & Refund Update',
    message: `Booking ${SEED_BOOKINGS[8].referenceCode} cancellation processed. Refundable amount credited in demo mode.`,
    category: 'CANCELLATION',
    targetRole: 'CUSTOMER',
    read: false,
    createdAt: '2026-12-27T17:15:00.000Z',
    actionPath: '/customer/bookings',
  },
  {
    id: 'notif-004',
    title: 'Rescheduling Request Approved',
    message: `Your pickup window for ${SEED_BOOKINGS[1].referenceCode} has been updated. Review your revised schedule.`,
    category: 'RESCHEDULING',
    targetRole: 'CUSTOMER',
    read: false,
    createdAt: '2026-12-27T14:20:00.000Z',
    actionPath: '/customer/bookings',
  },
  {
    id: 'notif-005',
    title: 'Rental Extension Confirmed',
    message: `Return time for ${SEED_BOOKINGS[3].referenceCode} has been extended. Updated INR breakdown is available.`,
    category: 'EXTENSION',
    targetRole: 'CUSTOMER',
    read: false,
    createdAt: '2026-12-26T19:05:00.000Z',
    actionPath: '/customer/bookings',
  },
  {
    id: 'notif-006',
    title: 'Upcoming Vehicle Pickup Reminder',
    message: `Reminder: ${SEED_VEHICLES[0].name} (${SEED_VEHICLES[0].registrationNumber}) pickup is scheduled tomorrow at ${SEED_VEHICLES[0].locationName}. Bring your original DL.`,
    category: 'VEHICLE_REMINDER',
    targetRole: 'CUSTOMER',
    read: true,
    createdAt: '2026-12-26T10:00:00.000Z',
    actionPath: '/customer/bookings',
  },
  {
    id: 'notif-007',
    title: 'Weekend Offer: 15% Off Road Trips',
    message: 'Apply coupon WEEKEND15 at checkout for 15% off on 3+ day SUV and EV bookings across India.',
    category: 'PROMOTION',
    targetRole: 'CUSTOMER',
    read: true,
    createdAt: '2026-12-25T11:30:00.000Z',
    actionPath: '/customer/browse',
  },
  ...Array.from({ length: 13 }, (_, idx) => {
    const categories: AppNotification['category'][] = ['BOOKING', 'PAYMENT', 'MAINTENANCE', 'SYSTEM', 'SUPPORT', 'ALERT'];
    const cat = categories[idx % categories.length];
    return {
      id: `notif-${String(idx + 8).padStart(3, '0')}`,
      title: `${cat} Update #${idx + 8}`,
      message:
        cat === 'BOOKING'
          ? `Reservation ${SEED_BOOKINGS[idx + 2].referenceCode} requires review or handover action.`
          : cat === 'MAINTENANCE'
            ? `${SEED_VEHICLES[idx + 2].name} (${SEED_VEHICLES[idx + 2].registrationNumber}) is due for scheduled inspection.`
            : cat === 'PAYMENT'
              ? `Simulated settlement of ₹${SEED_BOOKINGS[idx + 2].totalAmount.toLocaleString('en-IN')} processed.`
              : `Platform notice: Demo mode active with full local persistence.`,
      category: cat,
      targetRole: 'ALL',
      read: idx > 1,
      createdAt: `2026-12-${String(10 + (idx % 12)).padStart(2, '0')}T09:15:00.000Z`,
    };
  }),
];

export const SEED_COUPONS: Coupon[] = [
  {
    id: 'cpn-1',
    code: 'DRIVE10',
    description: '10% off on all SUV & Sedan bookings',
    discountType: 'PERCENT',
    discountValue: 10,
    minOrderAmount: 2500,
    maxDiscount: 1500,
    validUntil: '2027-03-31',
    usageCount: 142,
    usageLimit: 500,
    active: true,
    eligibleCategories: ['CAR', 'SUV', 'LUXURY', 'VAN'],
    singleUsePerCustomer: false,
  },
  {
    id: 'cpn-2',
    code: 'EVGREEN500',
    description: 'Flat ₹500 off on Electric Vehicles',
    discountType: 'FLAT',
    discountValue: 500,
    minOrderAmount: 2000,
    maxDiscount: 500,
    validUntil: '2027-02-28',
    usageCount: 89,
    usageLimit: 300,
    active: true,
    eligibleCategories: ['ELECTRIC'],
    singleUsePerCustomer: false,
  },
  {
    id: 'cpn-3',
    code: 'WEEKEND15',
    description: '15% off on 3+ day weekend road trips',
    discountType: 'PERCENT',
    discountValue: 15,
    minOrderAmount: 5000,
    maxDiscount: 2500,
    validUntil: '2027-01-31',
    usageCount: 64,
    usageLimit: 200,
    active: true,
    singleUsePerCustomer: false,
  },
  {
    id: 'cpn-4',
    code: 'FIRSTTRIP',
    description: 'Flat ₹400 off for new trip bookings',
    discountType: 'FLAT',
    discountValue: 400,
    minOrderAmount: 1500,
    maxDiscount: 400,
    validUntil: '2027-06-30',
    usageCount: 215,
    usageLimit: 1000,
    active: true,
    singleUsePerCustomer: true,
  },
  {
    id: 'cpn-5',
    code: 'WELCOME300',
    description: 'Flat ₹300 welcome offer (Single use per customer)',
    discountType: 'FLAT',
    discountValue: 300,
    minOrderAmount: 1500,
    maxDiscount: 300,
    validUntil: '2027-06-30',
    usageCount: 310,
    usageLimit: 1000,
    active: true,
    singleUsePerCustomer: true,
  },
  {
    id: 'cpn-6',
    code: 'SUMMER25',
    description: '25% off summer seasonal promo (Expired)',
    discountType: 'PERCENT',
    discountValue: 25,
    minOrderAmount: 2000,
    maxDiscount: 2000,
    validUntil: '2026-06-30',
    usageCount: 190,
    usageLimit: 500,
    active: true,
    singleUsePerCustomer: false,
  },
];

export const SEED_COUPON_USAGES: CouponUsageRecord[] = [
  {
    id: 'cpn-use-001',
    couponId: 'cpn-5',
    couponCode: 'WELCOME300',
    customerId: 'cust-01',
    bookingId: SEED_BOOKINGS[5].id,
    bookingRef: SEED_BOOKINGS[5].referenceCode,
    discountAmount: 300,
    originalAmount: SEED_BOOKINGS[5].totalAmount + 300,
    finalAmount: SEED_BOOKINGS[5].totalAmount,
    usedAt: SEED_BOOKINGS[5].createdAt,
  },
];

export const SEED_LOYALTY_REWARDS: LoyaltyReward[] = [
  {
    id: 'rwd-1',
    title: '₹250 Instant Trip Discount',
    description: 'Flat ₹250 off any car, SUV, or two-wheeler booking over ₹1,500.',
    pointsCost: 500,
    discountType: 'FLAT',
    discountValue: 250,
    maxDiscount: 250,
    minBookingAmount: 1500,
    minTier: 'BRONZE',
    badge: '₹250 OFF',
    active: true,
  },
  {
    id: 'rwd-2',
    title: '₹600 SUV & EV Trip Credit',
    description: 'Save ₹600 on weekend SUV or Electric Vehicle rentals above ₹3,500.',
    pointsCost: 1000,
    discountType: 'FLAT',
    discountValue: 600,
    maxDiscount: 600,
    minBookingAmount: 3500,
    minTier: 'SILVER',
    badge: '₹600 OFF',
    active: true,
  },
  {
    id: 'rwd-3',
    title: '15% Loyalty Member Discount',
    description: '15% off rental subtotal (up to ₹1,200) on bookings of ₹4,000 or more.',
    pointsCost: 1400,
    discountType: 'PERCENT',
    discountValue: 15,
    maxDiscount: 1200,
    minBookingAmount: 4000,
    minTier: 'SILVER',
    badge: '15% OFF',
    active: true,
  },
  {
    id: 'rwd-4',
    title: '₹1,500 Gold Fleet Upgrade',
    description: 'Flat ₹1,500 discount on Luxury or 7-Seater MPV rentals above ₹7,000.',
    pointsCost: 2400,
    discountType: 'FLAT',
    discountValue: 1500,
    maxDiscount: 1500,
    minBookingAmount: 7000,
    minTier: 'GOLD',
    badge: 'GOLD VIP',
    active: true,
  },
];

export const SEED_LOYALTY_TRANSACTIONS: LoyaltyTransaction[] = [
  {
    id: 'ltx-001',
    customerId: 'cust-01',
    type: 'EARNED',
    points: 1200,
    title: 'Completed Rental Points',
    description: `Earned on completed trip ${SEED_BOOKINGS[5].referenceCode} (${SEED_BOOKINGS[5].vehicleName})`,
    bookingId: SEED_BOOKINGS[5].id,
    bookingRef: SEED_BOOKINGS[5].referenceCode,
    createdAt: '2026-12-10T14:00:00.000Z',
  },
  {
    id: 'ltx-002',
    customerId: 'cust-01',
    type: 'EARNED',
    points: 1000,
    title: 'Completed Rental Points',
    description: 'Earned on completed intercity trip DS-2026-1035 (Hyundai Creta SX(O))',
    bookingId: 'bkg-hist-1035',
    bookingRef: 'DS-2026-1035',
    createdAt: '2026-12-18T18:30:00.000Z',
  },
  {
    id: 'ltx-003',
    customerId: 'cust-01',
    type: 'REDEEMED',
    points: 500,
    title: 'Redeemed ₹250 Instant Trip Discount',
    description: 'Voucher RWD-SAVE250 issued for booking checkout',
    rewardId: 'rwd-1',
    createdAt: '2026-12-20T11:15:00.000Z',
  },
];

export const SEED_REDEEMED_REWARDS: RedeemedRewardVoucher[] = [
  {
    id: 'rv-001',
    rewardId: 'rwd-1',
    rewardTitle: '₹250 Instant Trip Discount',
    customerId: 'cust-01',
    voucherCode: 'RWD-SAVE250',
    pointsSpent: 500,
    discountType: 'FLAT',
    discountValue: 250,
    maxDiscount: 250,
    minBookingAmount: 1500,
    status: 'AVAILABLE',
    redeemedAt: '2026-12-20T11:15:00.000Z',
  },
];

export const SEED_SAVED_ADDRESSES: SavedAddress[] = [
  {
    id: 'addr-001',
    customerId: 'cust-01',
    label: 'HOME',
    addressLine: '14, Parkview Residency, 12th Main Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pinCode: '560038',
    landmark: 'Near Metro Pillar 42',
    isDefault: true,
    createdAt: '2026-11-10T09:00:00.000Z',
    updatedAt: '2026-11-10T09:00:00.000Z',
  },
  {
    id: 'addr-002',
    customerId: 'cust-01',
    label: 'WORK',
    addressLine: 'Tower B, EcoWorld Tech Park, Outer Ring Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    pinCode: '560103',
    landmark: 'Opposite Bellandur Gate',
    isDefault: false,
    createdAt: '2026-11-18T11:30:00.000Z',
    updatedAt: '2026-11-18T11:30:00.000Z',
  },
  {
    id: 'addr-003',
    customerId: 'cust-02',
    label: 'HOME',
    addressLine: '15, Sea Breeze Apartments, Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    pinCode: '400050',
    landmark: 'Near Pali Hill',
    isDefault: true,
    createdAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
];

export const SEED_TRANSFERS: FleetTransferRequest[] = [
  { id: 'trf-01', vehicleId: 'veh-004', vehicleName: 'Maruti Suzuki Swift ZXi+', fromBranch: 'Indiranagar Hub', toBranch: 'Koregaon Park Hub', requestedBy: 'Vikram Nair', status: 'IN_TRANSIT', requestedDate: '2026-12-17', reason: 'Weekend demand surge in Pune' },
  { id: 'trf-02', vehicleId: 'veh-011', vehicleName: 'Ather 450X Gen 3', fromBranch: 'Bandra Kurla Hub', toBranch: 'Panaji & Dabolim Hub', requestedBy: 'Vikram Nair', status: 'PENDING', requestedDate: '2026-12-18', reason: 'Goa tourist peak season allocation' },
  { id: 'trf-03', vehicleId: 'veh-006', vehicleName: 'Toyota Innova Hycross', fromBranch: 'HITEC City Station', toBranch: 'OMR Guindy Hub', requestedBy: 'Arjun Nambiar', status: 'COMPLETED', requestedDate: '2026-12-12', reason: 'Corporate group charter fulfillment' },
];

export const SEED_AUDIT_LOGS: AuditLog[] = [
  { id: 'aud-01', actorName: 'Aditya Menon', actorRole: 'SUPER_ADMIN', action: 'APPROVE_OWNER', entityType: 'VehicleOwner', entityId: 'own-01', timestamp: '2026-12-18T08:12:00.000Z', details: 'Verified GST and Fleet KYC for Kapoor Mobility LLP.' },
  { id: 'aud-02', actorName: 'Priya Deshmukh', actorRole: 'BOOKING_MANAGER', action: 'CONFIRM_BOOKING', entityType: 'Booking', entityId: 'DS-2026-1042', timestamp: '2026-12-18T09:05:00.000Z', details: 'Confirmed reservation and assigned KA-01-DS-1017.' },
  { id: 'aud-03', actorName: 'Rohan Verma', actorRole: 'OPERATIONS_STAFF', action: 'COMPLETE_INSPECTION', entityType: 'Inspection', entityId: 'insp-001', timestamp: '2026-12-18T09:45:00.000Z', details: 'Pre-rental handover checklist signed with OTP verification.' },
  { id: 'aud-04', actorName: 'Ananya Bose', actorRole: 'FINANCE_MANAGER', action: 'RELEASE_PAYOUT', entityType: 'Payment', entityId: 'pay-003', timestamp: '2026-12-18T10:10:00.000Z', details: 'Simulated owner payout batch cleared (Demo Mode).' },
];

export const SEED_FAQS: FaqItem[] = [
  { id: 'faq-1', category: 'Booking & KYC', question: 'What documents are needed to rent a vehicle on DriveSphere?', answer: 'You need a valid Indian Driving Licence (LMV for cars, MCWG/MCWOG for two-wheelers) and Aadhaar/Passport KYC verification.' },
  { id: 'faq-2', category: 'Pricing & Deposit', question: 'How does the refundable security deposit work?', answer: 'The security deposit (₹2,500–₹25,000 depending on vehicle class) is held during the rental and released within 24–48 hours after a clean return inspection.' },
  { id: 'faq-3', category: 'Cancellation', question: 'What is DriveSphere’s cancellation policy?', answer: 'Free cancellation up to 24 hours before pickup. Cancellations within 24 hours incur a 20% fee; no-shows forfeit 50% of the rental amount.' },
  { id: 'faq-4', category: 'Vehicle Owners', question: 'How can vehicle owners list their fleet on DriveSphere?', answer: 'Register as a Vehicle Owner, upload RC and insurance documents, set hourly/daily/weekly rates, and start receiving verified bookings once approved.' },
  { id: 'faq-5', category: 'Roadside Support', question: 'Is 24/7 roadside assistance included?', answer: 'Yes, every active rental includes 24/7 emergency roadside assistance (RSA), breakdown towing, and priority replacement support.' },
  { id: 'faq-6', category: 'Architecture & Demo', question: 'Are payments and authentication live in this build?', answer: 'No. This frontend phase runs against a rich local mock repository. Real authentication, payment gateways, and PostgreSQL concurrency locks are handled by the planned Java Spring Boot backend.' },
];
