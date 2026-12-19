# Pitlane API contract — V1 outline

Base path: `/api/v1`

All responses use JSON. Errors use `{ "error": { "code": string, "message": string, "fields"?: Record<string, string> } }`. IDs are opaque strings. Dates are ISO-8601 UTC strings.

## Authentication

- `POST /auth/login` — username and password; returns access and refresh tokens.
- `POST /auth/refresh` — rotates a refresh token.
- `POST /auth/logout` — revokes the current refresh token.
- `GET /auth/me` — returns the user and shop memberships.

OTP is a future authentication method and should be added behind the same user identity, not as a second account model.

## Platform administration

- `POST /platform/shops` — create a shop and its initial owner.
- `GET /platform/shops` — list shops.
- `PATCH /platform/shops/:shopId` — suspend, reactivate, or edit shop metadata.

Only `PLATFORM_ADMIN` can call these endpoints.

## Shop configuration

- `GET /shops/:shopId`
- `GET /shops/:shopId/members`
- `POST /shops/:shopId/members`
- `PATCH /shops/:shopId/members/:membershipId`
- `GET /shops/:shopId/departments`
- `POST /shops/:shopId/departments`
- `PATCH /shops/:shopId/departments/:departmentId`
- `GET /shops/:shopId/services`
- `POST /shops/:shopId/services`
- `PATCH /shops/:shopId/services/:serviceId`

Services are filtered by department and active state. The mobile client must consume this API; it must not own the service catalog.

## Customers and vehicles

- `GET /shops/:shopId/customers?query=`
- `POST /shops/:shopId/customers`
- `GET /shops/:shopId/customers/:customerId`
- `PATCH /shops/:shopId/customers/:customerId`
- `GET /shops/:shopId/vehicles?plate=`
- `POST /shops/:shopId/vehicles`
- `GET /shops/:shopId/vehicles/:vehicleId`
- `PATCH /shops/:shopId/vehicles/:vehicleId`

Registration numbers are normalized and unique per shop. Customer phone numbers should be normalized before duplicate checks.

## Jobs

- `GET /shops/:shopId/jobs?status=&assignedTo=&departmentId=`
- `POST /shops/:shopId/jobs`
- `GET /shops/:shopId/jobs/:jobId`
- `PATCH /shops/:shopId/jobs/:jobId`
- `POST /shops/:shopId/jobs/:jobId/assign`
- `POST /shops/:shopId/jobs/:jobId/transitions`
- `POST /shops/:shopId/jobs/:jobId/photos/presign`
- `POST /shops/:shopId/jobs/:jobId/photos/complete`
- `GET /shops/:shopId/jobs/:jobId/events`

Job creation accepts a customer, vehicle, department, selected service IDs, optional description, and optional technician. The server snapshots service names and prices into `JobService` records.

## Authorization rules

- Every shop-scoped endpoint checks membership and shop status.
- Technicians can list and read only jobs assigned to themselves.
- Technicians can update work notes, photos, and permitted progress transitions only for assigned jobs.
- Managers and shop owners can manage all shop jobs and assignments.
- Platform administration is never exposed through shop-role permissions.

