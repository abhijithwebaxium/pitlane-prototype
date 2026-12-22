# Pitlane Remaining Milestones

This document tracks the remaining non-connector work. WhatsApp/SMS delivery is intentionally deferred until provider credentials and connector choices are supplied.

## 1. Scheduling and attendance

- [ ] Add shift-edit overlap validation.
- [ ] Add recurring-shift management beyond the current four-week helper.
- [ ] Add leave, absence, and holiday handling.
- [ ] Add attendance reports and late/early indicators.
- [ ] Add shift calendar view and technician availability filtering.

## 2. Customer and vehicle experience

- [ ] Mount the customer outstanding-balance summary in the customer history UI.
- [ ] Add dedicated customer profile navigation instead of modal-only history.
- [ ] Add dedicated vehicle profile navigation and printable vehicle history.
- [ ] Add customer retention cohorts and repeat-visit trends.
- [ ] Add customer-facing quote, pickup, invoice, and receipt event history.

## 3. Communication workflow

- [ ] Add automatic in-app quote, pickup, invoice, and receipt event timeline entries.
- [ ] Add configurable quote follow-up schedules and escalation reminders.
- [ ] Add delivery-status fields for future WhatsApp/SMS connectors.
- [ ] Connect external WhatsApp/SMS providers when credentials are available.

## 4. Permissions and platform administration

- [ ] Add fine-grained permission definitions beyond role-based navigation.
- [ ] Add a permission-management UI.
- [ ] Add platform shop onboarding progress and completion checks.
- [ ] Add platform subscription and billing controls.
- [ ] Add shop-level audit history and member management from the platform profile.
- [ ] Add shop-health metrics directly inside the shop profile modal.

## 5. Finance and reporting

- [ ] Add PDF invoice generation and downloadable invoice documents.
- [ ] Add PDF receipt generation in addition to print/JSON receipts.
- [ ] Add revenue and throughput charts.
- [ ] Add service profitability calculations after cost data is available.
- [ ] Add technician completion-time and quality metrics.
- [ ] Add CSV/PDF report exports for all report sections.

## 6. Reliability and UX

- [ ] Add a real offline mutation queue with retry and deduplication.
- [ ] Add conflict-resolution UI for HTTP 409 responses.
- [ ] Add undo actions for reversible mutations.
- [ ] Add field-level validation beside inputs.
- [ ] Add consistent loading, empty, permission, and recovery states.
- [ ] Add mobile offline/conflict testing.

## 7. Testing and release verification

- [ ] Add automated browser interaction tests for intake, communication, payments, shifts, and reports.
- [ ] Add acceptance tests for shifts, attendance, balance, notifications, and conflict handling.
- [ ] Run web smoke tests in CI.
- [ ] Run mobile and web typechecks in CI.
- [ ] Run production build and database migration checks before release.
