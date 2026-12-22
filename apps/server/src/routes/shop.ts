import type { FastifyInstance } from 'fastify';
import argon2 from 'argon2';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, managerRoles } from '../middleware.js';

export function registerShopRoutes(app: FastifyInstance) {
  app.get('/api/v1/shops/:shopId/shifts', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { from?: string; to?: string };
    return db.staffShift.findMany({ where: { shopId, ...(q.from || q.to ? { shiftDate: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(q.to) } : {}) } } : {}) }, include: { membership: { include: { user: { select: { displayName: true, username: true } } } } }, orderBy: [{ shiftDate: 'asc' }, { startTime: 'asc' }] });
  });
  app.post('/api/v1/shops/:shopId/shifts', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z.object({ membershipId: z.string().uuid(), shiftDate: z.string().date(), startTime: z.string().regex(/^\d{2}:\d{2}$/), endTime: z.string().regex(/^\d{2}:\d{2}$/), notes: z.string().optional() }).parse(request.body);
    if (input.startTime >= input.endTime) return reply.badRequest('Shift end time must be after start time');
    const member = await db.shopMembership.findFirst({ where: { id: input.membershipId, shopId, status: 'ACTIVE' } });
    if (!member) return reply.notFound('Active staff member not found');
    const overlap = await db.staffShift.findFirst({ where: { shopId, membershipId: input.membershipId, shiftDate: new Date(input.shiftDate), startTime: { lt: input.endTime }, endTime: { gt: input.startTime } } });
    if (overlap) return reply.conflict('Staff member already has an overlapping shift');
    return reply.code(201).send(await db.staffShift.create({ data: { ...input, shopId, shiftDate: new Date(input.shiftDate) } }));
  });
  app.delete('/api/v1/shops/:shopId/shifts/:shiftId', async (request, reply) => { const { shopId, shiftId } = request.params as { shopId: string; shiftId: string }; await shopAccess(request, shopId, [...managerRoles]); const shift = await db.staffShift.findFirst({ where: { id: shiftId, shopId } }); if (!shift) return reply.notFound('Shift not found'); await db.staffShift.delete({ where: { id: shiftId } }); return reply.code(204).send(); });
  app.patch('/api/v1/shops/:shopId/shifts/:shiftId', async (request, reply) => { const { shopId, shiftId } = request.params as { shopId: string; shiftId: string }; await shopAccess(request, shopId, [...managerRoles]); const input = z.object({ membershipId: z.string().uuid().optional(), shiftDate: z.string().date().optional(), startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(), endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(), notes: z.string().optional() }).parse(request.body); const current = await db.staffShift.findFirst({ where: { id: shiftId, shopId } }); if (!current) return reply.notFound('Shift not found'); const start = input.startTime ?? current.startTime, end = input.endTime ?? current.endTime; if (start >= end) return reply.badRequest('Shift end time must be after start time'); return db.staffShift.update({ where: { id: shiftId }, data: { ...input, ...(input.shiftDate ? { shiftDate: new Date(input.shiftDate) } : {}) } }); });
  app.post('/api/v1/shops/:shopId/shifts/:shiftId/clock-in', async (request, reply) => { const { shopId, shiftId } = request.params as { shopId: string; shiftId: string }; const access = await shopAccess(request, shopId); const shift = await db.staffShift.findFirst({ where: { id: shiftId, shopId, membership: { userId: access.userId } } }); if (!shift) return reply.notFound('Your shift was not found'); return db.staffShift.update({ where: { id: shiftId }, data: { checkedInAt: new Date(), checkedOutAt: null } }); });
  app.post('/api/v1/shops/:shopId/shifts/:shiftId/clock-out', async (request, reply) => { const { shopId, shiftId } = request.params as { shopId: string; shiftId: string }; const access = await shopAccess(request, shopId); const shift = await db.staffShift.findFirst({ where: { id: shiftId, shopId, membership: { userId: access.userId } } }); if (!shift) return reply.notFound('Your shift was not found'); return db.staffShift.update({ where: { id: shiftId }, data: { checkedOutAt: new Date() } }); });
  // ── Shop profile ───────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    return db.shop.findUniqueOrThrow({ where: { id: shopId } });
  });

  app.patch('/api/v1/shops/:shopId', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().trim().min(2).optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        address: z.string().optional(),
        category: z.string().optional(),
        timezone: z.string().optional(),
        workingHoursJson: z.any().optional(),
        offDaysJson: z.any().optional(),
      })
      .parse(request.body);
    return db.shop.update({ where: { id: shopId }, data: input });
  });

  // ── Departments ────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/departments', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    return db.department.findMany({
      where: { shopId, active: true },
      orderBy: { name: 'asc' },
    });
  });

  app.post('/api/v1/shops/:shopId/departments', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({ name: z.string().trim().min(2), code: z.string().trim().regex(/^[A-Z0-9_]+$/) })
      .parse(request.body);
    return reply
      .code(201)
      .send(await db.department.create({ data: { ...input, shopId } }));
  });

  app.patch('/api/v1/shops/:shopId/departments/:departmentId', async (request) => {
    const { shopId, departmentId } = request.params as { shopId: string; departmentId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({ name: z.string().trim().min(2).optional(), active: z.boolean().optional() })
      .parse(request.body);
    return db.department.update({ where: { id: departmentId }, data: input });
  });

  // ── Services ───────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/services', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    return db.service.findMany({
      where: { shopId, active: true },
      include: { department: true },
      orderBy: { name: 'asc' },
    });
  });

  app.post('/api/v1/shops/:shopId/services', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        departmentId: z.string().uuid(),
        name: z.string().trim().min(2),
        description: z.string().max(1000).optional(),
        unitPrice: z.number().nonnegative(),
        pricingType: z.enum(['FIXED', 'PER_SQ_FT', 'PER_PANEL']).default('FIXED'),
        requiresBeforePhoto: z.boolean().optional(),
        requiresAfterPhoto: z.boolean().optional(),
      })
      .parse(request.body);
    const department = await db.department.findFirst({
      where: { id: input.departmentId, shopId },
    });
    if (!department) return reply.notFound('Department not found');
    return reply.code(201).send(
      await db.service.create({
        data: {
          ...input,
          shopId,
          normalizedName: input.name.toLowerCase(),
          unitPrice: input.unitPrice,
        },
      }),
    );
  });

  app.patch('/api/v1/shops/:shopId/services/:serviceId', async (request, reply) => {
    const { shopId, serviceId } = request.params as { shopId: string; serviceId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().trim().min(2).optional(),
        description: z.string().max(1000).optional(),
        unitPrice: z.number().nonnegative().optional(),
        pricingType: z.enum(['FIXED', 'PER_SQ_FT', 'PER_PANEL']).optional(),
        active: z.boolean().optional(),
        requiresBeforePhoto: z.boolean().optional(),
        requiresAfterPhoto: z.boolean().optional(),
      })
      .parse(request.body);
    const data: Record<string, unknown> = { ...input };
    if (input.name) data.normalizedName = input.name.toLowerCase();
    return db.service.update({ where: { id: serviceId }, data });
  });

  // ── Members ────────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/members', async (request) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId);
    const memberships = await db.shopMembership.findMany({
      where: {
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { id: access.membershipId }
          : {}),
      },
      include: {
        user: { select: { id: true, username: true, displayName: true, status: true } },
      },
      orderBy: { user: { displayName: 'asc' } },
    });
    return memberships.map((m) => ({ id: m.id, role: m.role, status: m.status, user: m.user }));
  });

  app.post('/api/v1/shops/:shopId/members', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        username: z.string().min(3),
        password: z.string().min(8),
        displayName: z.string().min(2),
        role: z.enum(['MANAGER', 'TECHNICIAN', 'FRONT_DESK', 'FINANCE']),
        email: z.string().email().optional(),
      })
      .parse(request.body);
    const passwordHash = await argon2.hash(input.password);
    const member = await db.user.create({
      data: { username: input.username, displayName: input.displayName, passwordHash, email: input.email },
    });
    const membership = await db.shopMembership.create({
      data: { shopId, userId: member.id, role: input.role },
    });
    return reply.code(201).send({
      id: member.id,
      username: member.username,
      displayName: member.displayName,
      membership,
    });
  });

  app.patch('/api/v1/shops/:shopId/members/:membershipId', async (request, reply) => {
    const { shopId, membershipId } = request.params as { shopId: string; membershipId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        role: z.enum(['MANAGER', 'TECHNICIAN', 'FRONT_DESK', 'FINANCE']).optional(),
        status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
        displayName: z.string().trim().min(2).optional(),
        email: z.string().email().optional(),
        phone: z.string().optional(),
        password: z.string().min(8).optional(),
      })
      .parse(request.body);
    const membership = await db.shopMembership.findFirst({
      where: { id: membershipId, shopId },
    });
    if (!membership) return reply.notFound('Membership not found');
    const { displayName, email, phone, password, role, status } = input;
    if (displayName || email || phone || password) {
      await db.user.update({ where: { id: membership.userId }, data: { ...(displayName ? { displayName } : {}), ...(email ? { email } : {}), ...(phone ? { phone } : {}), ...(password ? { passwordHash: await argon2.hash(password) } : {}) } });
    }
    return db.shopMembership.update({ where: { id: membershipId }, data: { ...(role ? { role } : {}), ...(status ? { status } : {}) } });
  });

  app.delete('/api/v1/shops/:shopId/members/:membershipId', async (request, reply) => {
    const { shopId, membershipId } = request.params as { shopId: string; membershipId: string };
    await shopAccess(request, shopId, ['SHOP_OWNER']);
    const membership = await db.shopMembership.findFirst({
      where: { id: membershipId, shopId },
    });
    if (!membership) return reply.notFound('Membership not found');
    if (membership.role === 'SHOP_OWNER') return reply.badRequest('Cannot remove shop owner');
    await db.shopMembership.update({
      where: { id: membershipId },
      data: { status: 'SUSPENDED' },
    });
    return { removed: true };
  });

  // ── Customers ──────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/customers', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { query?: string; page?: string; archived?: string };
    const query = String(q.query ?? '');
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where = {
      shopId,
      isArchived: q.archived === 'true',
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: 'insensitive' as const } },
              { phone: { contains: query } },
              { email: { contains: query, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      db.customer.findMany({ where, take, skip, orderBy: { name: 'asc' } }),
      db.customer.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.get('/api/v1/shops/:shopId/customers/:customerId', async (request, reply) => {
    const { shopId, customerId } = request.params as { shopId: string; customerId: string };
    await shopAccess(request, shopId);
    const customer = await db.customer.findFirst({
      where: { id: customerId, shopId },
      include: {
        vehicles: { where: { isArchived: false } },
        jobs: { orderBy: { createdAt: 'desc' }, take: 25, include: { vehicle: true, services: true, invoice: { select: { id: true, total: true, paidAmount: true, status: true } }, communications: { orderBy: { sentAt: 'desc' }, take: 10 } } },
        _count: { select: { jobs: true } },
      },
    });
    if (!customer) return reply.notFound('Customer not found');
    return customer;
  });
  app.get('/api/v1/shops/:shopId/customers/:customerId/balance', async (request, reply) => {
    const { shopId, customerId } = request.params as { shopId: string; customerId: string };
    await shopAccess(request, shopId);
    const invoices = await db.invoice.findMany({ where: { shopId, job: { customerId } }, select: { id: true, jobId: true, total: true, paidAmount: true, status: true, invoiceNumber: true }, orderBy: { createdAt: 'desc' } });
    return { customerId, outstanding: invoices.reduce((sum, invoice) => sum + Math.max(0, Number(invoice.total) - Number(invoice.paidAmount)), 0), invoices };
  });

  app.post('/api/v1/shops/:shopId/customers', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        name: z.string().min(2),
        phone: z.string().min(5),
        email: z.string().email().optional(),
        address: z.string().optional(),
        notes: z.string().optional(),
        alternatePhone: z.string().optional(),
      })
      .parse(request.body);
    const normalizedPhone = input.phone.replace(/\D/g, '');
    // Duplicate prevention
    const existing = await db.customer.findFirst({
      where: { shopId, normalizedPhone, isArchived: false },
    });
    if (existing) {
      return reply
        .code(409)
        .send({ error: { code: 'DUPLICATE_PHONE', message: 'A customer with this phone already exists', existingId: existing.id } });
    }
    return reply.code(201).send(
      await db.customer.create({
        data: { ...input, shopId, normalizedPhone },
      }),
    );
  });

  app.patch('/api/v1/shops/:shopId/customers/:customerId', async (request, reply) => {
    const { shopId, customerId } = request.params as { shopId: string; customerId: string };
    await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        name: z.string().min(2).optional(),
        phone: z.string().min(5).optional(),
        email: z.string().email().optional(),
        address: z.string().optional(),
        notes: z.string().optional(),
        alternatePhone: z.string().optional(),
      })
      .parse(request.body);
    const customer = await db.customer.findFirst({ where: { id: customerId, shopId } });
    if (!customer) return reply.notFound('Customer not found');
    const data: Record<string, unknown> = { ...input };
    if (input.phone) data.normalizedPhone = input.phone.replace(/\D/g, '');
    return db.customer.update({ where: { id: customerId }, data });
  });

  app.delete('/api/v1/shops/:shopId/customers/:customerId', async (request, reply) => {
    const { shopId, customerId } = request.params as { shopId: string; customerId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const customer = await db.customer.findFirst({ where: { id: customerId, shopId } });
    if (!customer) return reply.notFound('Customer not found');
    return db.customer.update({ where: { id: customerId }, data: { isArchived: true } });
  });

  // ── Vehicles ───────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/vehicles', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { plate?: string; customerId?: string };
    const plate = String(q.plate ?? '').replace(/\s+/g, '').toUpperCase();
    return db.vehicle.findMany({
      where: {
        shopId,
        isArchived: false,
        ...(plate ? { normalizedRegistrationNumber: { contains: plate } } : {}),
        ...(q.customerId ? { customerId: q.customerId } : {}),
      },
      include: { customer: true },
      take: 50,
    });
  });

  app.get('/api/v1/shops/:shopId/vehicles/:vehicleId', async (request, reply) => {
    const { shopId, vehicleId } = request.params as { shopId: string; vehicleId: string };
    await shopAccess(request, shopId);
    const vehicle = await db.vehicle.findFirst({
      where: { id: vehicleId, shopId },
      include: {
        customer: true,
        jobs: { orderBy: { createdAt: 'desc' }, take: 10, include: { services: true } },
      },
    });
    if (!vehicle) return reply.notFound('Vehicle not found');
    return vehicle;
  });

  app.post('/api/v1/shops/:shopId/vehicles', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        customerId: z.string().uuid(),
        registrationNumber: z.string().min(2),
        make: z.string().min(1),
        model: z.string().min(1),
        year: z.number().int().min(1900).max(2100).optional(),
        color: z.string().optional(),
        notes: z.string().optional(),
      })
      .parse(request.body);
    const customer = await db.customer.findFirst({ where: { id: input.customerId, shopId } });
    if (!customer) return reply.notFound('Customer not found');
    const normalized = input.registrationNumber.replace(/\s+/g, '').toUpperCase();
    const existing = await db.vehicle.findFirst({
      where: { shopId, normalizedRegistrationNumber: normalized, isArchived: false },
    });
    if (existing) {
      return reply.code(409).send({
        error: { code: 'DUPLICATE_PLATE', message: 'A vehicle with this plate already exists', existingId: existing.id },
      });
    }
    return reply.code(201).send(
      await db.vehicle.create({
        data: {
          ...input,
          shopId,
          registrationNumber: input.registrationNumber.toUpperCase(),
          normalizedRegistrationNumber: normalized,
        },
      }),
    );
  });

  app.patch('/api/v1/shops/:shopId/vehicles/:vehicleId', async (request, reply) => {
    const { shopId, vehicleId } = request.params as { shopId: string; vehicleId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        make: z.string().min(1).optional(),
        model: z.string().min(1).optional(),
        year: z.number().int().optional(),
        color: z.string().optional(),
        notes: z.string().optional(),
      })
      .parse(request.body);
    const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId, shopId } });
    if (!vehicle) return reply.notFound('Vehicle not found');
    return db.vehicle.update({ where: { id: vehicleId }, data: input });
  });

  app.delete('/api/v1/shops/:shopId/vehicles/:vehicleId', async (request, reply) => {
    const { shopId, vehicleId } = request.params as { shopId: string; vehicleId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId, shopId } });
    if (!vehicle) return reply.notFound('Vehicle not found');
    return db.vehicle.update({ where: { id: vehicleId }, data: { isArchived: true } });
  });

  // Vehicle scan endpoint
  app.post('/api/v1/shops/:shopId/vehicles/scan', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const input = z
      .object({ plate: z.string().min(1) })
      .parse(request.body);
    const normalized = input.plate.replace(/\s+/g, '').toUpperCase();
    const vehicle = await db.vehicle.findFirst({
      where: { shopId, normalizedRegistrationNumber: normalized, isArchived: false },
      include: { customer: true },
    });
    return { normalized, found: !!vehicle, vehicle: vehicle ?? null };
  });
}
