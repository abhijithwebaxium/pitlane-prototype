import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { auth } from '../middleware.js';

export function registerNotificationRoutes(app: FastifyInstance) {
  // Get current user's notifications
  app.get('/api/v1/notifications', async (request) => {
    const user = await auth(request);
    const q = request.query as { unreadOnly?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where = {
      userId: user.userId,
      ...(q.unreadOnly === 'true' ? { isRead: false } : {}),
    };
    const [data, total, unreadCount] = await Promise.all([
      db.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip }),
      db.notification.count({ where }),
      db.notification.count({ where: { userId: user.userId, isRead: false } }),
    ]);
    return { data, total, unreadCount, page, pageSize: take };
  });

  // Unread count only
  app.get('/api/v1/notifications/unread-count', async (request) => {
    const user = await auth(request);
    const count = await db.notification.count({ where: { userId: user.userId, isRead: false } });
    return { count };
  });

  // Mark one as read
  app.patch('/api/v1/notifications/:notificationId/read', async (request, reply) => {
    const user = await auth(request);
    const { notificationId } = request.params as { notificationId: string };
    const notification = await db.notification.findFirst({
      where: { id: notificationId, userId: user.userId },
    });
    if (!notification) return reply.notFound('Notification not found');
    return db.notification.update({
      where: { id: notificationId },
      data: { isRead: true, readAt: new Date() },
    });
  });

  // Mark all read
  app.post('/api/v1/notifications/mark-all-read', async (request) => {
    const user = await auth(request);
    const result = await db.notification.updateMany({
      where: { userId: user.userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updated: result.count };
  });

  // Delete one
  app.delete('/api/v1/notifications/:notificationId', async (request, reply) => {
    const user = await auth(request);
    const { notificationId } = request.params as { notificationId: string };
    const notification = await db.notification.findFirst({
      where: { id: notificationId, userId: user.userId },
    });
    if (!notification) return reply.notFound('Notification not found');
    await db.notification.delete({ where: { id: notificationId } });
    return reply.code(204).send();
  });

  // Clear all
  app.delete('/api/v1/notifications', async (request) => {
    const user = await auth(request);
    const result = await db.notification.deleteMany({ where: { userId: user.userId } });
    return { deleted: result.count };
  });

  // Shop-scoped notification creation (internal / system use)
  app.post('/api/v1/shops/:shopId/notifications', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    const user = await auth(request);
    if (user.role !== 'PLATFORM_ADMIN') {
      const membership = await db.shopMembership.findFirst({
        where: { shopId, userId: user.userId, status: 'ACTIVE', role: { in: ['SHOP_OWNER', 'MANAGER'] } },
      });
      if (!membership) throw new Error('FORBIDDEN');
    }
    const input = z
      .object({
        userId: z.string().uuid(),
        kind: z.string().min(1),
        title: z.string().min(1),
        body: z.string().min(1),
        linkType: z.string().optional(),
        linkId: z.string().optional(),
      })
      .parse(request.body);
    return reply.code(201).send(
      await db.notification.create({ data: { ...input, shopId } }),
    );
  });
}
