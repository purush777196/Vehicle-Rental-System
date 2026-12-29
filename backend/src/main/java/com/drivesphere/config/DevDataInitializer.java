package com.drivesphere.config;

import com.drivesphere.admin.model.AuditLog;
import com.drivesphere.admin.model.StaffMemberEntity;
import com.drivesphere.admin.model.SystemSettingEntity;
import com.drivesphere.admin.repository.AuditLogRepository;
import com.drivesphere.admin.repository.StaffMemberRepository;
import com.drivesphere.admin.repository.SystemSettingRepository;
import com.drivesphere.auth.model.AccountStatus;
import com.drivesphere.auth.model.Role;
import com.drivesphere.auth.model.User;
import com.drivesphere.auth.repository.UserRepository;
import com.drivesphere.booking.model.BookingEntity;
import com.drivesphere.booking.repository.BookingRepository;
import com.drivesphere.common.util.JsonHelper;
import com.drivesphere.customer.model.CustomerAddressEntity;
import com.drivesphere.customer.model.CustomerProfileEntity;
import com.drivesphere.customer.repository.CustomerAddressRepository;
import com.drivesphere.customer.repository.CustomerProfileRepository;
import com.drivesphere.engagement.model.*;
import com.drivesphere.engagement.repository.*;
import com.drivesphere.finance.model.InvoiceEntity;
import com.drivesphere.finance.model.PaymentEntity;
import com.drivesphere.finance.repository.InvoiceRepository;
import com.drivesphere.finance.repository.PaymentRepository;
import com.drivesphere.fleet.model.BranchEntity;
import com.drivesphere.fleet.repository.BranchRepository;
import com.drivesphere.maintenance.model.MaintenanceRecordEntity;
import com.drivesphere.maintenance.model.SparePartEntity;
import com.drivesphere.maintenance.repository.MaintenanceRecordRepository;
import com.drivesphere.maintenance.repository.SparePartRepository;
import com.drivesphere.operations.model.InspectionEntity;
import com.drivesphere.operations.repository.InspectionRepository;
import com.drivesphere.owner.model.OwnerProfileEntity;
import com.drivesphere.owner.repository.OwnerProfileRepository;
import com.drivesphere.support.model.FaqEntity;
import com.drivesphere.support.model.SupportMessageEntity;
import com.drivesphere.support.model.SupportTicketEntity;
import com.drivesphere.support.repository.FaqRepository;
import com.drivesphere.support.repository.SupportMessageRepository;
import com.drivesphere.support.repository.SupportTicketRepository;
import com.drivesphere.vehicle.model.VehicleEntity;
import com.drivesphere.vehicle.repository.VehicleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
public class DevDataInitializer implements ApplicationRunner {

    private final UserRepository userRepo;
    private final PasswordEncoder passwordEncoder;
    private final BranchRepository branchRepo;
    private final CustomerProfileRepository customerRepo;
    private final CustomerAddressRepository addressRepo;
    private final OwnerProfileRepository ownerRepo;
    private final StaffMemberRepository staffRepo;
    private final VehicleRepository vehicleRepo;
    private final CouponRepository couponRepo;
    private final LoyaltyRewardRepository rewardRepo;
    private final LoyaltyTransactionRepository loyaltyTxRepo;
    private final BookingRepository bookingRepo;
    private final PaymentRepository paymentRepo;
    private final InvoiceRepository invoiceRepo;
    private final InspectionRepository inspectionRepo;
    private final MaintenanceRecordRepository maintRepo;
    private final SparePartRepository partRepo;
    private final SupportTicketRepository ticketRepo;
    private final SupportMessageRepository msgRepo;
    private final ReviewRepository reviewRepo;
    private final NotificationRepository notifRepo;
    private final FaqRepository faqRepo;
    private final SystemSettingRepository settingRepo;
    private final AuditLogRepository auditRepo;
    private final FavoriteRepository favoriteRepo;
    private final JsonHelper json;
    private final String devDemoPassword;

    public DevDataInitializer(
            UserRepository userRepo,
            PasswordEncoder passwordEncoder,
            BranchRepository branchRepo,
            CustomerProfileRepository customerRepo,
            CustomerAddressRepository addressRepo,
            OwnerProfileRepository ownerRepo,
            StaffMemberRepository staffRepo,
            VehicleRepository vehicleRepo,
            CouponRepository couponRepo,
            LoyaltyRewardRepository rewardRepo,
            LoyaltyTransactionRepository loyaltyTxRepo,
            BookingRepository bookingRepo,
            PaymentRepository paymentRepo,
            InvoiceRepository invoiceRepo,
            InspectionRepository inspectionRepo,
            MaintenanceRecordRepository maintRepo,
            SparePartRepository partRepo,
            SupportTicketRepository ticketRepo,
            SupportMessageRepository msgRepo,
            ReviewRepository reviewRepo,
            NotificationRepository notifRepo,
            FaqRepository faqRepo,
            SystemSettingRepository settingRepo,
            AuditLogRepository auditRepo,
            FavoriteRepository favoriteRepo,
            JsonHelper json,
            @Value("${app.seed.demo-password:DriveSphere@123}") String devDemoPassword
    ) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.branchRepo = branchRepo;
        this.customerRepo = customerRepo;
        this.addressRepo = addressRepo;
        this.ownerRepo = ownerRepo;
        this.staffRepo = staffRepo;
        this.vehicleRepo = vehicleRepo;
        this.couponRepo = couponRepo;
        this.rewardRepo = rewardRepo;
        this.loyaltyTxRepo = loyaltyTxRepo;
        this.bookingRepo = bookingRepo;
        this.paymentRepo = paymentRepo;
        this.invoiceRepo = invoiceRepo;
        this.inspectionRepo = inspectionRepo;
        this.maintRepo = maintRepo;
        this.partRepo = partRepo;
        this.ticketRepo = ticketRepo;
        this.msgRepo = msgRepo;
        this.reviewRepo = reviewRepo;
        this.notifRepo = notifRepo;
        this.faqRepo = faqRepo;
        this.settingRepo = settingRepo;
        this.auditRepo = auditRepo;
        this.favoriteRepo = favoriteRepo;
        this.json = json;
        this.devDemoPassword = devDemoPassword;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (branchRepo.count() > 0) {
            return;
        }

        seedSettings();
        seedBranches();
        User custUser = ensureUser("Aarav Sharma", "aarav.sharma@example.in", "+91 98765 00001", "Bengaluru", Role.CUSTOMER);
        User cust2User = ensureUser("Priya Nair", "priya.nair@example.in", "+91 98765 00002", "Mumbai", Role.CUSTOMER);
        User ownUser = ensureUser("Rajesh Kapoor", "rajesh.kapoor@example.in", "+91 98201 20001", "Bengaluru", Role.VEHICLE_OWNER);
        User own2User = ensureUser("Karan Singhania", "karan.singhania@example.in", "+91 98201 20002", "Mumbai", Role.VEHICLE_OWNER);

        User fleetUser = ensureUser("Vikram Nair", "vikram.nair@drivesphere.in", "+91 98450 11001", "Bengaluru", Role.FLEET_MANAGER);
        User bookingMgrUser = ensureUser("Priya Deshmukh", "priya.deshmukh@drivesphere.in", "+91 98450 11002", "Mumbai", Role.BOOKING_MANAGER);
        User opsUser = ensureUser("Rohan Verma", "rohan.verma@drivesphere.in", "+91 98450 11003", "Bengaluru", Role.OPERATIONS_STAFF);
        User maintUser = ensureUser("Suresh Iyer", "suresh.iyer@drivesphere.in", "+91 98450 11004", "Chennai", Role.MAINTENANCE_MANAGER);
        User finUser = ensureUser("Ananya Bose", "ananya.bose@drivesphere.in", "+91 98450 11005", "Mumbai", Role.FINANCE_MANAGER);
        User supUser = ensureUser("Meera Joshi", "meera.joshi@drivesphere.in", "+91 98450 11006", "Pune", Role.CUSTOMER_SUPPORT);
        User anaUser = ensureUser("Kabir Malhotra", "kabir.malhotra@drivesphere.in", "+91 98450 11007", "New Delhi", Role.ANALYTICS_MANAGER);
        User adminUser = ensureUser("Aditya Menon", "aditya.menon@drivesphere.in", "+91 98450 11008", "Bengaluru", Role.SUPER_ADMIN);

        seedCustomers(custUser, cust2User);
        seedOwners(ownUser, own2User);
        seedStaff(fleetUser, bookingMgrUser, opsUser, maintUser, finUser, supUser, anaUser, adminUser);
        seedVehicles();
        seedCouponsAndLoyalty();
        seedBookingsAndFinance();
        seedMaintenanceAndParts();
        seedSupportAndFaqs();
        seedEngagementAndAudit(adminUser);
    }

    private User ensureUser(String name, String email, String phone, String city, Role role) {
        return userRepo.findByEmailIgnoreCase(email).orElseGet(() -> {
            User u = new User();
            u.setName(name);
            u.setEmail(email);
            u.setPhone(phone);
            u.setCity(city);
            u.setPasswordHash(passwordEncoder.encode(devDemoPassword));
            u.setRole(role);
            u.setStatus(AccountStatus.ACTIVE);
            return userRepo.save(u);
        });
    }

    private void seedSettings() {
        saveSetting("PLATFORM_COMMISSION_PERCENT", "15");
        saveSetting("TAX_RATE_PERCENT", "18");
        saveSetting("CANCELLATION_FEE_24H_PERCENT", "25");
        saveSetting("DEFAULT_SECURITY_DEPOSIT", "5000");
    }

    private void saveSetting(String key, String val) {
        SystemSettingEntity s = new SystemSettingEntity();
        s.setSettingKey(key);
        s.setSettingValue(val);
        s.setUpdatedBy("system-init");
        settingRepo.save(s);
    }

    private void seedBranches() {
        branchRepo.saveAll(List.of(
                branch("br-blr", "Indiranagar Hub", "Bengaluru", "Karnataka", "100 Feet Road, Indiranagar, Bengaluru 560038", "+91 80 4123 7890", "Vikram Nair", 45, 18, "12.9784", "77.6408"),
                branch("br-bom", "Bandra Kurla Hub", "Mumbai", "Maharashtra", "G Block, BKC, Bandra East, Mumbai 400051", "+91 22 4890 1234", "Priya Deshmukh", 40, 14, "19.0653", "72.8682"),
                branch("br-del", "Connaught Place & Aerocity", "New Delhi", "Delhi", "Aerocity Hospitality District, New Delhi 110037", "+91 11 4567 8901", "Kabir Malhotra", 38, 12, "28.5562", "77.1000"),
                branch("br-hyd", "HITEC City Station", "Hyderabad", "Telangana", "Madhapur Main Rd, HITEC City, Hyderabad 500081", "+91 40 4211 5600", "Deepika Nair", 30, 10, "17.4435", "78.3772"),
                branch("br-maa", "OMR Guindy Hub", "Chennai", "Tamil Nadu", "Rajiv Gandhi Salai, OMR, Chennai 600096", "+91 44 4321 9800", "Arjun Nambiar", 28, 9, "12.9716", "80.2432"),
                branch("br-pnq", "Koregaon Park Hub", "Pune", "Maharashtra", "Lane 7, Koregaon Park, Pune 411001", "+91 20 4678 1122", "Nilesh Shinde", 26, 8, "18.5362", "73.8940")
        ));
    }

    private BranchEntity branch(String id, String name, String city, String state, String addr, String phone, String mgr, int cap, int active, String lat, String lng) {
        BranchEntity b = new BranchEntity();
        b.setId(id); b.setName(name); b.setCity(city); b.setState(state); b.setAddress(addr);
        b.setPhone(phone); b.setOpeningHours("06:00 AM - 11:00 PM"); b.setManagerName(mgr);
        b.setCapacity(cap); b.setActiveVehicles(active); b.setLat(new BigDecimal(lat)); b.setLng(new BigDecimal(lng));
        b.setActive(true);
        return b;
    }

    private void seedCustomers(User c1User, User c2User) {
        CustomerProfileEntity c1 = new CustomerProfileEntity();
        c1.setId("cust-01");
        c1.setUserId(c1User.getId());
        c1.setName(c1User.getName());
        c1.setEmail(c1User.getEmail());
        c1.setPhone(c1User.getPhone());
        c1.setDateOfBirth("1995-07-14");
        c1.setCity("Bengaluru");
        c1.setState("Karnataka");
        c1.setPinCode("560038");
        c1.setAddress("42, 12th Main Road, HAL 2nd Stage, Indiranagar");
        c1.setDrivingLicenceNumber("KA01 20210045123");
        c1.setDrivingLicenceIssueDate("2021-04-10");
        c1.setDrivingLicenceExpiry("2031-04-09");
        c1.setDrivingLicenceCategory("LMV_MCWG");
        c1.setLicencePreviewLabel("aarav-dl-front.jpg");
        c1.setLicenceBackLabel("aarav-dl-back.jpg");
        c1.setVerificationStatus("VERIFIED");
        c1.setEmergencyContactName("Riya Sharma");
        c1.setEmergencyContactPhone("+91 98765 99101");
        c1.setJoinedDate("2025-02-12");
        c1.setTotalBookings(3);
        c1.setTotalSpend(new BigDecimal("19850"));
        c1.setLoyaltyTier("GOLD");
        c1.setSavedPaymentMasksJson(json.toJson(List.of("UPI: aarav@okicici", "Card ending 4242")));

        CustomerProfileEntity c2 = new CustomerProfileEntity();
        c2.setId("cust-02");
        c2.setUserId(c2User.getId());
        c2.setName(c2User.getName());
        c2.setEmail(c2User.getEmail());
        c2.setPhone(c2User.getPhone());
        c2.setDateOfBirth("1997-03-22");
        c2.setCity("Mumbai");
        c2.setState("Maharashtra");
        c2.setPinCode("400051");
        c2.setAddress("18B, Pali Hill Residency, Bandra West");
        c2.setDrivingLicenceNumber("MH02 20220018745");
        c2.setDrivingLicenceExpiry("2032-08-19");
        c2.setVerificationStatus("PENDING");
        c2.setEmergencyContactName("Vikram Nair");
        c2.setEmergencyContactPhone("+91 98765 99102");
        c2.setJoinedDate("2025-08-05");
        c2.setLoyaltyTier("SILVER");

        customerRepo.saveAll(List.of(c1, c2));

        CustomerAddressEntity a1 = new CustomerAddressEntity();
        a1.setId("addr-001"); a1.setCustomerId("cust-01"); a1.setLabel("HOME");
        a1.setAddressLine("42, 12th Main Road, HAL 2nd Stage, Indiranagar");
        a1.setCity("Bengaluru"); a1.setState("Karnataka"); a1.setPinCode("560038");
        a1.setLandmark("Near Metro Station"); a1.setDefault(true);

        CustomerAddressEntity a2 = new CustomerAddressEntity();
        a2.setId("addr-002"); a2.setCustomerId("cust-01"); a2.setLabel("WORK");
        a2.setAddressLine("Tower B, RMZ Ecoworld, Outer Ring Road");
        a2.setCity("Bengaluru"); a2.setState("Karnataka"); a2.setPinCode("560103");
        a2.setLandmark("Bellandur Gate"); a2.setDefault(false);

        addressRepo.saveAll(List.of(a1, a2));
    }

    private void seedOwners(User o1User, User o2User) {
        OwnerProfileEntity o1 = new OwnerProfileEntity();
        o1.setId("own-01"); o1.setUserId(o1User.getId()); o1.setName(o1User.getName());
        o1.setEmail(o1User.getEmail()); o1.setPhone(o1User.getPhone());
        o1.setBusinessName("Kapoor Mobility LLP");
        o1.setBusinessRegistrationNumber("U63090KA2024PTC101");
        o1.setGstNumber("29AABCK1234F1Z5"); o1.setPanNumber("AABCK1234F");
        o1.setBankAccountLast4("8841"); o1.setBusinessAddress("78, CMH Road, Indiranagar");
        o1.setCity("Bengaluru"); o1.setState("Karnataka"); o1.setPinCode("560038");
        o1.setVerificationStatus("VERIFIED"); o1.setJoinedDate("2024-06-15");
        o1.setTotalVehicles(8); o1.setTotalEarnings(new BigDecimal("184000"));
        o1.setPendingPayout(new BigDecimal("24500"));

        OwnerProfileEntity o2 = new OwnerProfileEntity();
        o2.setId("own-02"); o2.setUserId(o2User.getId()); o2.setName(o2User.getName());
        o2.setEmail(o2User.getEmail()); o2.setPhone(o2User.getPhone());
        o2.setBusinessName("Singhania Urban Fleet");
        o2.setGstNumber("27AABCS5678G1Z2"); o2.setBankAccountLast4("3319");
        o2.setBusinessAddress("12, Linking Road, Bandra"); o2.setCity("Mumbai"); o2.setState("Maharashtra"); o2.setPinCode("400050");
        o2.setVerificationStatus("VERIFIED"); o2.setJoinedDate("2024-09-20");
        o2.setTotalVehicles(6); o2.setTotalEarnings(new BigDecimal("142000"));
        o2.setPendingPayout(new BigDecimal("18000"));

        ownerRepo.saveAll(List.of(o1, o2));
    }

    private void seedStaff(User... users) {
        String[] branches = {"br-blr", "br-bom", "br-blr", "br-maa", "br-bom", "br-pnq", "br-del", "br-blr"};
        String[] branchNames = {"Indiranagar Hub", "Bandra Kurla Hub", "Indiranagar Hub", "OMR Guindy Hub", "Bandra Kurla Hub", "Koregaon Park Hub", "Connaught Place & Aerocity", "Indiranagar Hub"};
        for (int i = 0; i < users.length; i++) {
            User u = users[i];
            StaffMemberEntity s = new StaffMemberEntity();
            s.setId("staff-" + String.format("%02d", i + 1));
            s.setUserId(u.getId());
            s.setName(u.getName());
            s.setEmail(u.getEmail());
            s.setPhone(u.getPhone());
            s.setRole(u.getRole().name());
            s.setBranchId(branches[i]);
            s.setBranchName(branchNames[i]);
            s.setDepartment(u.getRole().name().replace("_", " "));
            s.setJoinedDate("2024-04-01");
            s.setStatus("ACTIVE");
            staffRepo.save(s);
        }
    }

    private void seedVehicles() {
        List<VehicleEntity> list = List.of(
                veh("veh-001", "own-01", "Rajesh Kapoor", "br-blr", "Hyundai Creta SX(O)", "Hyundai", "Creta", 2025, "SUV", "DIESEL", "AUTOMATIC", 5, "KA-01-DS-1001", "Bengaluru", "Indiranagar Hub", "AVAILABLE", "APPROVED", 3400, "/images/suv.svg", true, true, 48),
                veh("veh-002", "own-01", "Rajesh Kapoor", "br-blr", "Tata Nexon EV Max", "Tata", "Nexon EV", 2025, "ELECTRIC", "ELECTRIC", "AUTOMATIC", 5, "KA-01-DS-1002", "Bengaluru", "Indiranagar Hub", "AVAILABLE", "APPROVED", 3100, "/images/ev.svg", true, true, 42),
                veh("veh-003", "own-02", "Karan Singhania", "br-bom", "Mahindra XUV700 AX7", "Mahindra", "XUV700", 2025, "SUV", "DIESEL", "AUTOMATIC", 7, "MH-01-DS-2001", "Mumbai", "Bandra Kurla Hub", "AVAILABLE", "APPROVED", 4500, "/images/suv.svg", true, true, 54),
                veh("veh-004", "own-01", "Rajesh Kapoor", "br-blr", "Honda City ZX CVT", "Honda", "City", 2024, "CAR", "PETROL", "AUTOMATIC", 5, "KA-01-DS-1003", "Bengaluru", "Indiranagar Hub", "AVAILABLE", "APPROVED", 2600, "/images/car.svg", false, true, 39),
                veh("veh-005", "own-02", "Karan Singhania", "br-del", "BMW 330i M Sport", "BMW", "3 Series", 2025, "LUXURY", "PETROL", "AUTOMATIC", 5, "DL-01-DS-3001", "New Delhi", "Connaught Place & Aerocity", "AVAILABLE", "APPROVED", 9500, "/images/luxury.svg", true, false, 27),
                veh("veh-006", "own-01", "Rajesh Kapoor", "br-pnq", "Royal Enfield Himalayan 450", "Royal Enfield", "Himalayan", 2025, "BIKE", "PETROL", "MANUAL", 2, "MH-12-DS-4001", "Pune", "Koregaon Park Hub", "AVAILABLE", "APPROVED", 1500, "/images/bike.svg", false, true, 63),
                veh("veh-007", "own-02", "Karan Singhania", "br-hyd", "Ather 450X Gen 3", "Ather", "450X", 2025, "SCOOTER", "ELECTRIC", "AUTOMATIC", 2, "TS-09-DS-5001", "Hyderabad", "HITEC City Station", "AVAILABLE", "APPROVED", 850, "/images/scooter.svg", false, false, 58),
                veh("veh-008", "own-01", "Rajesh Kapoor", "br-maa", "Toyota Innova Hycross", "Toyota", "Innova", 2025, "VAN", "HYBRID", "AUTOMATIC", 7, "TN-01-DS-6001", "Chennai", "OMR Guindy Hub", "AVAILABLE", "APPROVED", 4800, "/images/van.svg", true, true, 36),
                veh("veh-009", "own-02", "Karan Singhania", "br-bom", "Force Urbania Traveler", "Force", "Urbania", 2024, "COMMERCIAL", "DIESEL", "MANUAL", 13, "MH-01-DS-7001", "Mumbai", "Bandra Kurla Hub", "AVAILABLE", "APPROVED", 6200, "/images/commercial.svg", false, false, 21),
                veh("veh-010", "own-01", "Rajesh Kapoor", "br-blr", "Maruti Swift ZXi+", "Maruti Suzuki", "Swift", 2024, "CAR", "PETROL", "MANUAL", 5, "KA-01-DS-1009", "Bengaluru", "Indiranagar Hub", "MAINTENANCE", "APPROVED", 1900, "/images/car.svg", false, false, 31),
                veh("veh-011", "own-02", "Karan Singhania", "br-bom", "Kia Carens Luxury+", "Kia", "Carens", 2025, "VAN", "DIESEL", "AUTOMATIC", 7, "MH-01-DS-2011", "Mumbai", "Bandra Kurla Hub", "PENDING_APPROVAL", "PENDING", 3900, "/images/van.svg", false, false, 0)
        );
        vehicleRepo.saveAll(list);
    }

    private VehicleEntity veh(
            String id, String ownerId, String ownerName, String branchId, String name, String brand, String model,
            int year, String cat, String fuel, String trans, int seats, String reg, String city, String loc,
            String status, String approvalStatus, int daily, String img, boolean feat, boolean rec, int trips
    ) {
        VehicleEntity v = new VehicleEntity();
        v.setId(id); v.setOwnerId(ownerId); v.setOwnerName(ownerName); v.setBranchId(branchId);
        v.setName(name); v.setBrand(brand); v.setModel(model); v.setYear(year);
        v.setCategory(cat); v.setFuelType(fuel); v.setTransmission(trans); v.setSeatingCapacity(seats);
        v.setRegistrationNumber(reg); v.setRegistrationExpiry("2035-06-30");
        v.setChassisNumber("CHS" + id.toUpperCase() + "2025"); v.setColor("Midnight Blue");
        v.setOdometerKm(14500); v.setFuelLevelPercent(92); v.setCity(city); v.setLocationName(loc);
        v.setStatus(status); v.setApprovalStatus(approvalStatus); v.setApprovalSubmittedAt("2026-12-01");
        v.setRating(new BigDecimal("4.8")); v.setReviewCount(14); v.setTotalTrips(trips);
        v.setImagesJson(json.toJson(List.of(img)));
        v.setFeaturesJson(json.toJson(List.of("ABS", "Airbags", "Apple CarPlay", "Climate Control", "FASTag Enabled")));
        BigDecimal d = BigDecimal.valueOf(daily);
        v.setDailyRate(d);
        v.setHourlyRate(d.divide(BigDecimal.valueOf(8), 0, java.math.RoundingMode.HALF_UP));
        v.setWeeklyRate(d.multiply(new BigDecimal("6.2")).setScale(0, java.math.RoundingMode.HALF_UP));
        v.setMonthlyRate(d.multiply(new BigDecimal("23")).setScale(0, java.math.RoundingMode.HALF_UP));
        v.setSecurityDeposit("LUXURY".equals(cat) ? new BigDecimal("25000") : new BigDecimal("5000"));
        v.setInsuranceProvider("HDFC ERGO General"); v.setInsurancePolicyNumber("POL-" + reg);
        v.setInsuranceExpiry("2027-11-30"); v.setLastServiceDate("2026-11-15");
        v.setDescription(year + " " + name + " maintained at " + loc + " with 24/7 roadside assistance.");
        v.setFeatured(feat); v.setRecommended(rec);
        return v;
    }

    private void seedCouponsAndLoyalty() {
        CouponEntity c1 = new CouponEntity();
        c1.setId("cpn-01"); c1.setCode("DRIVE10"); c1.setDescription("Flat 10% off up to ₹1,500 on rentals above ₹2,000");
        c1.setDiscountType("PERCENT"); c1.setDiscountValue(new BigDecimal("10")); c1.setMaxDiscount(new BigDecimal("1500"));
        c1.setMinOrderAmount(new BigDecimal("2000")); c1.setValidFrom("2026-01-01"); c1.setValidUntil("2027-12-31");
        c1.setUsageLimit(500); c1.setUsageCount(12); c1.setActive(true);

        CouponEntity c2 = new CouponEntity();
        c2.setId("cpn-02"); c2.setCode("WEEKEND500"); c2.setDescription("Flat ₹500 instant discount on weekend SUV & EV trips");
        c2.setDiscountType("FLAT"); c2.setDiscountValue(new BigDecimal("500")); c2.setMaxDiscount(new BigDecimal("500"));
        c2.setMinOrderAmount(new BigDecimal("3000")); c2.setValidFrom("2026-01-01"); c2.setValidUntil("2027-12-31");
        c2.setUsageLimit(300); c2.setUsageCount(4); c2.setActive(true);
        couponRepo.saveAll(List.of(c1, c2));

        LoyaltyRewardEntity r1 = new LoyaltyRewardEntity();
        r1.setId("rew-01"); r1.setTitle("₹500 Rental Discount Voucher");
        r1.setDescription("Redeem 500 points for ₹500 off bookings above ₹2,500.");
        r1.setPointsCost(500); r1.setDiscountType("FLAT"); r1.setDiscountValue(new BigDecimal("500"));
        r1.setMaxDiscount(new BigDecimal("500")); r1.setMinBookingAmount(new BigDecimal("2500"));
        r1.setMinTier("BRONZE"); r1.setBadge("Popular"); r1.setActive(true);

        LoyaltyRewardEntity r2 = new LoyaltyRewardEntity();
        r2.setId("rew-02"); r2.setTitle("15% Gold Member Trip Discount");
        r2.setDescription("Save 15% (up to ₹2,000) on your next DriveSphere trip.");
        r2.setPointsCost(1200); r2.setDiscountType("PERCENT"); r2.setDiscountValue(new BigDecimal("15"));
        r2.setMaxDiscount(new BigDecimal("2000")); r2.setMinBookingAmount(new BigDecimal("4000"));
        r2.setMinTier("SILVER"); r2.setBadge("Best Value"); r2.setActive(true);
        rewardRepo.saveAll(List.of(r1, r2));

        LoyaltyTransactionEntity lt = new LoyaltyTransactionEntity();
        lt.setId("ltx-seed-01"); lt.setCustomerId("cust-01"); lt.setType("EARNED");
        lt.setPoints(1650); lt.setTitle("Welcome & Completed Trip Bonus");
        lt.setDescription("Points earned across completed DriveSphere rentals");
        lt.setBookingId("bkg-003"); lt.setBookingRef("DS-2026-1043");
        loyaltyTxRepo.save(lt);
    }

    private void seedBookingsAndFinance() {
        Instant now = Instant.now();

        BookingEntity b1 = buildBooking("bkg-001", "DS-2026-1041", "veh-001", "Hyundai Creta SX(O)", "SUV", "KA-01-DS-1001",
                "cust-01", "Aarav Sharma", "+91 98765 00001", "own-01", "br-blr", "Indiranagar Hub",
                now.plus(2, ChronoUnit.DAYS), now.plus(4, ChronoUnit.DAYS), "CONFIRMED", "PAID",
                new BigDecimal("6800"), new BigDecimal("680"), new BigDecimal("1102"), new BigDecimal("7222"), "4812");

        BookingEntity b2 = buildBooking("bkg-002", "DS-2026-1042", "veh-002", "Tata Nexon EV Max", "ELECTRIC", "KA-01-DS-1002",
                "cust-01", "Aarav Sharma", "+91 98765 00001", "own-01", "br-blr", "Indiranagar Hub",
                now.minus(1, ChronoUnit.DAYS), now.plus(2, ChronoUnit.DAYS), "ACTIVE", "PAID",
                new BigDecimal("9300"), BigDecimal.ZERO, new BigDecimal("1674"), new BigDecimal("10974"), "5520");

        BookingEntity b3 = buildBooking("bkg-003", "DS-2026-1043", "veh-003", "Mahindra XUV700 AX7", "SUV", "MH-01-DS-2001",
                "cust-01", "Aarav Sharma", "+91 98765 00001", "own-02", "br-bom", "Bandra Kurla Hub",
                now.minus(12, ChronoUnit.DAYS), now.minus(10, ChronoUnit.DAYS), "COMPLETED", "PAID",
                new BigDecimal("9000"), new BigDecimal("500"), new BigDecimal("1530"), new BigDecimal("10030"), "7741");

        BookingEntity b4 = buildBooking("bkg-004", "DS-2026-1044", "veh-004", "Honda City ZX CVT", "CAR", "KA-01-DS-1003",
                "cust-02", "Priya Nair", "+91 98765 00002", "own-01", "br-blr", "Indiranagar Hub",
                now.plus(5, ChronoUnit.DAYS), now.plus(7, ChronoUnit.DAYS), "PENDING", "PENDING",
                new BigDecimal("5200"), BigDecimal.ZERO, new BigDecimal("936"), new BigDecimal("6136"), "3109");

        bookingRepo.saveAll(List.of(b1, b2, b3, b4));

        PaymentEntity p1 = payment("pay-001", "INV-DS-2026-1041", b1, "RENTAL_PAYMENT", "UPI", b1.getTotalAmount(), b1.getTaxAmount());
        PaymentEntity p2 = payment("pay-002", "INV-DS-2026-1042", b2, "RENTAL_PAYMENT", "NET_BANKING", b2.getTotalAmount(), b2.getTaxAmount());
        PaymentEntity p3 = payment("pay-003", "INV-DS-2026-1043", b3, "RENTAL_PAYMENT", "CARD_SIMULATED", b3.getTotalAmount(), b3.getTaxAmount());
        paymentRepo.saveAll(List.of(p1, p2, p3));

        invoiceRepo.saveAll(List.of(
                invoice("inv-001", "INV-DS-2026-1041", b1),
                invoice("inv-002", "INV-DS-2026-1042", b2),
                invoice("inv-003", "INV-DS-2026-1043", b3)
        ));

        InspectionEntity insp = new InspectionEntity();
        insp.setId("insp-001"); insp.setBookingId(b2.getId()); insp.setBookingRef(b2.getReferenceCode());
        insp.setVehicleId(b2.getVehicleId()); insp.setVehicleName(b2.getVehicleName());
        insp.setType("PRE_RENTAL"); insp.setInspectorName("Rohan Verma");
        insp.setOdometerKm(14500); insp.setFuelLevelPercent(96); insp.setCleanlinessRating(5);
        insp.setDamageNotes("Clean exterior and cabin; battery at 96%");
        insp.setEvidenceLabelsJson(json.toJson(List.of("front-bumper.jpg", "odometer.jpg")));
        inspectionRepo.save(insp);
    }

    private BookingEntity buildBooking(
            String id, String ref, String vehId, String vehName, String cat, String reg,
            String custId, String custName, String custPhone, String ownId, String brId, String loc,
            Instant pickup, Instant ret, String status, String payStatus,
            BigDecimal base, BigDecimal disc, BigDecimal tax, BigDecimal total, String otp
    ) {
        BookingEntity b = new BookingEntity();
        b.setId(id); b.setReferenceCode(ref); b.setVehicleId(vehId); b.setVehicleName(vehName);
        b.setVehicleCategory(cat); b.setVehicleRegistration(reg); b.setCustomerId(custId);
        b.setCustomerName(custName); b.setCustomerPhone(custPhone); b.setOwnerId(ownId);
        b.setBranchId(brId); b.setPickupLocation(loc); b.setReturnLocation(loc);
        b.setPickupDate(pickup); b.setReturnDate(ret); b.setDurationType("DAILY");
        b.setDurationUnits(2); b.setStatus(status); b.setPaymentStatus(payStatus);
        b.setInsurancePlan("BASIC"); b.setBaseAmount(base); b.setDiscountAmount(disc);
        b.setTaxAmount(tax); b.setSecurityDeposit(new BigDecimal("5000"));
        b.setTotalAmount(total); b.setOtpCode(otp);
        b.setTimelineJson(json.toJson(List.of(
                Map.of("status", status, "timestamp", Instant.now().toString(), "actor", "System", "note", "Seeded booking (" + status + ")")
        )));
        return b;
    }

    private PaymentEntity payment(String id, String invNo, BookingEntity b, String type, String method, BigDecimal amt, BigDecimal tax) {
        PaymentEntity p = new PaymentEntity();
        p.setId(id); p.setInvoiceNumber(invNo); p.setBookingId(b.getId()); p.setBookingRef(b.getReferenceCode());
        p.setCustomerId(b.getCustomerId()); p.setCustomerName(b.getCustomerName()); p.setOwnerId(b.getOwnerId());
        p.setType(type); p.setMethod(method); p.setAmount(amt); p.setTaxAmount(tax);
        p.setCommissionAmount(b.getBaseAmount().multiply(new BigDecimal("0.15")));
        p.setStatus("SUCCESS"); p.setReferenceId("SANDBOX-SEED-" + id.toUpperCase());
        p.setNotes("Seeded sandbox transaction");
        return p;
    }

    private InvoiceEntity invoice(String id, String invNo, BookingEntity b) {
        InvoiceEntity i = new InvoiceEntity();
        i.setId(id); i.setInvoiceNumber(invNo); i.setBookingId(b.getId()); i.setBookingRef(b.getReferenceCode());
        i.setCustomerId(b.getCustomerId()); i.setCustomerName(b.getCustomerName()); i.setVehicleName(b.getVehicleName());
        i.setBaseAmount(b.getBaseAmount()); i.setDiscountAmount(b.getDiscountAmount()); i.setTaxAmount(b.getTaxAmount());
        i.setTotalAmount(b.getTotalAmount()); i.setSecurityDeposit(b.getSecurityDeposit());
        i.setPaidAmount(b.getTotalAmount()); i.setPaymentStatus("PAID");
        return i;
    }

    private void seedMaintenanceAndParts() {
        MaintenanceRecordEntity m = new MaintenanceRecordEntity();
        m.setId("mnt-001"); m.setVehicleId("veh-010"); m.setVehicleName("Maruti Swift ZXi+");
        m.setVehicleRegistration("KA-01-DS-1009"); m.setType("Brake Pad & 20k Service");
        m.setPriority("HIGH"); m.setStatus("IN_PROGRESS"); m.setServiceCenter("Indiranagar Authorised Bay");
        m.setTechnicianName("Suresh Iyer"); m.setScheduledDate("2026-12-29");
        m.setEstimatedCost(new BigDecimal("5400")); m.setOdometerAtService(20150);
        m.setDescription("Front brake pad replacement and synthetic oil change");
        m.setPartsUsedJson(json.toJson(List.of("DS-BRK-01", "DS-OIL-5W30")));
        maintRepo.save(m);

        SparePartEntity sp = new SparePartEntity();
        sp.setId("prt-01"); sp.setSku("DS-BRK-01"); sp.setName("Ceramic Front Brake Pad Set");
        sp.setCategory("Brakes"); sp.setStockQty(18); sp.setReorderLevel(8);
        sp.setUnitCost(new BigDecimal("2450")); sp.setSupplier("Bosch Auto India");
        partRepo.save(sp);
    }

    private void seedSupportAndFaqs() {
        SupportTicketEntity t1 = new SupportTicketEntity();
        t1.setId("tkt-001"); t1.setTicketNumber("TKT-8098"); t1.setCustomerId("cust-01");
        t1.setCustomerName("Aarav Sharma"); t1.setBookingRef("DS-2026-1041");
        t1.setCategory("PAYMENT"); t1.setPriority("HIGH"); t1.setStatus("IN_PROGRESS");
        t1.setAssignedTo("Meera Joshi"); t1.setSubject("GST billing confirmation for DS-2026-1041");
        t1.setDescription("Please confirm GST breakdown on my downloadable invoice.");
        ticketRepo.save(t1);

        SupportMessageEntity m1 = new SupportMessageEntity();
        m1.setId("msg-001"); m1.setTicketId(t1.getId()); m1.setSenderName("Aarav Sharma");
        m1.setSenderRole("CUSTOMER"); m1.setMessage(t1.getDescription()); m1.setInternal(false);

        SupportMessageEntity m2 = new SupportMessageEntity();
        m2.setId("msg-002"); m2.setTicketId(t1.getId()); m2.setSenderName("Meera Joshi");
        m2.setSenderRole("SUPPORT"); m2.setMessage("Hi Aarav, GST 18% breakdown is visible on your PDF invoice."); m2.setInternal(false);

        SupportMessageEntity m3 = new SupportMessageEntity();
        m3.setId("msg-003"); m3.setTicketId(t1.getId()); m3.setSenderName("Meera Joshi");
        m3.setSenderRole("SUPPORT"); m3.setMessage("INTERNAL NOTE: Verified against finance ledger."); m3.setInternal(true);
        msgRepo.saveAll(List.of(m1, m2, m3));

        FaqEntity f1 = new FaqEntity();
        f1.setId("faq-01"); f1.setCategory("Booking");
        f1.setQuestion("What documents are required for pickup?");
        f1.setAnswer("A verified Driving Licence (original at pickup) and matching government ID.");
        f1.setSortOrder(1);
        faqRepo.save(f1);
    }

    private void seedEngagementAndAudit(User adminUser) {
        FavoriteEntity fav = new FavoriteEntity();
        fav.setCustomerId("cust-01");
        fav.setVehicleId("veh-001");
        favoriteRepo.save(fav);

        ReviewEntity rev = new ReviewEntity();
        rev.setId("rev-001"); rev.setVehicleId("veh-003"); rev.setVehicleName("Mahindra XUV700 AX7");
        rev.setBookingId("bkg-003"); rev.setCustomerId("cust-01"); rev.setCustomerName("Aarav Sharma");
        rev.setRating(5); rev.setTitle("Spotless SUV and smooth pickup");
        rev.setComment("BKC pickup took under 5 minutes. Great highway stability and clean cabin.");
        rev.setVerifiedRental(true);
        reviewRepo.save(rev);

        NotificationEntity n1 = new NotificationEntity();
        n1.setId("notif-001"); n1.setUserId("cust-01"); n1.setTargetRole("CUSTOMER");
        n1.setTitle("Booking Confirmed: DS-2026-1041");
        n1.setMessage("Your Hyundai Creta SX(O) reservation is confirmed. Handover OTP: 4812.");
        n1.setCategory("BOOKING"); n1.setActionPath("/customer/bookings");
        notifRepo.save(n1);

        AuditLog log = new AuditLog();
        log.setActorId(adminUser.getId());
        log.setActorEmail(adminUser.getEmail());
        log.setActorRole("SUPER_ADMIN");
        log.setAction("SYSTEM_BASELINE_INITIALIZED");
        log.setTargetType("PLATFORM");
        log.setTargetId("TCMAJA1289");
        log.setDetails("Initialized DriveSphere reference data");
        auditRepo.save(log);
    }
}
