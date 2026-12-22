import type { FastifyInstance } from 'fastify';
import argon2 from 'argon2';
import { z } from 'zod';
import { db } from '../db.js';
import { requirePlatformAdmin, auth } from '../middleware.js';

const shopSchema = z.object({
  name: z.string().trim().min(2),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/),
  ownerUsername: z.string().min(3),
  ownerPassword: z.string().min(8),
  ownerDisplayName: z.string().min(2),
  category: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional(),
});

export function registerPlatformRoutes(app: FastifyInstance) {
  app.get('/api/v1/platform/health', async (request) => {
    await requirePlatformAdmin(request);
    const [shops, activeUsers, openTickets, unreadNotifications, lastAudit] = await Promise.all([
      db.shop.count(), db.user.count({ where: { status: 'ACTIVE' } }), db.ticket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      db.notification.count({ where: { isRead: false } }), db.auditLog.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    ]);
    return { status: 'ok', checkedAt: new Date().toISOString(), shops, activeUsers, openTickets, unreadNotifications, lastAuditAt: lastAudit?.createdAt ?? null };
  });
  app.get('/api/v1/platform/search', async (request) => {
    await requirePlatformAdmin(request);
    const q = z.string().trim().min(2).parse((request.query as { q?: string }).q);
    const [shops, users, tickets] = await Promise.all([
      db.shop.findMany({ where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }] }, take: 20 }),
      db.user.findMany({ where: { OR: [{ username: { contains: q, mode: 'insensitive' } }, { displayName: { contains: q, mode: 'insensitive' } }] }, select: { id: true, username: true, displayName: true, status: true }, take: 20 }),
      db.ticket.findMany({ where: { subject: { contains: q, mode: 'insensitive' } }, select: { id: true, subject: true, status: true, priority: true, shop: { select: { id: true, name: true } } }, take: 20 }),
    ]);
    return { shops, users, tickets };
  });
  app.get('/api/v1/platform/audit-logs', async (request) => {
    await requirePlatformAdmin(request);
    const limit = Math.min(100, Math.max(1, Number((request.query as { limit?: string }).limit ?? 50)));
    return db.auditLog.findMany({ take: limit, include: { user: { select: { username: true, displayName: true } }, shop: { select: { name: true } } }, orderBy: { createdAt: 'desc' } });
  });
  app.get('/api/v1/platform/export', async (request, reply) => {
    await requirePlatformAdmin(request);
    const [shops, users, tickets] = await Promise.all([
      db.shop.findMany({ include: { _count: { select: { memberships: true, customers: true, jobs: true, invoices: true } } } }),
      db.user.findMany({ select: { id: true, username: true, displayName: true, email: true, status: true, createdAt: true } }),
      db.ticket.findMany({ select: { id: true, shopId: true, subject: true, status: true, priority: true, createdAt: true } }),
    ]);
    reply.header('Content-Disposition', 'attachment; filename="pitlane-platform-export.json"');
    return { exportedAt: new Date().toISOString(), shops, users, tickets };
  });
  app.get('/api/v1/platform/overview', async (request) => {
    await requirePlatformAdmin(request);
    const [shops, employees, customers, jobs, bookings, invoices, purchaseOrders, products, subscriptions, notifications] = await Promise.all([
      db.shop.count(), db.user.count({ where: { status: 'ACTIVE' } }), db.customer.count(), db.job.count(), db.booking.count(),
      db.invoice.aggregate({ _sum: { total: true, paidAmount: true } }), db.purchaseOrder.count(), db.product.count(),
      db.customerSubscription.count({ where: { status: 'ACTIVE' } }), db.notification.count({ where: { isRead: false } }),
    ]);
    return { shops, employees, customers, jobs, bookings, purchaseOrders, products, activeSubscriptions: subscriptions, unreadNotifications: notifications, revenue: Number(invoices._sum.total ?? 0), collected: Number(invoices._sum.paidAmount ?? 0) };
  });
  // List all shops
  app.get('/api/v1/platform/shops', async (request) => {
    await requirePlatformAdmin(request);
    return db.shop.findMany({
      include: {
        _count: { select: { memberships: true, customers: true, jobs: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  });

  // Create shop + owner
  app.post('/api/v1/platform/shops', async (request, reply) => {
    await requirePlatformAdmin(request);
    const input = shopSchema.parse(request.body);
    const passwordHash = await argon2.hash(input.ownerPassword);
    const owner = await db.user.create({
      data: { username: input.ownerUsername, passwordHash, displayName: input.ownerDisplayName },
    });
    const shop = await db.shop.create({
      data: {
        name: input.name,
        slug: input.slug,
        category: input.category,
        phone: input.phone,
        email: input.email,
        address: input.address,
        status: 'ACTIVE',
      },
    });
    const membership = await db.shopMembership.create({
      data: { shopId: shop.id, userId: owner.id, role: 'SHOP_OWNER' },
    });
    return reply.code(201).send({
      shop,
      owner: { id: owner.id, username: owner.username, displayName: owner.displayName },
      membership,
    });
  });

  // Update shop status / details
  app.patch('/api/v1/platform/shops/:shopId', async (request, reply) => {
    await requirePlatformAdmin(request);
    const { shopId } = request.params as { shopId: string };
    const input = z
      .object({
        name: z.string().trim().min(2).optional(),
        slug: z.string().trim().regex(/^[a-z0-9-]+$/).optional(),
        status: z.enum(['ACTIVE', 'SUSPENDED', 'DRAFT', 'UNDER_REVIEW', 'REJECTED']).optional(),
        reviewNote: z.string().optional(),
        category: z.string().optional(),
        phone: z.string().optional(), email: z.string().email().optional(), address: z.string().optional(),
        ownerUsername: z.string().min(3).optional(), ownerDisplayName: z.string().min(2).optional(), ownerEmail: z.string().email().optional(), ownerPassword: z.string().min(8).optional(),
      })
      .parse(request.body);
    const { ownerUsername, ownerDisplayName, ownerEmail, ownerPassword, ...shopInput } = input;
    const membership = await db.shopMembership.findFirst({ where: { shopId, role: 'SHOP_OWNER' } });
    const shop = await db.$transaction(async tx => {
      const updated = await tx.shop.update({ where: { id: shopId }, data: shopInput });
      if (membership && (ownerUsername || ownerDisplayName || ownerEmail || ownerPassword)) {
        await tx.user.update({ where: { id: membership.userId }, data: {
          ...(ownerUsername ? { username: ownerUsername } : {}), ...(ownerDisplayName ? { displayName: ownerDisplayName } : {}),
          ...(ownerEmail ? { email: ownerEmail } : {}), ...(ownerPassword ? { passwordHash: await argon2.hash(ownerPassword) } : {}),
        } });
      }
      return updated;
    });
    const actor = await auth(request);
    await db.auditLog.create({ data: { userId: actor.userId, shopId, action: 'PLATFORM_SHOP_UPDATED', resourceType: 'SHOP', resourceId: shopId, metadataJson: input } });
    return shop;
  });

  // Get single shop detail
  app.get('/api/v1/platform/shops/:shopId', async (request, reply) => {
    await requirePlatformAdmin(request);
    const { shopId } = request.params as { shopId: string };
    const shop = await db.shop.findUnique({
      where: { id: shopId },
      include: {
        memberships: {
          include: { user: { select: { id: true, username: true, displayName: true, status: true } } },
        },
        _count: { select: { customers: true, jobs: true, invoices: true } },
      },
    });
    if (!shop) return reply.notFound('Shop not found');
    return shop;
  });

  // Platform user management
  app.get('/api/v1/platform/users', async (request) => {
    await requirePlatformAdmin(request);
    return db.user.findMany({
      select: { id: true, username: true, displayName: true, email: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  });

  app.patch('/api/v1/platform/users/:userId', async (request, reply) => {
    await requirePlatformAdmin(request);
    const { userId } = request.params as { userId: string };
    const input = z
      .object({ status: z.enum(['ACTIVE', 'SUSPENDED']) })
      .parse(request.body);
    const updated = await db.user.update({ where: { id: userId }, data: input });
    if (input.status === 'SUSPENDED') await db.refreshToken.updateMany({ where: { userId }, data: { revokedAt: new Date() } });
    const actor = await auth(request);
    await db.auditLog.create({ data: { userId: actor.userId, action: 'PLATFORM_USER_UPDATED', resourceType: 'USER', resourceId: userId, metadataJson: input } });
    return updated;
  });

  // Platform finance summary
  app.get('/api/v1/platform/finance-summary', async (request) => {
    await requirePlatformAdmin(request);
    const [shopCount, activeShops, totalRevenue, totalCollected] = await Promise.all([
      db.shop.count(),
      db.shop.count({ where: { status: 'ACTIVE' } }),
      db.invoice.aggregate({ _sum: { total: true } }),
      db.invoice.aggregate({ _sum: { paidAmount: true } }),
    ]);
    return {
      shopCount,
      activeShops,
      totalRevenue: Number(totalRevenue._sum.total ?? 0),
      totalCollected: Number(totalCollected._sum.paidAmount ?? 0),
    };
  });

  // Platform tickets (support tickets across all shops)
  app.get('/api/v1/platform/tickets', async (request) => {
    await requirePlatformAdmin(request);
    return db.ticket.findMany({
      include: {
        shop: { select: { id: true, name: true } },
        createdBy: { select: { displayName: true } },
        assignedTo: { select: { displayName: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  });

  app.patch('/api/v1/platform/tickets/:ticketId', async (request) => {
    await requirePlatformAdmin(request);
    const { ticketId } = request.params as { ticketId: string };
    const user = await auth(request);
    const input = z
      .object({
        status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
        assignedToId: z.string().uuid().optional(),
        priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
      })
      .parse(request.body);
    const data: Record<string, unknown> = { ...input };
    if (input.status === 'RESOLVED') data.resolvedAt = new Date();
    if (input.status === 'CLOSED') data.closedAt = new Date();
    return db.ticket.update({ where: { id: ticketId }, data });
  });
}
