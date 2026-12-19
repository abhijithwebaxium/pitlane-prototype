# Pitlane database schema — V1

This is the logical PostgreSQL schema for Neon. Primary keys are UUIDs. All tables have `created_at` and `updated_at`; mutable records also have `deleted_at` where soft deletion is needed.

## Identity and tenancy

### `users`

`id`, `username` (unique), `password_hash`, `display_name`, `email` (nullable), `phone` (nullable), `status` (`ACTIVE | SUSPENDED`), `last_login_at`

### `shops`

`id`, `name`, `slug` (unique), `status` (`ACTIVE | SUSPENDED`), `phone`, `email`, `address`, `timezone`, `future_subscription_status`

### `shop_memberships`

`id`, `shop_id`, `user_id`, `role` (`SHOP_OWNER | MANAGER | TECHNICIAN`), `status` (`ACTIVE | INVITED | SUSPENDED`), `joined_at`

Unique constraint: `(shop_id, user_id)`. A future multi-shop release can add memberships without changing users or operational records.

## Shop configuration

### `departments`

`id`, `shop_id`, `name`, `code`, `active`

Unique constraint: `(shop_id, code)`.

### `services`

`id`, `shop_id`, `department_id`, `name`, `description`, `active`, `pricing_type` (`FIXED | PER_SQ_FT | PER_PANEL`), `unit_price`, `requires_before_photo`, `requires_after_photo`

Unique constraint: `(shop_id, department_id, normalized_name)` for active catalog entries. Deactivation is preferred over deletion once a service has been used.

## Customers and vehicles

### `customers`

`id`, `shop_id`, `name`, `phone`, `alternate_phone`, `email`, `address`, `notes`

Phone values are normalized before lookup and duplicate checks. A customer is a staff-managed record and has no login credentials in V1.

### `vehicles`

`id`, `shop_id`, `customer_id`, `registration_number`, `make`, `model`, `year`, `color`, `notes`

Unique constraint: `(shop_id, normalized_registration_number)`.

## Operations

### `jobs`

`id`, `shop_id`, `department_id`, `customer_id`, `vehicle_id`, `assigned_to_membership_id`, `status`, `description`, `checked_in_at`, `completed_at`, `version`

`version` supports optimistic concurrency for online edits. Status changes must go through the transition endpoint and create a `job_events` record.

### `job_services`

`id`, `job_id`, `service_id`, `service_name_snapshot`, `pricing_type_snapshot`, `unit_price_snapshot`, `quantity`, `line_total`

Snapshots prevent later catalog edits from changing historical job pricing or descriptions.

### `job_photos`

`id`, `job_id`, `s3_key`, `content_type`, `photo_kind`, `inspection_zone`, `captured_by_user_id`, `captured_at`

`photo_kind`: `VEHICLE | BEFORE | DURING | AFTER`.

### `job_events`

`id`, `job_id`, `actor_user_id`, `event_type`, `from_status`, `to_status`, `assigned_to_membership_id`, `metadata_json`, `created_at`

This is append-only and is the source for the job timeline and audit history.

## Future-compatible tables

The initial migration can reserve relationships for `invoices`, `payments`, `inventory_items`, `purchase_orders`, `bookings`, and `subscriptions`. They should be added when their workflows are implemented, rather than adding unused billing behavior to V1.

