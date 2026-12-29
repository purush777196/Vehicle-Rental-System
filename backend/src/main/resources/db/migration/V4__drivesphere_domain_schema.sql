-- PR 094+: DriveSphere Complete Domain Schema (TCMAJA1289)
-- Uses NUMERIC(12,2) for all authoritative monetary values and TIMESTAMPTZ for timestamps.

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(64)  NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ  NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pwd_reset_user ON password_reset_tokens(user_id);

CREATE TABLE IF NOT EXISTS branches (
    id              VARCHAR(32) PRIMARY KEY,
    name            VARCHAR(120) NOT NULL,
    city            VARCHAR(80)  NOT NULL,
    state           VARCHAR(80)  NOT NULL,
    address         VARCHAR(255) NOT NULL,
    phone           VARCHAR(32)  NOT NULL,
    opening_hours   VARCHAR(80)  NOT NULL,
    manager_name    VARCHAR(100) NOT NULL,
    capacity        INTEGER      NOT NULL DEFAULT 20,
    active_vehicles INTEGER      NOT NULL DEFAULT 0,
    lat             NUMERIC(9,6) NOT NULL DEFAULT 0,
    lng             NUMERIC(9,6) NOT NULL DEFAULT 0,
    active          BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS customer_profiles (
    id                              VARCHAR(64) PRIMARY KEY,
    user_id                         UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    name                            VARCHAR(100) NOT NULL,
    email                           VARCHAR(160) NOT NULL UNIQUE,
    phone                           VARCHAR(24)  NOT NULL,
    date_of_birth                   VARCHAR(20),
    city                            VARCHAR(80),
    state                           VARCHAR(80),
    pin_code                        VARCHAR(12),
    address                         VARCHAR(255),
    driving_licence_number          VARCHAR(40),
    driving_licence_issue_date      VARCHAR(20),
    driving_licence_expiry          VARCHAR(20),
    driving_licence_category        VARCHAR(24),
    licence_preview_label           VARCHAR(255),
    licence_back_label              VARCHAR(255),
    verification_status             VARCHAR(24)  NOT NULL DEFAULT 'NOT_SUBMITTED',
    verification_submitted_at       VARCHAR(40),
    verification_reviewed_at        VARCHAR(40),
    verification_rejection_reason   TEXT,
    emergency_contact_name          VARCHAR(100),
    emergency_contact_phone         VARCHAR(24),
    joined_date                     VARCHAR(20),
    total_bookings                  INTEGER      NOT NULL DEFAULT 0,
    total_spend                     NUMERIC(12,2) NOT NULL DEFAULT 0,
    loyalty_tier                    VARCHAR(20)  NOT NULL DEFAULT 'BRONZE',
    status                          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    saved_payment_masks_json        TEXT         NOT NULL DEFAULT '[]',
    notification_preferences_json   TEXT         NOT NULL DEFAULT '{}',
    created_at                      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_profiles_user ON customer_profiles(user_id);

CREATE TABLE IF NOT EXISTS customer_addresses (
    id           VARCHAR(64) PRIMARY KEY,
    customer_id  VARCHAR(64) NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
    label        VARCHAR(16) NOT NULL,
    address_line VARCHAR(255) NOT NULL,
    city         VARCHAR(80)  NOT NULL,
    state        VARCHAR(80)  NOT NULL,
    pin_code     VARCHAR(10)  NOT NULL,
    landmark     VARCHAR(160),
    is_default   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer ON customer_addresses(customer_id);

CREATE TABLE IF NOT EXISTS owner_profiles (
    id                              VARCHAR(64) PRIMARY KEY,
    user_id                         UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    name                            VARCHAR(100) NOT NULL,
    email                           VARCHAR(160) NOT NULL UNIQUE,
    phone                           VARCHAR(24)  NOT NULL,
    business_name                   VARCHAR(140) NOT NULL,
    business_registration_number    VARCHAR(64),
    gst_number                      VARCHAR(32),
    pan_number                      VARCHAR(20),
    bank_account_last4              VARCHAR(8),
    business_address                VARCHAR(255),
    city                            VARCHAR(80),
    state                           VARCHAR(80),
    pin_code                        VARCHAR(12),
    verification_status             VARCHAR(24)  NOT NULL DEFAULT 'PENDING',
    verification_rejection_reason   TEXT,
    joined_date                     VARCHAR(20),
    total_vehicles                  INTEGER      NOT NULL DEFAULT 0,
    total_earnings                  NUMERIC(12,2) NOT NULL DEFAULT 0,
    pending_payout                  NUMERIC(12,2) NOT NULL DEFAULT 0,
    rating                          NUMERIC(3,2) NOT NULL DEFAULT 4.80,
    acceptance_rate                 INTEGER      NOT NULL DEFAULT 95,
    documents_json                  TEXT         NOT NULL DEFAULT '[]',
    onboarding_json                 TEXT,
    created_at                      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_owner_profiles_user ON owner_profiles(user_id);

CREATE TABLE IF NOT EXISTS staff_members (
    id          VARCHAR(64) PRIMARY KEY,
    user_id     UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    name        VARCHAR(100) NOT NULL,
    email       VARCHAR(160) NOT NULL UNIQUE,
    phone       VARCHAR(24)  NOT NULL,
    role        VARCHAR(40)  NOT NULL,
    branch_id   VARCHAR(32)  REFERENCES branches(id),
    branch_name VARCHAR(120),
    department  VARCHAR(80),
    joined_date VARCHAR(20),
    status      VARCHAR(24)  NOT NULL DEFAULT 'ACTIVE',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicles (
    id                        VARCHAR(64) PRIMARY KEY,
    owner_id                  VARCHAR(64) NOT NULL REFERENCES owner_profiles(id),
    owner_name                VARCHAR(120) NOT NULL,
    branch_id                 VARCHAR(32) NOT NULL REFERENCES branches(id),
    name                      VARCHAR(140) NOT NULL,
    brand                     VARCHAR(80)  NOT NULL,
    model                     VARCHAR(80)  NOT NULL,
    year                      INTEGER      NOT NULL,
    category                  VARCHAR(24)  NOT NULL,
    fuel_type                 VARCHAR(24)  NOT NULL,
    transmission              VARCHAR(24)  NOT NULL,
    seating_capacity          INTEGER      NOT NULL,
    registration_number       VARCHAR(32)  NOT NULL UNIQUE,
    registration_date         VARCHAR(20),
    registration_state        VARCHAR(60),
    registration_authority    VARCHAR(80),
    registration_expiry       VARCHAR(20)  NOT NULL,
    chassis_number            VARCHAR(40)  NOT NULL,
    color                     VARCHAR(40)  NOT NULL,
    mileage_kmpl              NUMERIC(8,2) NOT NULL DEFAULT 18.00,
    odometer_km               INTEGER      NOT NULL DEFAULT 0,
    fuel_level_percent        INTEGER      NOT NULL DEFAULT 100,
    city                      VARCHAR(80)  NOT NULL,
    location_name             VARCHAR(160) NOT NULL,
    status                    VARCHAR(24)  NOT NULL DEFAULT 'PENDING_APPROVAL',
    approval_status           VARCHAR(24)  NOT NULL DEFAULT 'PENDING',
    approval_submitted_at     VARCHAR(40),
    approval_reviewed_at      VARCHAR(40),
    approval_rejection_reason TEXT,
    rating                    NUMERIC(3,2) NOT NULL DEFAULT 4.50,
    review_count              INTEGER      NOT NULL DEFAULT 0,
    total_trips               INTEGER      NOT NULL DEFAULT 0,
    images_json               TEXT         NOT NULL DEFAULT '[]',
    features_json             TEXT         NOT NULL DEFAULT '[]',
    hourly_rate               NUMERIC(12,2) NOT NULL,
    daily_rate                NUMERIC(12,2) NOT NULL,
    weekly_rate               NUMERIC(12,2) NOT NULL,
    monthly_rate              NUMERIC(12,2) NOT NULL,
    weekend_multiplier        NUMERIC(6,2) NOT NULL DEFAULT 1.15,
    seasonal_multiplier       NUMERIC(6,2) NOT NULL DEFAULT 1.10,
    security_deposit          NUMERIC(12,2) NOT NULL DEFAULT 5000,
    discount_percent          INTEGER      NOT NULL DEFAULT 0,
    min_rental_hours          INTEGER      NOT NULL DEFAULT 4,
    max_rental_days           INTEGER      NOT NULL DEFAULT 60,
    extra_km_rate             NUMERIC(12,2) NOT NULL DEFAULT 12,
    included_km_per_day       INTEGER      NOT NULL DEFAULT 250,
    insurance_provider        VARCHAR(120) NOT NULL,
    insurance_policy_number   VARCHAR(64)  NOT NULL,
    insurance_start_date      VARCHAR(20),
    insurance_expiry          VARCHAR(20)  NOT NULL,
    insurance_document_name   VARCHAR(255),
    last_service_date         VARCHAR(20),
    next_service_due_km       INTEGER      NOT NULL DEFAULT 15000,
    blocked_dates_json        TEXT         NOT NULL DEFAULT '[]',
    is_featured               BOOLEAN      NOT NULL DEFAULT FALSE,
    is_recommended            BOOLEAN      NOT NULL DEFAULT FALSE,
    archived                  BOOLEAN      NOT NULL DEFAULT FALSE,
    health_score              INTEGER      NOT NULL DEFAULT 92,
    description               TEXT         NOT NULL DEFAULT '',
    version                   BIGINT       NOT NULL DEFAULT 0,
    created_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_owner ON vehicles(owner_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_branch ON vehicles(branch_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_catalog ON vehicles(approval_status, status, archived, city, category);

CREATE TABLE IF NOT EXISTS favorites (
    customer_id VARCHAR(64) NOT NULL,
    vehicle_id  VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (customer_id, vehicle_id)
);

CREATE TABLE IF NOT EXISTS vehicle_view_history (
    id          VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    vehicle_id  VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    viewed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (customer_id, vehicle_id)
);

CREATE INDEX IF NOT EXISTS idx_view_history_customer_time ON vehicle_view_history(customer_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS coupons (
    id               VARCHAR(64) PRIMARY KEY,
    code             VARCHAR(40)  NOT NULL UNIQUE,
    description      VARCHAR(255) NOT NULL,
    discount_type    VARCHAR(16)  NOT NULL,
    discount_value   NUMERIC(12,2) NOT NULL,
    max_discount     NUMERIC(12,2) NOT NULL,
    min_order_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    valid_from       VARCHAR(20)  NOT NULL,
    valid_until      VARCHAR(20)  NOT NULL,
    usage_limit      INTEGER      NOT NULL DEFAULT 100,
    usage_count      INTEGER      NOT NULL DEFAULT 0,
    active           BOOLEAN      NOT NULL DEFAULT TRUE,
    first_time_only  BOOLEAN      NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS bookings (
    id                        VARCHAR(64) PRIMARY KEY,
    reference_code            VARCHAR(40)  NOT NULL UNIQUE,
    vehicle_id                VARCHAR(64)  NOT NULL REFERENCES vehicles(id),
    vehicle_name              VARCHAR(140) NOT NULL,
    vehicle_category          VARCHAR(24)  NOT NULL,
    vehicle_registration      VARCHAR(32)  NOT NULL,
    customer_id               VARCHAR(64)  NOT NULL,
    customer_name             VARCHAR(100) NOT NULL,
    customer_phone            VARCHAR(24)  NOT NULL,
    owner_id                  VARCHAR(64)  NOT NULL,
    branch_id                 VARCHAR(32)  NOT NULL,
    pickup_location           VARCHAR(160) NOT NULL,
    return_location           VARCHAR(160) NOT NULL,
    pickup_address            VARCHAR(255),
    return_address            VARCHAR(255),
    pickup_address_label      VARCHAR(20),
    return_address_label      VARCHAR(20),
    pickup_date               TIMESTAMPTZ  NOT NULL,
    return_date               TIMESTAMPTZ  NOT NULL,
    duration_type             VARCHAR(20)  NOT NULL,
    duration_units            INTEGER      NOT NULL,
    status                    VARCHAR(24)  NOT NULL,
    payment_status            VARCHAR(24)  NOT NULL,
    addons_json               TEXT         NOT NULL DEFAULT '[]',
    addon_quantities_json     TEXT         NOT NULL DEFAULT '{}',
    additional_driver         BOOLEAN      NOT NULL DEFAULT FALSE,
    additional_driver_name    VARCHAR(100),
    insurance_plan            VARCHAR(20)  NOT NULL,
    base_amount               NUMERIC(12,2) NOT NULL,
    addons_amount             NUMERIC(12,2) NOT NULL DEFAULT 0,
    insurance_amount          NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_amount           NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_amount                NUMERIC(12,2) NOT NULL DEFAULT 0,
    security_deposit          NUMERIC(12,2) NOT NULL DEFAULT 0,
    late_fee_amount           NUMERIC(12,2) NOT NULL DEFAULT 0,
    damage_charge_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_amount              NUMERIC(12,2) NOT NULL,
    coupon_code               VARCHAR(40),
    reward_voucher_code       VARCHAR(64),
    cancellation_reason       VARCHAR(255),
    cancellation_remarks      TEXT,
    cancelled_at              TIMESTAMPTZ,
    cancellation_fee_amount   NUMERIC(12,2),
    refund_amount             NUMERIC(12,2),
    extension_requested_to    TIMESTAMPTZ,
    extension_status          VARCHAR(20)  NOT NULL DEFAULT 'NONE',
    extension_request_json    TEXT,
    extension_history_json    TEXT         NOT NULL DEFAULT '[]',
    reschedule_request_json   TEXT,
    reschedule_history_json   TEXT         NOT NULL DEFAULT '[]',
    otp_code                  VARCHAR(12)  NOT NULL,
    waitlisted                BOOLEAN      NOT NULL DEFAULT FALSE,
    notes                     TEXT,
    timeline_json             TEXT         NOT NULL DEFAULT '[]',
    version                   BIGINT       NOT NULL DEFAULT 0,
    created_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_bookings_dates CHECK (return_date > pickup_date),
    CONSTRAINT chk_bookings_non_negative CHECK (total_amount >= 0 AND base_amount >= 0)
);

CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_owner ON bookings(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_vehicle_window ON bookings(vehicle_id, status, pickup_date, return_date);

CREATE TABLE IF NOT EXISTS coupon_usages (
    id              VARCHAR(64) PRIMARY KEY,
    coupon_id       VARCHAR(64) NOT NULL REFERENCES coupons(id),
    coupon_code     VARCHAR(40) NOT NULL,
    customer_id     VARCHAR(64) NOT NULL,
    booking_id      VARCHAR(64) NOT NULL REFERENCES bookings(id),
    booking_ref     VARCHAR(40) NOT NULL,
    discount_amount NUMERIC(12,2) NOT NULL,
    used_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (coupon_code, booking_id)
);

CREATE TABLE IF NOT EXISTS loyalty_rewards (
    id                 VARCHAR(64) PRIMARY KEY,
    title              VARCHAR(120) NOT NULL,
    description        VARCHAR(255) NOT NULL,
    points_cost        INTEGER      NOT NULL,
    discount_type      VARCHAR(16)  NOT NULL,
    discount_value     NUMERIC(12,2) NOT NULL,
    max_discount       NUMERIC(12,2) NOT NULL,
    min_booking_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    min_tier           VARCHAR(20)  NOT NULL DEFAULT 'BRONZE',
    badge              VARCHAR(40)  NOT NULL,
    active             BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
    id          VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    type        VARCHAR(20) NOT NULL,
    points      INTEGER     NOT NULL,
    title       VARCHAR(140) NOT NULL,
    description VARCHAR(255) NOT NULL,
    booking_id  VARCHAR(64),
    booking_ref VARCHAR(40),
    reward_id   VARCHAR(64),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_tx_customer ON loyalty_transactions(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS redeemed_reward_vouchers (
    id                 VARCHAR(64) PRIMARY KEY,
    reward_id          VARCHAR(64) NOT NULL REFERENCES loyalty_rewards(id),
    reward_title       VARCHAR(120) NOT NULL,
    customer_id        VARCHAR(64) NOT NULL,
    voucher_code       VARCHAR(64) NOT NULL UNIQUE,
    points_spent       INTEGER     NOT NULL,
    discount_type      VARCHAR(16) NOT NULL,
    discount_value     NUMERIC(12,2) NOT NULL,
    max_discount       NUMERIC(12,2) NOT NULL,
    min_booking_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    status             VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    redeemed_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    used_booking_id    VARCHAR(64),
    used_booking_ref   VARCHAR(40),
    used_at            TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS payments (
    id                VARCHAR(64) PRIMARY KEY,
    invoice_number    VARCHAR(64) NOT NULL,
    booking_id        VARCHAR(64) NOT NULL,
    booking_ref       VARCHAR(40) NOT NULL,
    customer_id       VARCHAR(64) NOT NULL,
    customer_name     VARCHAR(100) NOT NULL,
    owner_id          VARCHAR(64) NOT NULL,
    type              VARCHAR(32) NOT NULL,
    method            VARCHAR(32) NOT NULL,
    amount            NUMERIC(12,2) NOT NULL,
    tax_amount        NUMERIC(12,2) NOT NULL DEFAULT 0,
    commission_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    status            VARCHAR(24) NOT NULL,
    refund_amount     NUMERIC(12,2) NOT NULL DEFAULT 0,
    reference_id      VARCHAR(80) NOT NULL,
    idempotency_key   VARCHAR(120) UNIQUE,
    notes             TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_id);

CREATE TABLE IF NOT EXISTS invoices (
    id                   VARCHAR(64) PRIMARY KEY,
    invoice_number       VARCHAR(64) NOT NULL UNIQUE,
    booking_id           VARCHAR(64) NOT NULL UNIQUE,
    booking_ref          VARCHAR(40) NOT NULL,
    customer_id          VARCHAR(64) NOT NULL,
    customer_name        VARCHAR(100) NOT NULL,
    vehicle_name         VARCHAR(140) NOT NULL,
    base_amount          NUMERIC(12,2) NOT NULL,
    addons_amount        NUMERIC(12,2) NOT NULL DEFAULT 0,
    insurance_amount     NUMERIC(12,2) NOT NULL DEFAULT 0,
    discount_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_amount           NUMERIC(12,2) NOT NULL DEFAULT 0,
    late_fee_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
    damage_charge_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    total_amount         NUMERIC(12,2) NOT NULL,
    security_deposit     NUMERIC(12,2) NOT NULL DEFAULT 0,
    paid_amount          NUMERIC(12,2) NOT NULL DEFAULT 0,
    payment_status       VARCHAR(24) NOT NULL,
    issued_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refunds (
    id           VARCHAR(64) PRIMARY KEY,
    booking_id   VARCHAR(64) NOT NULL,
    booking_ref  VARCHAR(40) NOT NULL,
    payment_id   VARCHAR(64),
    customer_id  VARCHAR(64) NOT NULL,
    amount       NUMERIC(12,2) NOT NULL,
    reason       TEXT        NOT NULL,
    status       VARCHAR(24) NOT NULL DEFAULT 'REQUESTED',
    approved_by  VARCHAR(100),
    processed_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS owner_payouts (
    id                   VARCHAR(64) PRIMARY KEY,
    owner_id             VARCHAR(64) NOT NULL,
    booking_id           VARCHAR(64) NOT NULL UNIQUE,
    booking_ref          VARCHAR(40) NOT NULL,
    gross_amount         NUMERIC(12,2) NOT NULL,
    commission_amount    NUMERIC(12,2) NOT NULL,
    net_payout_amount    NUMERIC(12,2) NOT NULL,
    status               VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    settlement_reference VARCHAR(80),
    settled_at           TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inspections (
    id                      VARCHAR(64) PRIMARY KEY,
    booking_id              VARCHAR(64) NOT NULL,
    booking_ref             VARCHAR(40) NOT NULL,
    vehicle_id              VARCHAR(64) NOT NULL,
    vehicle_name            VARCHAR(140) NOT NULL,
    type                    VARCHAR(24) NOT NULL,
    inspector_name          VARCHAR(100) NOT NULL,
    odometer_km             INTEGER     NOT NULL,
    fuel_level_percent      INTEGER     NOT NULL,
    cleanliness_rating      INTEGER     NOT NULL DEFAULT 5,
    damage_notes            TEXT        NOT NULL DEFAULT '',
    damage_charge_amount    NUMERIC(12,2) NOT NULL DEFAULT 0,
    extra_km_charges        NUMERIC(12,2) NOT NULL DEFAULT 0,
    fuel_shortage_charges   NUMERIC(12,2) NOT NULL DEFAULT 0,
    late_fee_charges        NUMERIC(12,2) NOT NULL DEFAULT 0,
    evidence_labels_json    TEXT        NOT NULL DEFAULT '[]',
    checklist_json          TEXT        NOT NULL DEFAULT '{}',
    customer_acknowledged   BOOLEAN     NOT NULL DEFAULT TRUE,
    completed_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS maintenance_records (
    id                   VARCHAR(64) PRIMARY KEY,
    vehicle_id           VARCHAR(64) NOT NULL REFERENCES vehicles(id),
    vehicle_name         VARCHAR(140) NOT NULL,
    vehicle_registration VARCHAR(32) NOT NULL,
    type                 VARCHAR(120) NOT NULL,
    priority             VARCHAR(20) NOT NULL,
    status               VARCHAR(24) NOT NULL,
    service_center       VARCHAR(140) NOT NULL,
    technician_name      VARCHAR(100) NOT NULL,
    scheduled_date       VARCHAR(24) NOT NULL,
    completed_date       VARCHAR(24),
    estimated_cost       NUMERIC(12,2) NOT NULL DEFAULT 0,
    actual_cost          NUMERIC(12,2),
    odometer_at_service  INTEGER     NOT NULL DEFAULT 0,
    description          TEXT        NOT NULL,
    parts_used_json      TEXT        NOT NULL DEFAULT '[]',
    created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS spare_parts (
    id            VARCHAR(64) PRIMARY KEY,
    sku           VARCHAR(40) NOT NULL UNIQUE,
    name          VARCHAR(140) NOT NULL,
    category      VARCHAR(60) NOT NULL,
    stock_qty     INTEGER     NOT NULL DEFAULT 0,
    reorder_level INTEGER     NOT NULL DEFAULT 5,
    unit_cost     NUMERIC(12,2) NOT NULL,
    supplier      VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS fleet_transfers (
    id               VARCHAR(64) PRIMARY KEY,
    vehicle_id       VARCHAR(64) NOT NULL REFERENCES vehicles(id),
    vehicle_name     VARCHAR(140) NOT NULL,
    from_branch_id   VARCHAR(32) NOT NULL,
    from_branch_name VARCHAR(120) NOT NULL,
    to_branch_id     VARCHAR(32) NOT NULL,
    to_branch_name   VARCHAR(120) NOT NULL,
    requested_by     VARCHAR(100) NOT NULL,
    status           VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    requested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notes            TEXT
);

CREATE TABLE IF NOT EXISTS support_tickets (
    id                  VARCHAR(64) PRIMARY KEY,
    ticket_number       VARCHAR(32) NOT NULL UNIQUE,
    customer_id         VARCHAR(64) NOT NULL,
    customer_name       VARCHAR(100) NOT NULL,
    booking_ref         VARCHAR(40),
    category            VARCHAR(40) NOT NULL,
    priority            VARCHAR(20) NOT NULL,
    status              VARCHAR(24) NOT NULL,
    assigned_to         VARCHAR(100) NOT NULL,
    subject             VARCHAR(160) NOT NULL,
    description         TEXT        NOT NULL,
    satisfaction_rating INTEGER,
    sla_due_at          TIMESTAMPTZ,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_customer ON support_tickets(customer_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS support_messages (
    id          VARCHAR(64) PRIMARY KEY,
    ticket_id   VARCHAR(64) NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
    sender_name VARCHAR(100) NOT NULL,
    sender_role VARCHAR(24) NOT NULL,
    message     TEXT        NOT NULL,
    is_internal BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_messages_ticket ON support_messages(ticket_id, created_at ASC);

CREATE TABLE IF NOT EXISTS reviews (
    id                    VARCHAR(64) PRIMARY KEY,
    vehicle_id            VARCHAR(64) NOT NULL REFERENCES vehicles(id),
    vehicle_name          VARCHAR(140) NOT NULL,
    booking_id            VARCHAR(64) NOT NULL UNIQUE,
    customer_id           VARCHAR(64) NOT NULL,
    customer_name         VARCHAR(100) NOT NULL,
    rating                INTEGER     NOT NULL CHECK (rating BETWEEN 1 AND 5),
    category_ratings_json TEXT        NOT NULL DEFAULT '{}',
    title                 VARCHAR(120),
    comment               TEXT        NOT NULL,
    owner_reply           TEXT,
    verified_rental       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
    id          VARCHAR(64) PRIMARY KEY,
    user_id     VARCHAR(64),
    target_role VARCHAR(32) NOT NULL DEFAULT 'ALL',
    title       VARCHAR(160) NOT NULL,
    message     TEXT        NOT NULL,
    category    VARCHAR(32) NOT NULL,
    is_read     BOOLEAN     NOT NULL DEFAULT FALSE,
    action_path VARCHAR(160),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_role_time ON notifications(target_role, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_preferences (
    customer_id     VARCHAR(64) PRIMARY KEY,
    email_enabled   BOOLEAN NOT NULL DEFAULT TRUE,
    sms_enabled     BOOLEAN NOT NULL DEFAULT TRUE,
    in_app_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
    categories_json TEXT    NOT NULL DEFAULT '{}',
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_settings (
    setting_key   VARCHAR(80) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_by    VARCHAR(120),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS faqs (
    id         VARCHAR(64) PRIMARY KEY,
    category   VARCHAR(60) NOT NULL,
    question   VARCHAR(255) NOT NULL,
    answer     TEXT        NOT NULL,
    sort_order INTEGER     NOT NULL DEFAULT 0,
    active     BOOLEAN     NOT NULL DEFAULT TRUE
);
