import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, managerRoles } from '../middleware.js';

export function registerInventoryRoutes(app: FastifyInstance) {
  const base = '/api/v1/shops/:shopId/products';

  // ── Products ───────────────────────────────────────────────────────────────
  app.get(base, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const q = request.query as { query?: string; category?: string; lowStock?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = { shopId, isActive: true };
    if (q.category) where.category = q.category;
    if (q.query) {
      where.OR = [
        { name: { contains: q.query, mode: 'insensitive' } },
        { sku: { contains: q.query, mode: 'insensitive' } },
      ];
    }
    // Low stock filter
    if (q.lowStock === 'true') {
      // We'll filter in memory since Prisma can't compare columns directly
    }
    const [data, total] = await Promise.all([
      db.product.findMany({
        where,
        orderBy: { name: 'asc' },
        take,
        skip,
      }),
      db.product.count({ where }),
    ]);
    const result = q.lowStock === 'true'
      ? data.filter(p => Number(p.currentStock) <= Number(p.minStock))
      : data;
    return { data: result, total, page, pageSize: take };
  });

  app.get(`${base}/:productId`, async (request, reply) => {
    const { shopId, productId } = request.params as { shopId: string; productId: string };
    await shopAccess(request, shopId);
    const product = await db.product.findFirst({
      where: { id: productId, shopId },
      include: {
        batches: { orderBy: { createdAt: 'desc' } },
        movements: { orderBy: { createdAt: 'desc' }, take: 20, include: { performedBy: { select: { displayName: true } } } },
      },
    });
    if (!product) return reply.notFound('Product not found');
    return product;
  });

  app.post(base, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().min(1),
        sku: z.string().optional(),
        category: z.string().optional(),
        unit: z.string().default('pcs'),
        currentStock: z.number().nonnegative().default(0),
        minStock: z.number().nonnegative().default(0),
        maxStock: z.number().positive().optional(),
      })
      .parse(request.body);
    if (input.sku) {
      const existing = await db.product.findFirst({ where: { shopId, sku: input.sku } });
      if (existing) return reply.conflict('A product with this SKU already exists');
    }
    return reply.code(201).send(await db.product.create({ data: { ...input, shopId } }));
  });

  app.patch(`${base}/:productId`, async (request, reply) => {
    const { shopId, productId } = request.params as { shopId: string; productId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().min(1).optional(),
        category: z.string().optional(),
        unit: z.string().optional(),
        minStock: z.number().nonnegative().optional(),
        maxStock: z.number().positive().optional(),
        isActive: z.boolean().optional(),
      })
      .parse(request.body);
    const product = await db.product.findFirst({ where: { id: productId, shopId } });
    if (!product) return reply.notFound('Product not found');
    return db.product.update({ where: { id: productId }, data: input });
  });

  // ── Stock movements ────────────────────────────────────────────────────────
  app.post(`${base}/:productId/movements`, async (request, reply) => {
    const { shopId, productId } = request.params as { shopId: string; productId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        movementType: z.enum(['IN', 'OUT', 'ADJUSTMENT', 'DAMAGE', 'RETURN']),
        quantity: z.number().positive(),
        note: z.string().optional(),
        referenceType: z.string().optional(),
        referenceId: z.string().optional(),
        batchNumber: z.string().optional(),
        expiresAt: z.string().datetime().optional(),
      })
      .parse(request.body);
    const product = await db.product.findFirst({ where: { id: productId, shopId } });
    if (!product) return reply.notFound('Product not found');

    const delta = (['IN', 'RETURN'].includes(input.movementType) ? 1 : -1) * input.quantity;
    const newStock = Number(product.currentStock) + delta;
    if (newStock < 0) return reply.badRequest('Insufficient stock');

    const movement = await db.stockMovement.create({
      data: {
        shopId,
        productId,
        movementType: input.movementType,
        quantity: input.movementType === 'ADJUSTMENT' ? input.quantity : Math.abs(input.quantity) * (delta >= 0 ? 1 : -1),
        note: input.note,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        performedById: access.userId,
      },
    });

    await db.product.update({ where: { id: productId }, data: { currentStock: newStock } });

    if (input.movementType === 'IN' && input.batchNumber) {
      await db.productBatch.create({
        data: {
          productId,
          batchNumber: input.batchNumber,
          quantity: input.quantity,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined,
        },
      });
    }

    return reply.code(201).send({ movement, newStock });
  });

  app.get(`${base}/:productId/movements`, async (request, reply) => {
    const { shopId, productId } = request.params as { shopId: string; productId: string };
    await shopAccess(request, shopId);
    const product = await db.product.findFirst({ where: { id: productId, shopId } });
    if (!product) return reply.notFound('Product not found');
    return db.stockMovement.findMany({
      where: { shopId, productId },
      include: { performedBy: { select: { displayName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  });

  // ── Batches ────────────────────────────────────────────────────────────────
  app.get(`${base}/:productId/batches`, async (request, reply) => {
    const { shopId, productId } = request.params as { shopId: string; productId: string };
    await shopAccess(request, shopId);
    const product = await db.product.findFirst({ where: { id: productId, shopId } });
    if (!product) return reply.notFound('Product not found');
    return db.productBatch.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
    });
  });

  // ── Low-stock alerts ───────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/inventory/alerts', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const products = await db.product.findMany({ where: { shopId, isActive: true } });
    const lowStock = products.filter(p => Number(p.currentStock) <= Number(p.minStock));
    return { count: lowStock.length, products: lowStock };
  });
}
