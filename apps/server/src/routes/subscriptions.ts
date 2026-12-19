import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, managerRoles } from '../middleware.js';

export function registerSubscriptionRoutes(app: FastifyInstance) {
  // ── Subscription plans ─────────────────────────────────────────────────────
  const planBase = '/api/v1/shops/:shopId/subscription-plans';

  app.get(planBase, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    return db.subscriptionPlan.findMany({
      where: { shopId, isActive: true },
      include: { services: { include: { service: true } } },
      orderBy: { name: 'asc' },
    });
  });

  app.post(planBase, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().min(2),
        description: z.string().optional(),
        price: z.number().nonnegative(),
        durationDays: z.number().int().positive(),
        serviceIds: z.array(z.string().uuid()).optional(),
      })
      .parse(request.body);
    const plan = await db.subscriptionPlan.create({
      data: { shopId, name: input.name, description: input.description, price: input.price, durationDays: input.durationDays },
    });
    if (input.serviceIds?.length) {
      const services = await db.service.findMany({ where: { id: { in: input.serviceIds }, shopId } });
      for (const svc of services) {
        await db.subscriptionPlanService.create({ data: { planId: plan.id, serviceId: svc.id } });
      }
    }
    return reply.code(201).send(
      await db.subscriptionPlan.findUniqueOrThrow({
        where: { id: plan.id },
        include: { services: { include: { service: true } } },
      }),
    );
  });

  app.patch(`${planBase}/:planId`, async (request, reply) => {
    const { shopId, planId } = request.params as { shopId: string; planId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().min(2).optional(),
        description: z.string().optional(),
        price: z.number().nonnegative().optional(),
        durationDays: z.number().int().positive().optional(),
        isActive: z.boolean().optional(),
      })
      .parse(request.body);
    const plan = await db.subscriptionPlan.findFirst({ where: { id: planId, shopId } });
    if (!plan) return reply.notFound('Subscription plan not found');
    return db.subscriptionPlan.update({ where: { id: planId }, data: input });
  });

  // ── Customer subscriptions ─────────────────────────────────────────────────
  const subBase = '/api/v1/shops/:shopId/subscriptions';

  app.get(subBase, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { status?: string; customerId?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = { shopId };
    if (q.status) where.status = q.status;
    if (q.customerId) where.customerId = q.customerId;
    const [data, total] = await Promise.all([
      db.customerSubscription.findMany({
        where,
        include: {
          customer: true,
          vehicle: true,
          plan: { include: { services: { include: { service: true } } } },
        },
        orderBy: { startDate: 'desc' },
        take,
        skip,
      }),
      db.customerSubscription.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.get(`${subBase}/:subscriptionId`, async (request, reply) => {
    const { shopId, subscriptionId } = request.params as { shopId: string; subscriptionId: string };
    await shopAccess(request, shopId);
    const sub = await db.customerSubscription.findFirst({
      where: { id: subscriptionId, shopId },
      include: {
        customer: true,
        vehicle: true,
        plan: { include: { services: { include: { service: true } } } },
      },
    });
    if (!sub) return reply.notFound('Subscription not found');
    return sub;
  });

  app.post(subBase, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        customerId: z.string().uuid(),
        vehicleId: z.string().uuid().optional(),
        planId: z.string().uuid(),
        startDate: z.string().datetime(),
        notes: z.string().optional(),
      })
      .parse(request.body);
    const [customer, plan] = await Promise.all([
      db.customer.findFirst({ where: { id: input.customerId, shopId } }),
      db.subscriptionPlan.findFirst({ where: { id: input.planId, shopId, isActive: true } }),
    ]);
    if (!customer) return reply.notFound('Customer not found');
    if (!plan) return reply.notFound('Subscription plan not found');
    if (input.vehicleId) {
      const vehicle = await db.vehicle.findFirst({ where: { id: input.vehicleId, shopId } });
      if (!vehicle) return reply.notFound('Vehicle not found');
    }
    const startDate = new Date(input.startDate);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + plan.durationDays);
    return reply.code(201).send(
      await db.customerSubscription.create({
        data: {
          shopId,
          customerId: input.customerId,
          vehicleId: input.vehicleId,
          planId: input.planId,
          startDate,
          endDate,
          renewalDate: endDate,
          notes: input.notes,
          status: 'ACTIVE',
        },
        include: { customer: true, plan: true },
      }),
    );
  });

  app.patch(`${subBase}/:subscriptionId`, async (request, reply) => {
    const { shopId, subscriptionId } = request.params as { shopId: string; subscriptionId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({ status: z.enum(['ACTIVE', 'EXPIRED', 'CANCELLED', 'PAUSED']).optional(), notes: z.string().optional() })
      .parse(request.body);
    const sub = await db.customerSubscription.findFirst({ where: { id: subscriptionId, shopId } });
    if (!sub) return reply.notFound('Subscription not found');
    return db.customerSubscription.update({ where: { id: subscriptionId }, data: input });
  });

  // Auto-expire subscriptions endpoint (called by a cron or admin)
  app.post('/api/v1/shops/:shopId/subscriptions/expire-due', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const result = await db.customerSubscription.updateMany({
      where: { shopId, status: 'ACTIVE', endDate: { lt: new Date() } },
      data: { status: 'EXPIRED' },
    });
    return { expired: result.count };
  });
}
