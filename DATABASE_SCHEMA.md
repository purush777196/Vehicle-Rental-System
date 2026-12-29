# DriveSphere Database Schema

PostgreSQL 18 database (`drivesphere`), migrated sequentially via Flyway scripts under `backend/src/main/resources/db/migration/`.

## Migrations

- `V1__baseline.sql`: Baseline migration marker
- `V2__auth_users_and_roles.sql`: `users` and `refresh_tokens` tables with indexes
- `V3__audit_logs.sql`: `audit_logs` table for security and admin action tracking
- `V4__drivesphere_domain_schema.sql`: Complete multi-dashboard relational domain schema

## Core Tables (`V2`–`V4`)

### Identity, Staff & Governance
- `users`: `id` (UUID PK), `name`, `email` (unique), `phone`, `city`, `password_hash`, `role`, `status`, `created_at`, `updated_at`
- `refresh_tokens`: `id`, `user_id` (FK -> `users`), `token_hash` (unique), `expires_at`, `revoked_at`, `created_at`
- `password_reset_tokens`: `id`, `user_id` (FK -> `users`), `token_hash` (unique), `expires_at`, `used_at`, `created_at`
- `staff_members`: `id` (PK), `user_id`, `name`, `email` (unique), `phone`, `role`, `branch_id`, `branch_name`, `department`, `joined_date`, `status`
- `audit_logs`: `id` (UUID PK), `actor_user_id`, `actor_email`, `actor_role`, `action`, `target_type`, `target_id`, `details`, `created_at`
- `system_settings`: `setting_key` (PK), `setting_value`, `updated_by`, `updated_at`

### Customer & Owner Profiles
- `customer_profiles`: `id` (PK), `user_id` (FK -> `users`), `name`, `email` (unique), `phone`, `date_of_birth`, `city`, `state`, `pin_code`, `address`, `driving_licence_number`, `driving_licence_issue_date`, `driving_licence_expiry`, `driving_licence_category`, `licence_preview_label`, `licence_back_label`, `verification_status`, `verification_submitted_at`, `verification_reviewed_at`, `verification_rejection_reason`, `emergency_contact_name`, `emergency_contact_phone`, `loyalty_tier`, `status`, `joined_date`
- `customer_addresses`: `id` (PK), `customer_id`, `label`, `address_line`, `city`, `state`, `pin_code`, `landmark`, `is_default`, timestamps
- `owner_profiles`: `id` (PK), `user_id` (FK -> `users`), `name`, `email` (unique), `phone`, `profile_image`, `business_name`, `business_registration_number`, `gst_number`, `pan_number`, `bank_account_masked`, `bank_account_last4`, `business_address`, `city`, `state`, `pin_code`, `verification_status`, `verification_rejection_reason`, `commission_rate_percent`, `total_earnings`, `pending_payout`, `rating`, `acceptance_rate`, `status`, `onboarding_json`, `documents_json`, `joined_date`

### Fleet & Vehicles
- `branches`: `id` (PK), `name`, `city`, `state`, `address`, `phone`, `opening_hours`, `manager_name`, `capacity`, `active_vehicles`, `lat`, `lng`, `active`
- `vehicles`: `id` (PK), `name`, `brand`, `model`, `year`, `category`, `fuel_type`, `transmission`, `seating_capacity`, `registration_number` (unique), `registration_date`, `registration_state`, `registration_authority`, `chassis_number`, `color`, `mileage_kmpl`, `odometer_km`, `fuel_level_percent`, `branch_id`, `city`, `location_name`, `owner_id`, `owner_name`, `status`, `approval_status`, `approval_submitted_at`, `approval_reviewed_at`, `approval_rejection_reason`, `rating`, `review_count`, `total_trips`, `images_json`, `features_json`, pricing fields (`hourly_rate`, `daily_rate`, `weekly_rate`, `monthly_rate`, `weekend_multiplier`, `seasonal_multiplier`, `security_deposit`, `discount_percent`, `min_rental_hours`, `max_rental_days`, `included_km_per_day`, `extra_km_rate`), insurance/service fields, `blocked_dates_json`, `is_featured`, `is_recommended`, `archived`, `health_score`, `version`
- `fleet_transfers`: `id` (PK), `vehicle_id`, `vehicle_name`, `from_branch`, `to_branch`, `requested_by`, `status`, `requested_date`, `reason`

### Bookings & Operations
- `bookings`: `id` (PK), `reference_code` (unique), `vehicle_id`, `vehicle_name`, `vehicle_category`, `vehicle_registration`, `customer_id`, `customer_name`, `customer_phone`, `owner_id`, `branch_id`, `pickup_location`, `return_location`, `pickup_date`, `return_date`, `duration_type`, `duration_units`, `status`, `payment_status`, `addons_json`, `addon_quantities_json`, `additional_driver`, `insurance_plan`, monetary columns (`base_amount`, `addons_amount`, `insurance_amount`, `discount_amount`, `tax_amount`, `security_deposit`, `late_fee_amount`, `damage_charge_amount`, `total_amount`, `refund_amount`), `coupon_code`, `reward_voucher_code`, `otp_code`, `waitlisted`, `cancellation_reason`, `cancellation_fee_amount`, `cancelled_at`, `reschedule_request_json`, `extension_request_json`, `extension_status`, `extension_requested_to`, `timeline_json`, `notes`
- `inspections`: `id` (PK), `booking_id`, `booking_ref`, `vehicle_id`, `vehicle_name`, `type` (`PRE_RENTAL` / `POST_RENTAL`), `inspector_name`, `odometer_km`, `fuel_level_percent`, `cleanliness_rating`, `damage_notes`, `damage_charge_amount`, `extra_km_charges`, `fuel_shortage_charges`, `late_fee_charges`, `evidence_labels_json`, `checklist_json`, `customer_acknowledged`, `completed_at`

### Finance & Settlements
- `payments`: `id` (PK), `invoice_number`, `booking_id`, `booking_ref`, `customer_id`, `customer_name`, `owner_id`, `type`, `method`, `amount`, `refund_amount`, `tax_amount`, `commission_amount`, `status`, `reference_id`, `idempotency_key` (unique nullable), `notes`, `created_at`
- `invoices`: `id` (PK), `invoice_number` (unique), `booking_id` (unique), `booking_ref`, `customer_id`, `customer_name`, `vehicle_name`, `items_json`, `subtotal`, `discount_amount`, `tax_amount`, `security_deposit`, `total_amount`, `paid_amount`, `payment_status`, `issued_at`
- `refunds`: `id` (PK), `booking_id`, `booking_ref`, `customer_id`, `amount`, `reason`, `status`, `approved_by`, `created_at`, `processed_at`
- `owner_payouts`: `id` (PK), `owner_id`, `booking_id`, `booking_ref`, `gross_amount`, `commission_amount`, `net_payout_amount`, `status`, `settlement_reference`, `settled_at`, `created_at`

### Maintenance
- `maintenance_records`: `id` (PK), `vehicle_id`, `vehicle_name`, `vehicle_registration`, `type`, `priority`, `status`, `service_center`, `technician_name`, `scheduled_date`, `completed_date`, `estimated_cost`, `actual_cost`, `odometer_at_service`, `description`, `parts_used_json`
- `spare_parts`: `id` (PK), `part_name`, `sku` (unique), `category`, `stock_quantity`, `min_stock_level`, `unit_cost`, `supplier_name`

### Engagement, Promotions, Loyalty & Support
- `coupons` & `coupon_usages`
- `loyalty_rewards`, `loyalty_transactions`, `redeemed_reward_vouchers`
- `favorites`, `vehicle_view_history`, `reviews` (unique `booking_id`)
- `notifications`, `notification_preferences`
- `support_tickets`, `support_messages` (`is_internal` flag), `faqs`
