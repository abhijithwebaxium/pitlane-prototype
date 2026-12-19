import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, managerRoles } from '../middleware.js';

export function registerProcurementRoutes(app: FastifyInstance) {
  // ── Vendors ────────────────────────────────────────────────────────────────
  const vendorBase = '/api/v1/shops/:shopId/vendors';

  app.get(vendorBase, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    return db.vendor.findMany({ where: { shopId, isActive: true }, orderBy: { name: 'asc' } });
  });

  app.post(vendorBase, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().min(2),
        contactName: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        address: z.string().optional(),
      })
      .parse(request.body);
    return reply.code(201).send(await db.vendor.create({ data: { ...input, shopId } }));
  });

  app.patch(`${vendorBase}/:vendorId`, async (request, reply) => {
    const { shopId, vendorId } = request.params as { shopId: string; vendorId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        name: z.string().min(2).optional(),
        contactName: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        address: z.string().optional(),
        isActive: z.boolean().optional(),
      })
      .parse(request.body);
    const vendor = await db.vendor.findFirst({ where: { id: vendorId, shopId } });
    if (!vendor) return reply.notFound('Vendor not found');
    return db.vendor.update({ where: { id: vendorId }, data: input });
  });

  // ── Purchase orders ────────────────────────────────────────────────────────
  const poBase = '/api/v1/shops/:shopId/purchase-orders';

  app.get(poBase, async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const q = request.query as { status?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where = { shopId, ...(q.status ? { status: q.status as never } : {}) };
    const [data, total] = await Promise.all([
      db.purchaseOrder.findMany({
        where,
        include: {
          vendor: true,
          createdBy: { select: { displayName: true } },
          items: { include: { product: true } },
        },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      db.purchaseOrder.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.get(`${poBase}/:poId`, async (request, reply) => {
    const { shopId, poId } = request.params as { shopId: string; poId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const po = await db.purchaseOrder.findFirst({
      where: { id: poId, shopId },
      include: {
        vendor: true,
        createdBy: { select: { displayName: true } },
        items: { include: { product: true, batches: true } },
      },
    });
    if (!po) return reply.notFound('Purchase order not found');
    return po;
  });

  app.post(poBase, async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        vendorId: z.string().uuid(),
        expectedDeliveryDate: z.string().datetime().optional(),
        notes: z.string().optional(),
        items: z
          .array(
            z.object({
              productId: z.string().uuid(),
              quantity: z.number().positive(),
              unitPrice: z.number().nonnegative(),
            }),
          )
          .min(1),
      })
      .parse(request.body);
    const vendor = await db.vendor.findFirst({ where: { id: input.vendorId, shopId } });
    if (!vendor) return reply.notFound('Vendor not found');

    const products = await db.product.findMany({ where: { id: { in: input.items.map(i => i.productId) }, shopId } });
    if (products.length !== input.items.length) return reply.badRequest('Some products not found in this shop');

    const totalAmount = input.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const count = await db.purchaseOrder.count({ where: { shopId } });
    const poNumber = `PO-${String(count + 1).padStart(5, '0')}`;

    const po = await db.purchaseOrder.create({
      data: {
        shopId,
        vendorId: input.vendorId,
        poNumber,
        expectedDeliveryDate: input.expectedDeliveryDate ? new Date(input.expectedDeliveryDate) : undefined,
        notes: input.notes,
        totalAmount,
        createdById: access.userId,
        status: 'DRAFT',
      },
    });

    for (const item of input.items) {
      await db.purchaseOrderItem.create({
        data: {
          purchaseOrderId: po.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal: item.quantity * item.unitPrice,
        },
      });
    }

    return reply.code(201).send(
      await db.purchaseOrder.findUniqueOrThrow({
        where: { id: po.id },
        include: { vendor: true, items: { include: { product: true } } },
      }),
    );
  });

  app.patch(`${poBase}/:poId`, async (request, reply) => {
    const { shopId, poId } = request.params as { shopId: string; poId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({ status: z.enum(['DRAFT', 'ORDERED', 'CANCELLED']).optional(), notes: z.string().optional() })
      .parse(request.body);
    const po = await db.purchaseOrder.findFirst({ where: { id: poId, shopId } });
    if (!po) return reply.notFound('Purchase order not found');
    if (po.status === 'RECEIVED') return reply.badRequest('Cannot modify a received PO');
    return db.purchaseOrder.update({ where: { id: poId }, data: input });
  });

  // ── Receive purchase order (partial or full) ───────────────────────────────
  app.post(`${poBase}/:poId/receive`, async (request, reply) => {
    const { shopId, poId } = request.params as { shopId: string; poId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({
        items: z.array(
          z.object({
            poItemId: z.string().uuid(),
            receivedQuantity: z.number().positive(),
            batchNumber: z.string().optional(),
            expiresAt: z.string().datetime().optional(),
          }),
        ).min(1),
      })
      .parse(request.body);

    const po = await db.purchaseOrder.findFirst({
      where: { id: poId, shopId },
      include: { items: { include: { product: true } } },
    });
    if (!po) return reply.notFound('Purchase order not found');
    if (po.status === 'RECEIVED' || po.status === 'CANCELLED') {
      return reply.badRequest('Purchase order is already received or cancelled');
    }

    for (const receivedItem of input.items) {
      const poItem = po.items.find(i => i.id === receivedItem.poItemId);
      if (!poItem) return reply.notFound(`PO item ${receivedItem.poItemId} not found`);
      const alreadyReceived = Number(poItem.receivedQuantity);
      const remaining = Number(poItem.quantity) - alreadyReceived;
      if (receivedItem.receivedQuantity > remaining) {
        return reply.badRequest(`Received quantity exceeds remaining quantity for ${poItem.product.name}`);
      }

      await db.purchaseOrderItem.update({
        where: { id: poItem.id },
        data: { receivedQuantity: { increment: receivedItem.receivedQuantity } },
      });

      await db.stockMovement.create({
        data: {
          shopId,
          productId: poItem.productId,
          movementType: 'IN',
          quantity: receivedItem.receivedQuantity,
          referenceType: 'PO',
          referenceId: po.id,
          performedById: access.userId,
          note: `Received from PO ${po.poNumber}`,
        },
      });

      await db.product.update({
        where: { id: poItem.productId },
        data: { currentStock: { increment: receivedItem.receivedQuantity } },
      });

      if (receivedItem.batchNumber) {
        await db.productBatch.create({
          data: {
            productId: poItem.productId,
            batchNumber: receivedItem.batchNumber,
            quantity: receivedItem.receivedQuantity,
            purchaseOrderItemId: poItem.id,
            expiresAt: receivedItem.expiresAt ? new Date(receivedItem.expiresAt) : undefined,
          },
        });
      }
    }

    // Check if all items are fully received
    const refreshed = await db.purchaseOrder.findUniqueOrThrow({
      where: { id: poId },
      include: { items: true },
    });
    const allReceived = refreshed.items.every(i => Number(i.receivedQuantity) >= Number(i.quantity));
    const someReceived = refreshed.items.some(i => Number(i.receivedQuantity) > 0);
    const newStatus = allReceived ? 'RECEIVED' : someReceived ? 'PARTIALLY_RECEIVED' : po.status;
    return db.purchaseOrder.update({
      where: { id: poId },
      data: { status: newStatus, receivedAt: allReceived ? new Date() : undefined },
    });
  });
}
