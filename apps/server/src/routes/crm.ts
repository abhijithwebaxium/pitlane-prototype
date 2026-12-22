import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, managerRoles } from '../middleware.js';

export function registerCrmRoutes(app: FastifyInstance) {
  const base = '/api/v1/shops/:shopId/leads';

  // ── Leads ──────────────────────────────────────────────────────────────────
  app.get(base, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { status?: string; assignedTo?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = { shopId };
    if (q.status) where.status = q.status;
    if (q.assignedTo) where.assignedMembershipId = q.assignedTo;
    const [data, total] = await Promise.all([
      db.lead.findMany({
        where,
        include: {
          createdBy: { select: { displayName: true } },
          assignedMembership: { include: { user: { select: { displayName: true } } } },
          _count: { select: { followups: true, quotes: true } },
        },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      db.lead.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.get(`${base}/:leadId`, async (request, reply) => {
    const { shopId, leadId } = request.params as { shopId: string; leadId: string };
    await shopAccess(request, shopId);
    const lead = await db.lead.findFirst({
      where: { id: leadId, shopId },
      include: {
        createdBy: { select: { displayName: true } },
        assignedMembership: { include: { user: { select: { displayName: true } } } },
        followups: { orderBy: { followUpAt: 'asc' } },
        quotes: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!lead) return reply.notFound('Lead not found');
    return lead;
  });

  app.post(base, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        name: z.string().min(2),
        phone: z.string().min(5),
        email: z.string().email().optional(),
        source: z.enum(['WALK_IN', 'REFERRAL', 'SOCIAL_MEDIA', 'GOOGLE', 'PHONE', 'OTHER']).default('OTHER'),
        notes: z.string().max(2000).optional(),
        assignedMembershipId: z.string().uuid().optional(),
      })
      .parse(request.body);
    if (input.assignedMembershipId) {
      const membership = await db.shopMembership.findFirst({
        where: { id: input.assignedMembershipId, shopId, status: 'ACTIVE' },
      });
      if (!membership) return reply.notFound('Staff member not found');
    }
    return reply.code(201).send(
      await db.lead.create({
        data: {
          ...input,
          shopId,
          createdById: access.userId,
          status: 'NEW',
        },
      }),
    );
  });

  app.patch(`${base}/:leadId`, async (request, reply) => {
    const { shopId, leadId } = request.params as { shopId: string; leadId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        status: z.enum(['NEW', 'CONTACTED', 'INTERESTED', 'QUOTED', 'CONVERTED', 'LOST']).optional(),
        assignedMembershipId: z.string().uuid().nullable().optional(),
        notes: z.string().optional(),
        lostReason: z.string().optional(),
        convertedCustomerId: z.string().uuid().optional(),
        convertedJobId: z.string().uuid().optional(),
      })
      .parse(request.body);
    const lead = await db.lead.findFirst({ where: { id: leadId, shopId } });
    if (!lead) return reply.notFound('Lead not found');
    return db.lead.update({ where: { id: leadId }, data: input });
  });

  // ── Follow-ups ─────────────────────────────────────────────────────────────
  app.get(`${base}/:leadId/followups`, async (request, reply) => {
    const { shopId, leadId } = request.params as { shopId: string; leadId: string };
    await shopAccess(request, shopId);
    const lead = await db.lead.findFirst({ where: { id: leadId, shopId } });
    if (!lead) return reply.notFound('Lead not found');
    return db.leadFollowup.findMany({
      where: { leadId },
      include: {
        createdBy: { select: { displayName: true } },
        doneBy: { select: { displayName: true } },
      },
      orderBy: { followUpAt: 'asc' },
    });
  });

  app.post(`${base}/:leadId/followups`, async (request, reply) => {
    const { shopId, leadId } = request.params as { shopId: string; leadId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        note: z.string().min(1),
        followUpAt: z.string().datetime(),
      })
      .parse(request.body);
    const lead = await db.lead.findFirst({ where: { id: leadId, shopId } });
    if (!lead) return reply.notFound('Lead not found');
    const followup = await db.leadFollowup.create({
        data: {
          leadId,
          note: input.note,
          followUpAt: new Date(input.followUpAt),
          createdById: access.userId,
        },
      });
    const recipients = await db.shopMembership.findMany({ where: { shopId, status: 'ACTIVE' }, select: { userId: true } });
    await db.notification.createMany({ data: recipients.map(r => ({ shopId, userId: r.userId, kind: 'FOLLOWUP_DUE', title: 'Follow-up scheduled', body: `${lead.name}: ${input.note}`, linkType: 'LEAD', linkId: leadId })) });
    return reply.code(201).send(followup);
  });

  app.patch(`${base}/:leadId/followups/:followupId/done`, async (request, reply) => {
    const { shopId, leadId, followupId } = request.params as { shopId: string; leadId: string; followupId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const followup = await db.leadFollowup.findFirst({ where: { id: followupId, leadId } });
    if (!followup) return reply.notFound('Follow-up not found');
    return db.leadFollowup.update({
      where: { id: followupId },
      data: { doneAt: new Date(), doneById: access.userId },
    });
  });

  // ── Quotes ─────────────────────────────────────────────────────────────────
  app.get(`${base}/:leadId/quotes`, async (request, reply) => {
    const { shopId, leadId } = request.params as { shopId: string; leadId: string };
    await shopAccess(request, shopId);
    const lead = await db.lead.findFirst({ where: { id: leadId, shopId } });
    if (!lead) return reply.notFound('Lead not found');
    return db.leadQuote.findMany({
      where: { leadId },
      include: { createdBy: { select: { displayName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  });

  app.post(`${base}/:leadId/quotes`, async (request, reply) => {
    const { shopId, leadId } = request.params as { shopId: string; leadId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        amount: z.number().positive(),
        validUntil: z.string().datetime().optional(),
        note: z.string().max(2000).optional(),
      })
      .parse(request.body);
    const lead = await db.lead.findFirst({ where: { id: leadId, shopId } });
    if (!lead) return reply.notFound('Lead not found');
    const quote = await db.leadQuote.create({
      data: {
        leadId,
        amount: input.amount,
        validUntil: input.validUntil ? new Date(input.validUntil) : undefined,
        note: input.note,
        createdById: access.userId,
        status: 'DRAFT',
      },
    });
    // Advance lead status to QUOTED
    await db.lead.update({ where: { id: leadId }, data: { status: 'QUOTED' } });
    return reply.code(201).send(quote);
  });

  app.patch(`${base}/:leadId/quotes/:quoteId`, async (request, reply) => {
    const { shopId, leadId, quoteId } = request.params as { shopId: string; leadId: string; quoteId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        status: z.enum(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED']).optional(),
        amount: z.number().positive().optional(),
        note: z.string().optional(),
      })
      .parse(request.body);
    const quote = await db.leadQuote.findFirst({ where: { id: quoteId, leadId } });
    if (!quote) return reply.notFound('Quote not found');
    const data: Record<string, unknown> = { ...input };
    if (input.status === 'ACCEPTED') data.acceptedAt = new Date();
    if (input.status === 'REJECTED') data.rejectedAt = new Date();
    const updated = await db.leadQuote.update({ where: { id: quoteId }, data });
    if (input.status === 'SENT') {
      const recipients = await db.shopMembership.findMany({ where: { shopId, status: 'ACTIVE' }, select: { userId: true } });
      await db.notification.createMany({ data: recipients.map(r => ({ shopId, userId: r.userId, kind: 'QUOTE_SENT', title: 'Quote sent', body: `Quote for ${Number(updated.amount).toLocaleString('en-IN')} is awaiting a response.`, linkType: 'LEAD', linkId: leadId })) });
    }
    if (input.status === 'ACCEPTED') {
      await db.lead.update({ where: { id: leadId }, data: { status: 'INTERESTED' } });
    }
    return updated;
  });

  // ── Lead conversion ────────────────────────────────────────────────────────
  app.post(`${base}/:leadId/convert`, async (request, reply) => {
    const { shopId, leadId } = request.params as { shopId: string; leadId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        customerName: z.string().min(2).optional(),
        customerPhone: z.string().min(5).optional(),
        existingCustomerId: z.string().uuid().optional(),
      })
      .parse(request.body);
    const lead = await db.lead.findFirst({ where: { id: leadId, shopId } });
    if (!lead) return reply.notFound('Lead not found');
    if (lead.status === 'CONVERTED') return reply.badRequest('Lead already converted');

    let customerId: string;
    if (input.existingCustomerId) {
      const c = await db.customer.findFirst({ where: { id: input.existingCustomerId, shopId } });
      if (!c) return reply.notFound('Customer not found');
      customerId = c.id;
    } else {
      const name = input.customerName ?? lead.name;
      const phone = input.customerPhone ?? lead.phone;
      const normalizedPhone = phone.replace(/\D/g, '');
      const existing = await db.customer.findFirst({ where: { shopId, normalizedPhone, isArchived: false } });
      if (existing) {
        customerId = existing.id;
      } else {
        const newCustomer = await db.customer.create({
          data: { shopId, name, phone, normalizedPhone, email: lead.email ?? undefined },
        });
        customerId = newCustomer.id;
      }
    }

    await db.lead.update({
      where: { id: leadId },
      data: { status: 'CONVERTED', convertedCustomerId: customerId },
    });

    return reply.code(200).send({ converted: true, customerId });
  });
}
