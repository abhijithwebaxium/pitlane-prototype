import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, auth } from '../middleware.js';

export function registerTicketRoutes(app: FastifyInstance) {
  const base = '/api/v1/shops/:shopId/tickets';

  app.get(base, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { status?: string; priority?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = { shopId };
    if (q.status) where.status = q.status;
    if (q.priority) where.priority = q.priority;
    const [data, total] = await Promise.all([
      db.ticket.findMany({
        where,
        include: {
          createdBy: { select: { displayName: true } },
          assignedTo: { select: { displayName: true } },
          _count: { select: { messages: true } },
        },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      db.ticket.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.get(`${base}/:ticketId`, async (request, reply) => {
    const { shopId, ticketId } = request.params as { shopId: string; ticketId: string };
    await shopAccess(request, shopId);
    const ticket = await db.ticket.findFirst({
      where: { id: ticketId, shopId },
      include: {
        createdBy: { select: { id: true, displayName: true } },
        assignedTo: { select: { id: true, displayName: true } },
        messages: {
          include: { author: { select: { id: true, displayName: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!ticket) return reply.notFound('Ticket not found');
    return ticket;
  });

  app.post(base, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId);
    const input = z
      .object({
        subject: z.string().min(5),
        category: z.enum(['TECHNICAL', 'BILLING', 'GENERAL', 'FEATURE_REQUEST', 'OTHER']).default('GENERAL'),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
        body: z.string().min(10),
      })
      .parse(request.body);
    const ticket = await db.ticket.create({
      data: {
        shopId,
        subject: input.subject,
        category: input.category,
        priority: input.priority,
        createdById: access.userId,
        status: 'OPEN',
      },
    });
    // Initial message
    await db.ticketMessage.create({
      data: { ticketId: ticket.id, authorId: access.userId, body: input.body },
    });
    return reply.code(201).send(
      await db.ticket.findUniqueOrThrow({
        where: { id: ticket.id },
        include: { createdBy: { select: { displayName: true } }, messages: true },
      }),
    );
  });

  app.patch(`${base}/:ticketId`, async (request, reply) => {
    const { shopId, ticketId } = request.params as { shopId: string; ticketId: string };
    const access = await shopAccess(request, shopId);
    const input = z
      .object({
        status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
        assignedToId: z.string().uuid().nullable().optional(),
      })
      .parse(request.body);
    const ticket = await db.ticket.findFirst({ where: { id: ticketId, shopId } });
    if (!ticket) return reply.notFound('Ticket not found');
    const data: Record<string, unknown> = { ...input };
    if (input.status === 'RESOLVED') data.resolvedAt = new Date();
    if (input.status === 'CLOSED') data.closedAt = new Date();
    return db.ticket.update({ where: { id: ticketId }, data });
  });

  // ── Messages ───────────────────────────────────────────────────────────────
  app.post(`${base}/:ticketId/messages`, async (request, reply) => {
    const { shopId, ticketId } = request.params as { shopId: string; ticketId: string };
    const access = await shopAccess(request, shopId);
    const input = z.object({ body: z.string().min(1).max(5000) }).parse(request.body);
    const ticket = await db.ticket.findFirst({ where: { id: ticketId, shopId } });
    if (!ticket) return reply.notFound('Ticket not found');
    if (ticket.status === 'CLOSED') return reply.badRequest('Cannot post to a closed ticket');
    // Re-open if resolved
    if (ticket.status === 'RESOLVED') {
      await db.ticket.update({ where: { id: ticketId }, data: { status: 'OPEN', resolvedAt: null } });
    }
    return reply.code(201).send(
      await db.ticketMessage.create({
        data: { ticketId, authorId: access.userId, body: input.body },
        include: { author: { select: { displayName: true } } },
      }),
    );
  });

  // ── Ticket metrics ─────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/tickets/metrics', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const [open, inProgress, resolved, closed, urgent] = await Promise.all([
      db.ticket.count({ where: { shopId, status: 'OPEN' } }),
      db.ticket.count({ where: { shopId, status: 'IN_PROGRESS' } }),
      db.ticket.count({ where: { shopId, status: 'RESOLVED' } }),
      db.ticket.count({ where: { shopId, status: 'CLOSED' } }),
      db.ticket.count({ where: { shopId, priority: 'URGENT', status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    ]);
    return { open, inProgress, resolved, closed, urgent };
  });
}
