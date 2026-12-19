import type { FastifyInstance } from 'fastify';
import argon2 from 'argon2';
import { z } from 'zod';
import { db } from '../db.js';
import { auth, hashToken, makeRefreshToken } from '../middleware.js';

export function registerAuthRoutes(app: FastifyInstance) {
  app.post('/api/v1/auth/login', async (request, reply) => {
    const input = z
      .object({ username: z.string().min(1), password: z.string().min(1) })
      .parse(request.body);
    const user = await db.user.findUnique({ where: { username: input.username } });
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !(await argon2.verify(user.passwordHash, input.password))
    ) {
      return reply.unauthorized('Invalid credentials');
    }
    const membership = await db.shopMembership.findFirst({
      where: { userId: user.id, status: 'ACTIVE' },
      include: { shop: true },
    });
    const role = membership?.role ?? 'PLATFORM_ADMIN';
    const token = await reply.jwtSign({
      userId: user.id,
      role,
      shopId: membership?.shopId,
    });
    const refreshToken = makeRefreshToken();
    await db.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
    return {
      accessToken: token,
      refreshToken,
      user: { id: user.id, username: user.username, displayName: user.displayName },
      membership: membership
        ? { id: membership.id, role: membership.role, shop: membership.shop }
        : null,
    };
  });

  app.post('/api/v1/auth/refresh', async (request, reply) => {
    const input = z
      .object({ refreshToken: z.string().min(20) })
      .parse(request.body);
    const record = await db.refreshToken.findUnique({
      where: { tokenHash: hashToken(input.refreshToken) },
      include: {
        user: {
          include: { memberships: { where: { status: 'ACTIVE' }, include: { shop: true } } },
        },
      },
    });
    if (
      !record ||
      record.revokedAt ||
      record.expiresAt <= new Date() ||
      record.user.status !== 'ACTIVE'
    ) {
      return reply.unauthorized('Invalid refresh token');
    }
    const membership = record.user.memberships[0];
    const accessToken = await reply.jwtSign({
      userId: record.user.id,
      role: membership?.role ?? 'PLATFORM_ADMIN',
      shopId: membership?.shopId,
    });
    return { accessToken };
  });

  app.post('/api/v1/auth/logout', async (request, reply) => {
    const input = z
      .object({ refreshToken: z.string().min(20) })
      .parse(request.body);
    const token = await db.refreshToken.findUnique({
      where: { tokenHash: hashToken(input.refreshToken) },
    });
    if (token && !token.revokedAt) {
      await db.refreshToken.update({
        where: { id: token.id },
        data: { revokedAt: new Date() },
      });
    }
    return reply.code(204).send();
  });

  app.post('/api/v1/auth/change-password', async (request, reply) => {
    const user = await auth(request);
    const input = z
      .object({ currentPassword: z.string().min(1), newPassword: z.string().min(8) })
      .parse(request.body);
    const record = await db.user.findUniqueOrThrow({ where: { id: user.userId } });
    if (!(await argon2.verify(record.passwordHash, input.currentPassword))) {
      return reply.unauthorized('Current password is incorrect');
    }
    await db.user.update({
      where: { id: user.userId },
      data: { passwordHash: await argon2.hash(input.newPassword) },
    });
    // Revoke all refresh tokens on password change
    await db.refreshToken.updateMany({
      where: { userId: user.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { changed: true };
  });

  app.get('/api/v1/auth/me', async (request) => {
    const authUser = await auth(request);
    const user = await db.user.findUniqueOrThrow({
      where: { id: authUser.userId },
      include: {
        memberships: {
          include: { shop: true },
          where: { status: 'ACTIVE' },
        },
      },
    });
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      memberships: user.memberships,
    };
  });
}
