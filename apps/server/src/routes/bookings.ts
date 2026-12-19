import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, managerRoles } from '../middleware.js';

export function registerBookingRoutes(app: FastifyInstance) {
  const base = '/api/v1/shops/:shopId/bookings';

  app.get(base, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { status?: string; date?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = { shopId };
    if (q.status) where.status = q.status;
    if (q.date) {
      const d = new Date(q.date);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      where.scheduledAt = { gte: d, lt: next };
    }
    const [data, total] = await Promise.all([
      db.booking.findMany({
        where,
        include: {
          customer: true,
          vehicle: true,
          services: { include: { service: true } },
          createdBy: { select: { displayName: true } },
        },
        orderBy: { scheduledAt: 'asc' },
        take,
        skip,
      }),
      db.booking.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.get(`${base}/:bookingId`, async (request, reply) => {
    const { shopId, bookingId } = request.params as { shopId: string; bookingId: string };
    await shopAccess(request, shopId);
    const booking = await db.booking.findFirst({
      where: { id: bookingId, shopId },
      include: {
        customer: true,
        vehicle: true,
        services: { include: { service: true } },
        jobs: { include: { services: true } },
      },
    });
    if (!booking) return reply.notFound('Booking not found');
    return booking;
  });

  app.post(base, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        scheduledAt: z.string().datetime(),
        source: z.enum(['WALK_IN', 'PHONE', 'WHATSAPP', 'WEB', 'APP']).default('WALK_IN'),
        customerId: z.string().uuid().optional(),
        vehicleId: z.string().uuid().optional(),
        customerName: z.string().optional(),
        customerPhone: z.string().optional(),
        notes: z.string().max(2000).optional(),
        serviceIds: z.array(z.string().uuid()).min(1).optional(),
      })
      .parse(request.body);

    if (input.customerId) {
      const customer = await db.customer.findFirst({ where: { id: input.customerId, shopId } });
      if (!customer) return reply.notFound('Customer not found');
    }
    if (input.vehicleId) {
      const vehicle = await db.vehicle.findFirst({ where: { id: input.vehicleId, shopId } });
      if (!vehicle) return reply.notFound('Vehicle not found');
    }

    const booking = await db.booking.create({
      data: {
        shopId,
        customerId: input.customerId,
        vehicleId: input.vehicleId,
        scheduledAt: new Date(input.scheduledAt),
        source: input.source,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        notes: input.notes,
        createdById: access.userId,
        status: 'PENDING',
      },
    });

    if (input.serviceIds?.length) {
      const services = await db.service.findMany({ where: { id: { in: input.serviceIds }, shopId } });
      for (const svc of services) {
        await db.bookingService.create({ data: { bookingId: booking.id, serviceId: svc.id } });
      }
    }

    return reply.code(201).send(
      await db.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: { customer: true, vehicle: true, services: { include: { service: true } } },
      }),
    );
  });

  app.patch(`${base}/:bookingId`, async (request, reply) => {
    const { shopId, bookingId } = request.params as { shopId: string; bookingId: string };
    const access = await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        status: z.enum(['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED']).optional(),
        scheduledAt: z.string().datetime().optional(),
        notes: z.string().optional(),
        rejectionReason: z.string().optional(),
      })
      .parse(request.body);
    const booking = await db.booking.findFirst({ where: { id: bookingId, shopId } });
    if (!booking) return reply.notFound('Booking not found');
    const data: Record<string, unknown> = { ...input };
    if (input.scheduledAt) data.scheduledAt = new Date(input.scheduledAt);
    if (input.status === 'CONFIRMED') data.confirmedById = access.userId;
    return db.booking.update({ where: { id: bookingId }, data });
  });

  // Convert booking to job
  app.post(`${base}/:bookingId/convert`, async (request, reply) => {
    const { shopId, bookingId } = request.params as { shopId: string; bookingId: string };
    const access = await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        departmentId: z.string().uuid(),
        customerId: z.string().uuid(),
        vehicleId: z.string().uuid(),
        serviceIds: z.array(z.string().uuid()).min(1),
        assignedToId: z.string().uuid().nullable().optional(),
      })
      .parse(request.body);
    const booking = await db.booking.findFirst({ where: { id: bookingId, shopId } });
    if (!booking) return reply.notFound('Booking not found');
    if (booking.status === 'CANCELLED' || booking.status === 'REJECTED') {
      return reply.badRequest('Cannot convert a cancelled or rejected booking');
    }

    const [customer, vehicle, department, services] = await Promise.all([
      db.customer.findFirst({ where: { id: input.customerId, shopId } }),
      db.vehicle.findFirst({ where: { id: input.vehicleId, shopId } }),
      db.department.findFirst({ where: { id: input.departmentId, shopId } }),
      db.service.findMany({ where: { id: { in: input.serviceIds }, shopId } }),
    ]);
    if (!customer || !vehicle || !department || services.length !== input.serviceIds.length) {
      return reply.badRequest('Invalid customer, vehicle, department, or services');
    }

    const assignedMembership = input.assignedToId
      ? await db.shopMembership.findFirst({ where: { id: input.assignedToId, shopId, role: 'TECHNICIAN', status: 'ACTIVE' } })
      : null;

    const status = assignedMembership ? 'ASSIGNED' : 'CHECKED_IN';
    const job = await db.job.create({
      data: {
        shopId,
        departmentId: department.id,
        customerId: customer.id,
        vehicleId: vehicle.id,
        assignedToId: assignedMembership?.id,
        bookingId: booking.id,
        status,
        checkedInAt: new Date(),
      },
    });

    for (const service of services) {
      await db.jobService.create({
        data: {
          jobId: job.id,
          serviceId: service.id,
          serviceNameSnapshot: service.name,
          pricingTypeSnapshot: service.pricingType,
          unitPriceSnapshot: service.unitPrice,
          lineTotal: service.unitPrice,
        },
      });
    }

    await db.jobEvent.create({
      data: { jobId: job.id, actorUserId: access.userId, eventType: 'JOB_CREATED', toStatus: status },
    });

    await db.booking.update({
      where: { id: bookingId },
      data: { status: 'COMPLETED' },
    });

    return reply.code(201).send(
      await db.job.findUniqueOrThrow({
        where: { id: job.id },
        include: { services: true, vehicle: true, customer: true },
      }),
    );
  });
}
