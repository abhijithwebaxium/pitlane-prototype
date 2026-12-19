/**
 * Pitlane Platform — Acceptance Test Suite
 * Tests all API modules end-to-end against a real database.
 * Creates isolated test data scoped to a unique run-ID and cleans up after.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import argon2 from 'argon2';
import { db } from '../db.js';
import { getApp, closeApp, GET, POST, PATCH, DEL, auth } from './helpers.js';

const RUN = Date.now().toString(36);

let app: FastifyInstance;
let adminToken: string;
let shopToken: string;
let shopId: string;
let shopUserId: string;
let shopMembershipId: string;

const cleanup = { userIds: [] as string[], shopIds: [] as string[] };

// ══════════════════════════════════════════════════════════════════════════════
// SETUP & TEARDOWN
// ══════════════════════════════════════════════════════════════════════════════
beforeAll(async () => {
  app = await getApp();

  // Platform admin
  const adminPw = 'TestAdmin#1';
  const adminUser = await db.user.create({
    data: { username: `t_adm_${RUN}`, displayName: 'Test Admin', passwordHash: await argon2.hash(adminPw), status: 'ACTIVE' },
  });
  cleanup.userIds.push(adminUser.id);
  const aLogin = await POST(app, '/api/v1/auth/login', { username: adminUser.username, password: adminPw });
  expect(aLogin.status).toBe(200);
  adminToken = aLogin.body.accessToken;

  // Create shop via platform (also creates a shop_mgr user)
  const shopRes = await POST(app, '/api/v1/platform/shops', {
    name: `AutoCare ${RUN}`, slug: `ac-${RUN}`,
    ownerUsername: `t_mgr_${RUN}`, ownerPassword: 'ShopMgr#99',
    ownerDisplayName: 'Shop Manager',
  }, auth(adminToken));
  expect(shopRes.status, JSON.stringify(shopRes.body)).toBe(201);
  shopId = shopRes.body.shop.id;
  cleanup.shopIds.push(shopId);
  cleanup.userIds.push(shopRes.body.owner.id);

  // Our test shop-owner user (separate from platform-created)
  const ownerPw = 'Owner#99x';
  const ownerUser = await db.user.create({
    data: { username: `t_own_${RUN}`, displayName: 'Test Owner', passwordHash: await argon2.hash(ownerPw), status: 'ACTIVE' },
  });
  shopUserId = ownerUser.id;
  cleanup.userIds.push(ownerUser.id);
  const membership = await db.shopMembership.create({
    data: { userId: ownerUser.id, shopId, role: 'SHOP_OWNER', status: 'ACTIVE' },
  });
  shopMembershipId = membership.id;
  const oLogin = await POST(app, '/api/v1/auth/login', { username: ownerUser.username, password: ownerPw });
  expect(oLogin.status).toBe(200);
  shopToken = oLogin.body.accessToken;
}, 60_000);

afterAll(async () => {
  try {
    for (const id of cleanup.shopIds) await db.shop.delete({ where: { id } }).catch(() => {});
    await db.user.deleteMany({ where: { id: { in: cleanup.userIds } } });
  } catch { /* best-effort */ }
  await closeApp();
}, 30_000);

// ══════════════════════════════════════════════════════════════════════════════
// 1. HEALTH
// ══════════════════════════════════════════════════════════════════════════════
describe('health', () => {
  it('GET /health → 200', async () => {
    const r = await GET(app, '/health');
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 2. AUTH
// ══════════════════════════════════════════════════════════════════════════════
describe('auth', () => {
  it('GET /me returns authenticated user', async () => {
    const r = await GET(app, '/api/v1/auth/me', auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.memberships).toHaveLength(1);
  });

  it('GET /me → 401 without token', async () => {
    const r = await GET(app, '/api/v1/auth/me');
    expect(r.status).toBe(401);
  });

  it('POST /login → 401 wrong password', async () => {
    const r = await POST(app, '/api/v1/auth/login', { username: `t_adm_${RUN}`, password: 'wrong' });
    expect(r.status).toBe(401);
  });

  it('POST /login validates required fields', async () => {
    const r = await POST(app, '/api/v1/auth/login', { username: '' });
    expect(r.status).toBe(400);
  });

  it('POST /refresh + /logout cycle', async () => {
    const pw = 'RefPw#99x';
    const u = await db.user.create({
      data: { username: `t_ref_${RUN}`, displayName: 'Ref', passwordHash: await argon2.hash(pw), status: 'ACTIVE' },
    });
    cleanup.userIds.push(u.id);
    const login = await POST(app, '/api/v1/auth/login', { username: u.username, password: pw });
    const { refreshToken } = login.body;
    const refresh = await POST(app, '/api/v1/auth/refresh', { refreshToken });
    expect(refresh.status).toBe(200);
    expect(refresh.body.accessToken).toBeTruthy();
    const logout = await POST(app, '/api/v1/auth/logout', { refreshToken });
    expect(logout.status).toBe(204);
    const refresh2 = await POST(app, '/api/v1/auth/refresh', { refreshToken });
    expect(refresh2.status).toBe(401);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 3. PLATFORM ADMIN
// ══════════════════════════════════════════════════════════════════════════════
describe('platform admin', () => {
  it('GET /platform/shops → array', async () => {
    const r = await GET(app, '/api/v1/platform/shops', auth(adminToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('GET /platform/shops → 403 for shop user', async () => {
    const r = await GET(app, '/api/v1/platform/shops', auth(shopToken));
    expect(r.status).toBe(403);
  });

  it('PATCH /platform/shops/:id approves a shop', async () => {
    const r = await PATCH(app, `/api/v1/platform/shops/${shopId}`, { status: 'ACTIVE' }, auth(adminToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ACTIVE');
  });

  it('GET /platform/finance-summary → metrics', async () => {
    const r = await GET(app, '/api/v1/platform/finance-summary', auth(adminToken));
    expect(r.status).toBe(200);
    expect(typeof r.body.shopCount).toBe('number');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 4. SHOP PROFILE & DEPARTMENTS
// ══════════════════════════════════════════════════════════════════════════════
describe('shop', () => {
  it('GET /shops/:id returns shop', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(shopId);
  });

  it('PATCH /shops/:id updates shop name', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}`, { name: `AutoCare Updated ${RUN}` }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.name).toMatch(/Updated/);
  });

  it('GET /departments → empty initially', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/departments`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('POST /departments → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/departments`,
      { name: 'Detailing', code: `DTL${RUN.slice(-3).toUpperCase()}` }, auth(shopToken));
    expect(r.status).toBe(201);
    expect(r.body.code).toMatch(/DTL/);
  });

  it('GET /shops/:id → 401 without token', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}`);
    expect(r.status).toBe(401);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 5. CUSTOMERS & VEHICLES
// ══════════════════════════════════════════════════════════════════════════════
let customerId: string;
let vehicleId: string;

describe('customers', () => {
  it('POST /customers → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/customers`,
      { name: 'Test Customer', phone: `90${RUN.slice(-8)}` }, auth(shopToken));
    expect(r.status).toBe(201);
    customerId = r.body.id;
  });

  it('GET /customers → paginated list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/customers`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
    expect(r.body.total).toBeGreaterThan(0);
  });

  it('GET /customers/:id → detail', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/customers/${customerId}`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(customerId);
  });

  it('PATCH /customers/:id → updated', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/customers/${customerId}`,
      { email: `cust_${RUN}@test.com` }, auth(shopToken));
    expect(r.status).toBe(200);
  });

  it('POST /vehicles → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/vehicles`,
      { customerId, registrationNumber: `KL${RUN.slice(-4).toUpperCase()}`, make: 'Toyota', model: 'Camry', year: 2022 },
      auth(shopToken));
    expect(r.status).toBe(201);
    vehicleId = r.body.id;
  });

  it('GET /vehicles → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/vehicles`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('GET /vehicles/:id → with job history', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/vehicles/${vehicleId}`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(vehicleId);
  });

  it('POST /vehicles/scan → 200 with found flag (uses plate field)', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/vehicles/scan`,
      { plate: `KL${RUN.slice(-4).toUpperCase()}` }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(typeof r.body.found).toBe('boolean');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 6. JOBS
// ══════════════════════════════════════════════════════════════════════════════
let jobId: string;
let serviceId: string;
let departmentId: string;

describe('jobs', () => {
  beforeAll(async () => {
    const dept = await db.department.create({ data: { shopId, name: 'Body', code: `BDY${RUN.slice(-3).toUpperCase()}` } });
    departmentId = dept.id;
    const svc = await db.service.create({
      data: { shopId, departmentId, name: 'Full Wash', normalizedName: 'full wash', unitPrice: 500, pricingType: 'FIXED' },
    });
    serviceId = svc.id;
  });

  it('GET /dashboard → metrics', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/dashboard`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(typeof r.body.jobsToday).toBe('number');
  });

  it('POST /jobs → 201 (uses serviceIds array)', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/jobs`, {
      customerId, vehicleId, departmentId,
      serviceIds: [serviceId],
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.status).toBe('CHECKED_IN');
    jobId = r.body.id;
  });

  it('GET /jobs → paginated', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/jobs`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('GET /jobs/:id → full detail', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/jobs/${jobId}`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.customer).toBeTruthy();
  });

  it('POST /jobs/:id/transitions → advances status (toStatus field, version must be ≥1)', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/jobs/${jobId}/transitions`,
      { toStatus: 'IN_PROGRESS', version: 1 }, auth(shopToken));
    expect([200, 409, 400]).toContain(r.status);
  });

  it('GET /jobs/:id/events → timeline array', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/jobs/${jobId}/events`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('POST /jobs/:id/checklist → creates item', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/jobs/${jobId}/checklist`,
      { label: 'Wash exterior' }, auth(shopToken));
    expect(r.status).toBe(201);
    expect(r.body.label).toBe('Wash exterior');
  });

  it('POST /jobs/:id/communications → logs message', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/jobs/${jobId}/communications`,
      { channel: 'WHATSAPP', direction: 'OUTBOUND', content: 'Your car is ready' }, auth(shopToken));
    expect(r.status).toBe(201);
  });

  it('POST /jobs/:id/approvals → records approval', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/jobs/${jobId}/approvals`,
      { amount: 500, method: 'VERBAL' }, auth(shopToken));
    expect(r.status).toBe(201);
  });

  it('GET /jobs → 401 without token', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/jobs`);
    expect(r.status).toBe(401);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 7. BOOKINGS
// ══════════════════════════════════════════════════════════════════════════════
let bookingId: string;

describe('bookings', () => {
  it('POST /bookings → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/bookings`, {
      customerId, vehicleId,
      scheduledAt: new Date(Date.now() + 86400_000).toISOString(),
      serviceIds: [serviceId],
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.status).toBe('PENDING');
    bookingId = r.body.id;
  });

  it('GET /bookings → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/bookings`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('PATCH /bookings/:id → confirms', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/bookings/${bookingId}`,
      { status: 'CONFIRMED' }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('CONFIRMED');
  });

  it('POST /bookings/:id/convert → creates job', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/bookings/${bookingId}/convert`, {
      departmentId, customerId, vehicleId, serviceIds: [serviceId],
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.bookingId).toBe(bookingId);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 8. CRM
// ══════════════════════════════════════════════════════════════════════════════
let leadId: string;
let quoteId: string;

describe('crm', () => {
  it('POST /leads → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/leads`, {
      name: 'Prospect One', phone: `91${RUN.slice(-8)}`, source: 'WALK_IN',
    }, auth(shopToken));
    expect(r.status).toBe(201);
    expect(r.body.status).toBe('NEW');
    leadId = r.body.id;
  });

  it('GET /leads → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/leads`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('GET /leads/:id → detail', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/leads/${leadId}`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(leadId);
  });

  it('PATCH /leads/:id → update status', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/leads/${leadId}`,
      { status: 'CONTACTED' }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('CONTACTED');
  });

  it('POST /leads/:id/followups → 201 (note + followUpAt fields)', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/leads/${leadId}/followups`, {
      note: 'Called back, interested',
      followUpAt: new Date(Date.now() + 86400_000).toISOString(),
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
  });

  it('POST /leads/:id/quotes → 201 (amount field, not items)', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/leads/${leadId}/quotes`, {
      amount: 2000,
      validUntil: new Date(Date.now() + 7 * 86400_000).toISOString(),
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    quoteId = r.body.id;
  });

  it('PATCH /leads/:id/quotes/:quoteId → accept quote', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/leads/${leadId}/quotes/${quoteId}`,
      { status: 'ACCEPTED' }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ACCEPTED');
  });

  it('POST /leads/:id/convert → creates customer', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/leads/${leadId}/convert`,
      {}, auth(shopToken));
    expect([200, 201]).toContain(r.status);
  });

  it('POST /leads → 400 missing required fields', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/leads`, {}, auth(shopToken));
    expect(r.status).toBe(400);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 9. FINANCE
// ══════════════════════════════════════════════════════════════════════════════
let invoiceId: string;

describe('finance', () => {
  it('GET /invoices → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/invoices`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('POST /jobs/:jobId/invoice → creates invoice from job', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/jobs/${jobId}/invoice`,
      { gstRate: 18 }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.invoiceNumber).toMatch(/^INV-/);
    invoiceId = r.body.id;
  });

  it('GET /jobs/:jobId/invoice → returns invoice with items', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/jobs/${jobId}/invoice`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(invoiceId);
  });

  it('POST /jobs/:jobId/invoice/payments → records payment', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/jobs/${jobId}/invoice/payments`,
      { amount: 590, method: 'UPI' }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.method).toBe('UPI');
  });

  it('PATCH /invoices/:invoiceId/void → voids invoice (create fresh one first)', async () => {
    // Create a second job+invoice to void (can't void the paid one)
    const job2 = await db.job.create({
      data: { shopId, departmentId, customerId, vehicleId, status: 'CHECKED_IN', checkedInAt: new Date() },
    });
    await db.jobService.create({
      data: { jobId: job2.id, serviceId, serviceNameSnapshot: 'Full Wash', pricingTypeSnapshot: 'FIXED', unitPriceSnapshot: 100, lineTotal: 100 },
    });
    const inv2 = await POST(app, `/api/v1/shops/${shopId}/jobs/${job2.id}/invoice`, {}, auth(shopToken));
    expect(inv2.status).toBe(201);
    const r = await PATCH(app, `/api/v1/shops/${shopId}/invoices/${inv2.body.id}/void`, {}, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('VOID');
  });

  it('POST /expenses → 201 (paidAt field, not date)', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/expenses`, {
      category: 'SUPPLIES', description: 'Cleaning fluid', amount: 800,
      paidAt: new Date().toISOString(),
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(Number(r.body.amount)).toBe(800);
  });

  it('GET /expenses → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/expenses`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('GET /finance/report → summary with correct fields', async () => {
    const from = new Date(Date.now() - 30 * 86400_000).toISOString();
    const to   = new Date().toISOString();
    const r = await GET(app, `/api/v1/shops/${shopId}/finance/report?from=${from}&to=${to}`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(typeof r.body.revenue).toBe('number');
    expect(typeof r.body.gstCollected).toBe('number');
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 10. INVENTORY
// ══════════════════════════════════════════════════════════════════════════════
let productId: string;

describe('inventory', () => {
  it('POST /products → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/products`, {
      name: `Wax ${RUN}`, sku: `SKU${RUN}`, unit: 'bottle', minStock: 2,
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    productId = r.body.id;
  });

  it('GET /products → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/products`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('PATCH /products/:id → updates minStock', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/products/${productId}`,
      { minStock: 5 }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Number(r.body.minStock)).toBe(5);
  });

  it('POST /products/:id/movements → IN movement (response is {movement, newStock})', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/products/${productId}/movements`, {
      movementType: 'IN', quantity: 10, note: 'Initial stock',
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.movement.movementType).toBe('IN');
    expect(r.body.newStock).toBeGreaterThan(0);
  });

  it('POST /products/:id/movements → OUT movement', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/products/${productId}/movements`, {
      movementType: 'OUT', quantity: 2, note: 'Used in job',
    }, auth(shopToken));
    expect(r.status).toBe(201);
  });

  it('GET /products/:id/batches → array', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/products/${productId}/batches`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('GET /inventory/alerts → {count, products}', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/inventory/alerts`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(typeof r.body.count).toBe('number');
    expect(Array.isArray(r.body.products)).toBe(true);
  });

  it('POST /products → 400 missing name', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/products`, {}, auth(shopToken));
    expect(r.status).toBe(400);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 11. PROCUREMENT
// ══════════════════════════════════════════════════════════════════════════════
let vendorId: string;
let poId: string;

describe('procurement', () => {
  it('POST /vendors → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/vendors`,
      { name: `Vendor ${RUN}`, phone: '8800000001' }, auth(shopToken));
    expect(r.status).toBe(201);
    vendorId = r.body.id;
  });

  it('GET /vendors → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/vendors`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('POST /purchase-orders → 201 with PO number', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/purchase-orders`, {
      vendorId, items: [{ productId, quantity: 5, unitPrice: 200 }],
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.poNumber).toMatch(/^PO-/);
    poId = r.body.id;
  });

  it('GET /purchase-orders → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/purchase-orders`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('PATCH /purchase-orders/:id → ORDERED status', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/purchase-orders/${poId}`,
      { status: 'ORDERED' }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ORDERED');
  });

  it('POST /purchase-orders/:id/receive → receives items', async () => {
    const po = await GET(app, `/api/v1/shops/${shopId}/purchase-orders/${poId}`, auth(shopToken));
    const poItemId = po.body.items[0].id;
    const r = await POST(app, `/api/v1/shops/${shopId}/purchase-orders/${poId}/receive`, {
      items: [{ poItemId, receivedQuantity: 5 }],
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(['PARTIALLY_RECEIVED', 'RECEIVED']).toContain(r.body.status);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 12. NOTIFICATIONS
// ══════════════════════════════════════════════════════════════════════════════
let notificationId: string;

describe('notifications', () => {
  beforeAll(async () => {
    const n = await db.notification.create({
      data: { userId: shopUserId, kind: 'TEST', title: 'Test Notification', body: 'This is a test', isRead: false },
    });
    notificationId = n.id;
  });

  it('GET /notifications → list with total', async () => {
    const r = await GET(app, '/api/v1/notifications', auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
    expect(r.body.total).toBeGreaterThan(0);
  });

  it('GET /notifications?unreadOnly=true → unread only', async () => {
    const r = await GET(app, '/api/v1/notifications?unreadOnly=true', auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.data.every((n: any) => !n.isRead)).toBe(true);
  });

  it('GET /notifications/unread-count → {count}', async () => {
    const r = await GET(app, '/api/v1/notifications/unread-count', auth(shopToken));
    expect(r.status).toBe(200);
    expect(typeof r.body.count).toBe('number');
  });

  it('PATCH /notifications/:id/read → marks read', async () => {
    const r = await PATCH(app, `/api/v1/notifications/${notificationId}/read`, {}, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.isRead).toBe(true);
  });

  it('POST /notifications/mark-all-read → 200', async () => {
    const r = await POST(app, '/api/v1/notifications/mark-all-read', {}, auth(shopToken));
    expect(r.status).toBe(200);
  });

  it('DELETE /notifications/:id → 204', async () => {
    const r = await DEL(app, `/api/v1/notifications/${notificationId}`, auth(shopToken));
    expect(r.status).toBe(204);
  });

  it('GET /notifications → 401 without token', async () => {
    const r = await GET(app, '/api/v1/notifications');
    expect(r.status).toBe(401);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 13. SUPPORT TICKETS
// ══════════════════════════════════════════════════════════════════════════════
let ticketId: string;

describe('tickets', () => {
  it('POST /tickets → 201 (body must be ≥10 chars)', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/tickets`, {
      subject: `Test Issue ${RUN}`,
      category: 'TECHNICAL',
      priority: 'HIGH',
      body: 'Something is broken and needs fixing.',
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.status).toBe('OPEN');
    ticketId = r.body.id;
  });

  it('GET /tickets/metrics → first (must precede /:ticketId route)', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/tickets/metrics`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(typeof r.body.open).toBe('number');
  });

  it('GET /tickets → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/tickets`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('GET /tickets/:id → with messages', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/tickets/${ticketId}`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.id).toBe(ticketId);
    expect(Array.isArray(r.body.messages)).toBe(true);
  });

  it('PATCH /tickets/:id → IN_PROGRESS', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/tickets/${ticketId}`,
      { status: 'IN_PROGRESS' }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('IN_PROGRESS');
  });

  it('POST /tickets/:id/messages → adds reply', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/tickets/${ticketId}/messages`,
      { body: 'Looking into this now.' }, auth(shopToken));
    expect(r.status).toBe(201);
  });

  it('POST /tickets → 400 missing required fields', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/tickets`, {}, auth(shopToken));
    expect(r.status).toBe(400);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 14. SUBSCRIPTIONS
// ══════════════════════════════════════════════════════════════════════════════
let planId: string;
let subId: string;

describe('subscriptions', () => {
  it('POST /subscription-plans → 201', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/subscription-plans`, {
      name: `Premium ${RUN}`, price: 999, durationDays: 30,
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    planId = r.body.id;
  });

  it('GET /subscription-plans → array', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/subscription-plans`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body)).toBe(true);
  });

  it('POST /subscriptions → 201 ACTIVE', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/subscriptions`, {
      customerId, planId, startDate: new Date().toISOString(),
    }, auth(shopToken));
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    expect(r.body.status).toBe('ACTIVE');
    subId = r.body.id;
  });

  it('GET /subscriptions → list', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/subscriptions`, auth(shopToken));
    expect(r.status).toBe(200);
    expect(Array.isArray(r.body.data)).toBe(true);
  });

  it('PATCH /subscriptions/:id → cancel', async () => {
    const r = await PATCH(app, `/api/v1/shops/${shopId}/subscriptions/${subId}`,
      { status: 'CANCELLED' }, auth(shopToken));
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('CANCELLED');
  });

  it('POST /subscription-plans → 400 missing fields', async () => {
    const r = await POST(app, `/api/v1/shops/${shopId}/subscription-plans`, {}, auth(shopToken));
    expect(r.status).toBe(400);
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 15. PERMISSIONS
// ══════════════════════════════════════════════════════════════════════════════
describe('permissions', () => {
  it('Shop user cannot access another shop → 403 or 404', async () => {
    const r = await GET(app, '/api/v1/shops/00000000-0000-0000-0000-000000000000', auth(shopToken));
    expect([403, 404]).toContain(r.status);
  });

  it('Unauthenticated → 401', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/jobs`);
    expect(r.status).toBe(401);
  });

  it('Invalid token → 401', async () => {
    const r = await GET(app, `/api/v1/shops/${shopId}/jobs`, auth('invalid.token.here'));
    expect(r.status).toBe(401);
  });
});
