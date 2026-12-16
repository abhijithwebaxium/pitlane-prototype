# Pitlane Mobile — Product Foundation

## Product promise

Pitlane is the daily operating system for automotive workshops.

The app must help every workshop role answer their one critical question instantly:

- **Manager**: What is happening on my floor right now, and what needs my decision?
- **Front desk**: What do I need to do to keep this customer's job moving?
- **Technician**: What is my current task and what do I do next?
- **Owner / Admin**: Is the business running well today?
- **Accounts**: What is owed, what is paid, and what is outstanding?

The system is successful when a vehicle can be received, quoted, assigned, completed, and paid out without any role needing to leave their primary workflow or ask another person for status.

---

## Product principles

- **Action before analytics**: every number must lead to an action, not a report.
- **One source of truth**: a job timeline records who changed what and when.
- **Progressive disclosure**: show the next decision first; reveal detail when needed.
- **Role clarity**: each role sees exactly what they need — nothing more, nothing less.
- **Fast in the workshop**: large touch targets, short forms, camera-first intake, minimal typing.
- **Recoverable work**: autosave drafts, preserve progress, make errors reversible.
- **Honest state**: never show a status that is not backed by a real event or timestamp. No ETAs without an assignment. No alerts without a triggering action.
- **Customer trust**: price approval, photos, and communication history are always explicit and auditable.

---

## Roles

Five roles exist at the shop level. Each has a distinct job and a distinct product surface.

### Owner / Admin

Full visibility across the entire operation. Sees shop performance, floor status, revenue, staff, inventory, and all settings. Can perform any action any other shop role can perform. Can override any job status transition.

**Default landing screen**: Today

### Manager

Owns the shop floor. Responsible for bay assignment, technician scheduling, quality sign-off before customer notification, and resolving operational exceptions. Does not own intake or customer-facing quoting — that is front desk. Does not own financial reporting — that is accounts.

The Manager is the only role that uses both the mobile app (floor-walking) and the web app (desk work).

**Default landing screen**: Today (floor view)

### Front desk

Owns the customer-facing side of every job. Responsible for vehicle intake, customer matching, service selection, quote building and sending, recording customer approval, customer communication, and collecting payment at close. Cannot assign bays or technicians — that belongs to the Manager.

**Default landing screen**: Queue

### Technician

Sees only their assigned work. Executes the job: follows the checklist, captures photo evidence, marks steps complete, and flags blockers. No visibility into other bays, business finance, or customer pricing.

**Default landing screen**: My Job

### Accounts

Owns financial operations. Sees invoices, payments, expenses, and financial reports. Can record payment to close a job. Cannot create or modify work orders or technical job execution.

**Default landing screen**: Finance

---

## Platforms

The platform split is by use context, not just by role.

| Role | Web app | Mobile app |
|---|---|---|
| Owner / Admin | Yes — full console | Yes — pulse view |
| Manager | Yes — desk work | Yes — floor work |
| Front desk | Yes | No |
| Technician | No | Yes |
| Accounts | Yes | No |

**Front desk — web only**: Intake requires precise data entry (phone numbers, notes, quotes). A stationary desk position with a full keyboard is the right tool. Mobile introduces unnecessary error risk.

**Accounts — web only**: Payment recording and invoice management require precision. These operations on a small screen carry real financial risk. No mobile.

**Mobile app**: Progressive web app (PWA). Installed on-device, works in weak signal. Three distinct mobile experiences share the same app:

- **Technician**: Task execution, checklist, photo evidence. Full-screen focus, no management chrome.
- **Manager (floor)**: Bay grid, live alerts, assignment, quality sign-off. High information density, action-first.
- **Owner / Admin (pulse)**: Revenue today, floor status at a glance, exception alerts, override capability. Read-heavy with selective actions. Not a full console replacement.

**Shop web app**: Desktop and tablet. Full console for Manager (desk), Front desk, Owner / Admin, and Accounts.

---

## Navigation model

### Owner / Admin (web)

- Today — floor status, exceptions, revenue summary
- Reports — revenue, throughput, trends, staff performance
- Staff — all roles, shift management, permissions
- Finance — invoices, payments, expenses
- More — inventory, procurement, settings, support

### Owner / Admin (mobile)

Pulse view — not a full console. For checking in when away from the desk.

- Today — revenue today, jobs active/done, exceptions requiring a decision
- Alerts — overdue jobs, unassigned vehicles, payment issues
- Override — approve or escalate flagged items only

### Manager (web)

- Today — live floor, bay grid, exceptions, quick actions
- Jobs — all work orders with filters and search
- More — staff on shift, inventory alerts, settings

### Manager (mobile)

- Today — floor view, bay grid, alerts
- Jobs — work order list
- Intake — quick new intake from floor
- More

### Front desk (web)

- Queue — vehicles in progress today, waiting for action
- Intake — new work order creation
- Customers — customer registry, history, communication
- More — settings, notifications

### Technician (mobile)

- My Job — current assignment, checklist, step focus
- Camera — photo evidence capture
- Done — mark step or job complete

### Accounts (web)

- Finance — invoices, payments, expenses
- Reports — financial reports
- More — settings, notifications

---

## Job lifecycle

```
INTAKE
  → INSPECTION          (optional — skipped for standard service packages)
  → QUOTED
  → CUSTOMER_APPROVED
  → QUEUED              (approved, no bay assigned yet)
  → ASSIGNED            (bay and technician designated, not yet started)
  → IN_PROGRESS
  → QUALITY_CHECK
  → READY_FOR_PICKUP
  → CLOSED
```

Cancellation is available at any state before CLOSED.

Each transition requires: the acting user, a timestamp, and an optional note. Some transitions require additional evidence:

- `QUOTED → CUSTOMER_APPROVED`: approval method (WhatsApp response, verbal, signed) and record
- `QUEUED → ASSIGNED`: bay selection, technician assignment, and estimated completion time
- `IN_PROGRESS → QUALITY_CHECK`: all mandatory checklist items complete, required photos attached
- `QUALITY_CHECK → READY_FOR_PICKUP`: manager sign-off and customer notification event
- `READY_FOR_PICKUP → CLOSED`: full payment recorded, or outstanding balance explicitly flagged

### Status transition ownership

Each transition is owned by a specific role. No role can skip a state. Owner / Admin can override any transition.

| Transition | Owner |
|---|---|
| `INTAKE → QUOTED` | Front desk |
| `QUOTED → CUSTOMER_APPROVED` | Front desk |
| `CUSTOMER_APPROVED → QUEUED` | Front desk or Manager |
| `QUEUED → ASSIGNED` | Manager |
| `ASSIGNED → IN_PROGRESS` | Technician or Manager |
| `IN_PROGRESS → QUALITY_CHECK` | Technician |
| `QUALITY_CHECK → READY_FOR_PICKUP` | Manager |
| `READY_FOR_PICKUP → CLOSED` | Front desk or Accounts |

---

## Core information model

```
Customer
  └── Vehicle
        └── Work order
              ├── Service package
              ├── Inspection notes       (optional — captured by front desk or technician)
              ├── Checklist              (items copied from service package template at creation)
              ├── Photos and notes       (before / during / after, per checklist step)
              ├── Bay assignment         (bay, technician, estimated completion time)
              ├── Customer approval      (method, timestamp, recorded by)
              ├── Customer communications (outbound WhatsApp/SMS log, inbound responses)
              └── Invoice / payments     (GST-aware, supports partial payments)
```

---

## Primary workflow: vehicle intake

Owned by front desk.

1. Tap "New intake" from Queue or the Intake tab.
2. Scan the number plate (preferred). Fall back to phone number lookup or manual plate entry.
3. Match an existing vehicle and customer, or create new records.
4. Show visit history: last visit date, previous services, open balance, customer notes.
5. Select service package. Add inspection observations if applicable.
6. Review auto-populated checklist from the service package template.
7. Confirm price estimate.
8. Send quote to customer via WhatsApp or SMS (automatic). Mark as sent.
9. Record customer approval when received (WhatsApp response, verbal, or signed).
10. Work order moves to QUEUED. Manager is alerted to assign a bay.

A work order can be saved in INTAKE state as a draft if the customer is not present or the decision is pending. No bay or technician can be assigned until approval is recorded.

---

## Primary workflow: running a job

The job screen always exposes one primary action — the next required step.

| State | Next action shown | Actor |
|---|---|---|
| INTAKE | Complete intake or save draft | Front desk |
| INSPECTION | Record inspection findings | Front desk or Technician |
| QUOTED | Awaiting customer response | — (waiting state) |
| CUSTOMER_APPROVED | Assign bay and technician | Manager |
| QUEUED | Assign bay and technician | Manager |
| ASSIGNED | Start job | Technician |
| IN_PROGRESS | Update checklist / add photos | Technician |
| QUALITY_CHECK | Sign off quality check | Manager |
| READY_FOR_PICKUP | Awaiting customer arrival | — (waiting state) |
| CLOSED | — | — |

---

## ETA (Estimated completion time)

ETA is set by the Manager during the `QUEUED → ASSIGNED` transition. The system auto-suggests a time based on the service package's standard duration. The Manager can override it.

ETA is never displayed before assignment. Displaying an ETA without a confirmed assignment violates the Honest State principle.

---

## Customer notifications

| Trigger | Automatic | Channel |
|---|---|---|
| Quote sent | Yes | WhatsApp / SMS |
| Ready for pickup | Yes | WhatsApp / SMS |
| Invoice and receipt | Yes | WhatsApp / SMS |
| Quote follow-up reminder | No — manual trigger | WhatsApp |
| Custom message to customer | No — manual trigger | WhatsApp |

Notification history is stored on the work order and visible to both front desk and manager.

---

## Checklists

Checklists are defined per service package by Owner / Admin in Settings.

Each checklist item is marked `mandatory` or `optional`. Mandatory items block the transition from IN_PROGRESS to QUALITY_CHECK if incomplete.

When a work order is created, the checklist items are copied from the service package template at that moment. Changes to the template after a work order is created do not affect that work order.

Photo evidence can be attached to any checklist item. Some items require a photo (defined in the template). Those photo-required items also block the QUALITY_CHECK transition if no photo is attached.

---

## Today screen

The home screen for Manager and Owner / Admin is not a dashboard. It is an action centre.

### Header

- Shop name and current shift
- Notification badge

### Floor now

For each active bay:
- Vehicle plate
- Customer name
- Service
- Current state
- Assigned technician
- ETA (only shown after assignment)

### Attention required

Only exceptions appear here. Each alert links directly to the action that resolves it.

- Unassigned jobs (CUSTOMER_APPROVED with no bay)
- Quotes awaiting customer approval (QUOTED, time since sent)
- Overdue jobs (IN_PROGRESS, current time past ETA)
- Quality checks pending sign-off
- Vehicles ready for pickup (customer not yet arrived)
- Unpaid invoices
- Low-stock inventory items

Alerts are derived automatically from work order states. No one manually adds them.

### Quick actions

- New intake
- Find customer
- Find vehicle
- Record payment

---

## Job detail structure

1. Header: plate, customer name, current state, elapsed time, ETA (if assigned)
2. Next action: one primary button
3. Timeline: every status change with actor, timestamp, and note
4. Vehicle and customer summary
5. Service checklist with completion state and photos
6. Bay and technician assignment
7. Price approval and invoice
8. Customer communication history
9. Audit log

---

## System architecture

### Three frontends, one backend

```
Mobile app (PWA)             Shop web app (new)      Platform web (existing)
─────────────────────────    ────────────────────    ───────────────────────
Technician  — full           Manager     — full      Pitlane admins
Manager     — floor view     Front desk  — full
Owner/Admin — pulse view     Owner/Admin — full
                             Accounts    — full

                        Common API server
                   Node.js + Express + TypeScript
                   PostgreSQL + Prisma + Socket.io

                          PostgreSQL
```

### Backend strategy

The existing backend (Node.js + Express + Prisma + PostgreSQL) is extended, not replaced.

Additions required:

- New work order lifecycle states (`INSPECTION`, `ASSIGNED`, `QUALITY_CHECK`, `READY_FOR_PICKUP`)
- `Bay` model (id, shopId, name, type, isActive)
- `BayAssignment` model (workOrderId, bayId, technicianId, estimatedCompletionAt)
- `WorkOrderChecklistItem` model (workOrderId, label, isMandatory, requiresPhoto, isDone, doneBy, doneAt, photoUrl)
- `CustomerApproval` model (workOrderId, method, approvedAt, recordedBy)
- `CustomerCommunication` model (workOrderId, channel, direction, content, sentAt)
- New `TenantRole` value: `TENANT_FRONTDESK`
- WhatsApp Business API integration for automatic customer notifications

---

## UX states required for every feature

- Empty state with a useful next action
- Loading state that preserves layout (no layout shift)
- Offline state with graceful degradation (mobile app must work in weak-signal conditions)
- Validation errors shown beside the relevant field
- Permission-limited state explaining why an action is unavailable
- Conflict state: "This record was updated by [name] at [time]. Reload before continuing."
- Success confirmation with the next suggested action
- Undo for safe reversible actions

---

## First approval scope

The prototype covers only this core flow:

1. Sign in with role selection
2. Manager: Today screen (floor view, bay grid, alerts)
3. Front desk: Vehicle intake (scan, match, quote, approval)
4. Manager: Bay assignment
5. Technician: Job view (task focus, checklist, photo)
6. Manager: Quality sign-off
7. Front desk: Pickup and payment close

Finance, inventory, procurement, staff management, reports, and settings are out of scope for the first prototype. They extend the same information model and are designed after this core flow is validated.
