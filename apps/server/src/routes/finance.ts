import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { shopAccess, financeRoles, managerRoles } from '../middleware.js';

async function nextInvoiceNumber(shopId: string): Promise<string> {
  const count = await db.invoice.count({ where: { shopId } });
  return `INV-${String(count + 1).padStart(5, '0')}`;
}

export function registerFinanceRoutes(app: FastifyInstance) {
  // ── Invoices ───────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/invoices', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...financeRoles]);
    const q = request.query as { status?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where = { shopId, ...(q.status ? { status: q.status as never } : {}) };
    const [data, total] = await Promise.all([
      db.invoice.findMany({
        where,
        include: {
          job: { include: { customer: true, vehicle: true } },
          payments: { orderBy: { paidAt: 'desc' } },
        },
        orderBy: { issuedAt: 'desc' },
        take,
        skip,
      }),
      db.invoice.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/invoice', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    await shopAccess(request, shopId, [...financeRoles]);
    const input = z
      .object({
        gstRate: z.number().min(0).max(100).optional(),
        discountAmount: z.number().nonnegative().optional(),
        notes: z.string().max(2000).optional(),
      })
      .parse(request.body ?? {});
    const job = await db.job.findFirst({ where: { id: jobId, shopId }, include: { services: true } });
    if (!job) return reply.notFound('Job not found');
    const existing = await db.invoice.findUnique({ where: { jobId } });
    if (existing) return reply.code(200).send(existing);
    const subtotal = job.services.reduce((sum, item) => sum + Number(item.lineTotal), 0);
    const discount = input.discountAmount ?? 0;
    const gstRate = input.gstRate ?? 0;
    const taxable = subtotal - discount;
    const gstAmount = Math.round((taxable * gstRate) / 100 * 100) / 100;
    const total = taxable + gstAmount;
    const invoiceNumber = await nextInvoiceNumber(shopId);
    const invoice = await db.invoice.create({
        data: {
          shopId,
          jobId,
          invoiceNumber,
          subtotal,
          discountAmount: discount,
          gstRate,
          gstAmount,
          total,
          notes: input.notes,
        },
      });
    const recipients = await db.shopMembership.findMany({ where: { shopId, status: 'ACTIVE' }, select: { userId: true } });
    await db.notification.createMany({ data: recipients.map(r => ({ shopId, userId: r.userId, kind: 'INVOICE_CREATED', title: 'Invoice created', body: `Invoice ${invoice.invoiceNumber ?? invoice.id.slice(-8)} is ready.`, linkType: 'JOB', linkId: jobId })) });
    return reply.code(201).send(invoice);
  });

  app.get('/api/v1/shops/:shopId/jobs/:jobId/invoice', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    await shopAccess(request, shopId);
    const invoice = await db.invoice.findFirst({
      where: { shopId, jobId },
      include: {
        job: { include: { customer: true, vehicle: true, services: true } },
        payments: { orderBy: { paidAt: 'desc' } },
      },
    });
    if (!invoice) return reply.notFound('Invoice not found');
    return invoice;
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/invoice/payments', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId, [...financeRoles]);
    const input = z
      .object({
        amount: z.number().positive(),
        method: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER']),
        reference: z.string().max(120).optional(),
      })
      .parse(request.body);
    const invoice = await db.invoice.findFirst({ where: { shopId, jobId } });
    if (!invoice) return reply.notFound('Invoice not found');
    const outstanding = Number(invoice.total) - Number(invoice.paidAmount);
    if (input.amount > outstanding + 0.001) {
      return reply.badRequest('Payment exceeds outstanding balance');
    }
    const paidAmount = Number(invoice.paidAmount) + input.amount;
    const status = paidAmount >= Number(invoice.total) - 0.001 ? 'PAID' : 'PARTIALLY_PAID';
    const payment = await db.payment.create({
      data: { invoiceId: invoice.id, recordedBy: access.userId, amount: input.amount, method: input.method, reference: input.reference },
    });
    await db.invoice.update({ where: { id: invoice.id }, data: { paidAmount, status } });
    const recipients = await db.shopMembership.findMany({ where: { shopId, status: 'ACTIVE' }, select: { userId: true } });
    await db.notification.createMany({ data: recipients.map(r => ({ shopId, userId: r.userId, kind: status === 'PAID' ? 'RECEIPT_READY' : 'PAYMENT_RECEIVED', title: status === 'PAID' ? 'Payment complete' : 'Payment received', body: status === 'PAID' ? 'Invoice is fully paid and the receipt is ready.' : `Payment of ₹${input.amount.toLocaleString('en-IN')} recorded.`, linkType: 'JOB', linkId: jobId })) });
    return reply.code(201).send(payment);
  });

  app.patch('/api/v1/shops/:shopId/invoices/:invoiceId/void', async (request, reply) => {
    const { shopId, invoiceId } = request.params as { shopId: string; invoiceId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const invoice = await db.invoice.findFirst({ where: { id: invoiceId, shopId } });
    if (!invoice) return reply.notFound('Invoice not found');
    if (invoice.status === 'PAID') return reply.badRequest('Cannot void a paid invoice');
    return db.invoice.update({ where: { id: invoiceId }, data: { status: 'VOID' } });
  });

  // ── Payments list ──────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/payments', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...financeRoles]);
    const q = request.query as { from?: string; to?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = { invoice: { shopId } };
    if (q.from || q.to) {
      where.paidAt = {
        ...(q.from ? { gte: new Date(q.from) } : {}),
        ...(q.to ? { lte: new Date(q.to) } : {}),
      };
    }
    const [data, total] = await Promise.all([
      db.payment.findMany({
        where,
        include: { invoice: { include: { job: { include: { customer: true, vehicle: true } } } }, recorder: { select: { displayName: true } } },
        orderBy: { paidAt: 'desc' },
        take,
        skip,
      }),
      db.payment.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  // ── Expenses ───────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/expenses', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...financeRoles]);
    const q = request.query as { from?: string; to?: string; category?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 25;
    const skip = (page - 1) * take;
    const where: Record<string, unknown> = { shopId };
    if (q.category) where.category = q.category;
    if (q.from || q.to) {
      where.paidAt = {
        ...(q.from ? { gte: new Date(q.from) } : {}),
        ...(q.to ? { lte: new Date(q.to) } : {}),
      };
    }
    const [data, total] = await Promise.all([
      db.expense.findMany({
        where,
        include: { recordedBy: { select: { displayName: true } } },
        orderBy: { paidAt: 'desc' },
        take,
        skip,
      }),
      db.expense.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.post('/api/v1/shops/:shopId/expenses', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId, [...financeRoles]);
    const input = z
      .object({
        category: z.string().min(1),
        description: z.string().min(1),
        amount: z.number().positive(),
        paidAt: z.string().datetime(),
        reference: z.string().optional(),
      })
      .parse(request.body);
    return reply.code(201).send(
      await db.expense.create({
        data: {
          ...input,
          shopId,
          paidAt: new Date(input.paidAt),
          recordedById: access.userId,
        },
      }),
    );
  });

  app.patch('/api/v1/shops/:shopId/expenses/:expenseId', async (request, reply) => {
    const { shopId, expenseId } = request.params as { shopId: string; expenseId: string };
    await shopAccess(request, shopId, [...financeRoles]);
    const input = z
      .object({
        category: z.string().optional(),
        description: z.string().optional(),
        amount: z.number().positive().optional(),
        reference: z.string().optional(),
      })
      .parse(request.body);
    const expense = await db.expense.findFirst({ where: { id: expenseId, shopId } });
    if (!expense) return reply.notFound('Expense not found');
    return db.expense.update({ where: { id: expenseId }, data: input });
  });

  app.delete('/api/v1/shops/:shopId/expenses/:expenseId', async (request, reply) => {
    const { shopId, expenseId } = request.params as { shopId: string; expenseId: string };
    await shopAccess(request, shopId, [...managerRoles]);
    const expense = await db.expense.findFirst({ where: { id: expenseId, shopId } });
    if (!expense) return reply.notFound('Expense not found');
    await db.expense.delete({ where: { id: expenseId } });
    return reply.code(204).send();
  });

  // ── Finance report ─────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/finance/report', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId, [...financeRoles]);
    const q = request.query as { from?: string; to?: string };
    const from = q.from ? new Date(q.from) : (() => { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); return d; })();
    const to = q.to ? new Date(q.to) : new Date();
    const [revenue, collected, expenses, jobsCompleted, unpaidCount] = await Promise.all([
      db.invoice.aggregate({
        where: { shopId, issuedAt: { gte: from, lte: to } },
        _sum: { total: true, gstAmount: true, discountAmount: true },
        _count: true,
      }),
      db.payment.aggregate({
        where: { invoice: { shopId }, paidAt: { gte: from, lte: to } },
        _sum: { amount: true },
      }),
      db.expense.aggregate({
        where: { shopId, paidAt: { gte: from, lte: to } },
        _sum: { amount: true },
        _count: true,
      }),
      db.job.count({ where: { shopId, status: 'COMPLETED', completedAt: { gte: from, lte: to } } }),
      db.invoice.count({ where: { shopId, status: { in: ['OPEN', 'PARTIALLY_PAID'] } } }),
    ]);
    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      revenue: Number(revenue._sum.total ?? 0),
      gstCollected: Number(revenue._sum.gstAmount ?? 0),
      discountsGiven: Number(revenue._sum.discountAmount ?? 0),
      invoiceCount: revenue._count,
      collected: Number(collected._sum.amount ?? 0),
      outstanding: Number(revenue._sum.total ?? 0) - Number(collected._sum.amount ?? 0),
      expenses: Number(expenses._sum.amount ?? 0),
      expenseCount: expenses._count,
      netProfit: Number(collected._sum.amount ?? 0) - Number(expenses._sum.amount ?? 0),
      jobsCompleted,
      unpaidInvoices: unpaidCount,
    };
  });
}
