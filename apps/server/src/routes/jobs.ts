import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { db } from '../db.js';
import { shopAccess, managerRoles, presignUpload } from '../middleware.js';
import { config } from '../config.js';

const allowedTransitions: Record<string, string[]> = {
  DRAFT: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  ASSIGNED: ['IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  IN_PROGRESS: ['QUALITY_CHECK', 'ON_HOLD', 'CANCELLED'],
  QUALITY_CHECK: ['READY_FOR_HANDOVER', 'IN_PROGRESS', 'ON_HOLD'],
  READY_FOR_HANDOVER: ['COMPLETED', 'ON_HOLD'],
  ON_HOLD: ['CHECKED_IN', 'ASSIGNED', 'IN_PROGRESS', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function registerJobRoutes(app: FastifyInstance) {
  // ── Dashboard ──────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/dashboard', async (request) => {
    const { shopId } = request.params as { shopId: string };
    await shopAccess(request, shopId);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const [jobs, activeJobs, completedToday, invoices, unpaid] = await Promise.all([
      db.job.count({ where: { shopId, createdAt: { gte: start } } }),
      db.job.count({
        where: {
          shopId,
          status: { in: ['CHECKED_IN', 'ASSIGNED', 'IN_PROGRESS', 'QUALITY_CHECK', 'READY_FOR_HANDOVER'] },
        },
      }),
      db.job.count({ where: { shopId, status: 'COMPLETED', completedAt: { gte: start } } }),
      db.invoice.aggregate({ where: { shopId, createdAt: { gte: start } }, _sum: { total: true, paidAmount: true } }),
      db.invoice.count({ where: { shopId, status: { in: ['OPEN', 'PARTIALLY_PAID'] } } }),
    ]);
    return {
      date: start.toISOString().slice(0, 10),
      jobsToday: jobs,
      activeJobs,
      completedToday,
      revenueToday: Number(invoices._sum.total ?? 0),
      collectedToday: Number(invoices._sum.paidAmount ?? 0),
      unpaidInvoices: unpaid,
    };
  });

  // ── Jobs list / create ─────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/jobs', async (request) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId);
    const q = request.query as { status?: string; assignedTo?: string; departmentId?: string; page?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const take = 50;
    const skip = (page - 1) * take;
    const where = {
      shopId,
      ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
        ? { assignedToId: access.membershipId }
        : {}),
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.assignedTo ? { assignedToId: q.assignedTo } : {}),
      ...(q.departmentId ? { departmentId: q.departmentId } : {}),
    };
    const [data, total] = await Promise.all([
      db.job.findMany({
        where,
        include: {
          customer: true,
          vehicle: true,
          department: true,
          services: true,
          assignedTo: { include: { user: { select: { displayName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      db.job.count({ where }),
    ]);
    return { data, total, page, pageSize: take };
  });

  app.get('/api/v1/shops/:shopId/jobs/:jobId', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId);
    const job = await db.job.findFirst({
      where: {
        id: jobId,
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { assignedToId: access.membershipId }
          : {}),
      },
      include: {
        customer: true,
        vehicle: true,
        department: true,
        services: { include: { service: true } },
        assignedTo: { include: { user: { select: { id: true, displayName: true } } } },
        photos: { orderBy: { capturedAt: 'desc' } },
        checklist: { orderBy: { createdAt: 'asc' } },
        approvals: { orderBy: { approvedAt: 'desc' } },
        invoice: { include: { payments: { orderBy: { paidAt: 'desc' } } } },
        events: { include: { actor: { select: { displayName: true } } }, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!job) return reply.notFound('Job not found');
    return job;
  });

  app.post('/api/v1/shops/:shopId/jobs', async (request, reply) => {
    const { shopId } = request.params as { shopId: string };
    const access = await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        departmentId: z.string().uuid(),
        customerId: z.string().uuid(),
        vehicleId: z.string().uuid(),
        serviceIds: z.array(z.string().uuid()).min(1),
        assignedToId: z.string().uuid().nullable().optional(),
        description: z.string().max(2000).optional(),
        draft: z.boolean().optional(),
        bookingId: z.string().uuid().optional(),
      })
      .parse(request.body);
    const [customer, vehicle, department, services] = await Promise.all([
      db.customer.findFirst({ where: { id: input.customerId, shopId } }),
      db.vehicle.findFirst({ where: { id: input.vehicleId, shopId } }),
      db.department.findFirst({ where: { id: input.departmentId, shopId } }),
      db.service.findMany({ where: { id: { in: input.serviceIds }, shopId, departmentId: input.departmentId, active: true } }),
    ]);
    if (!customer || !vehicle || !department || services.length !== input.serviceIds.length) {
      return reply.badRequest('Customer, vehicle, department, and services must belong to this shop');
    }
    const assignedMembership = input.assignedToId
      ? await db.shopMembership.findFirst({
          where: { id: input.assignedToId, shopId, role: 'TECHNICIAN', status: 'ACTIVE' },
        })
      : null;
    if (input.assignedToId && !assignedMembership) {
      return reply.badRequest('Technician is not an active member of this shop');
    }
    const status = input.draft ? 'DRAFT' : (assignedMembership ? 'ASSIGNED' : 'CHECKED_IN');
    const job = await db.job.create({
      data: {
        shopId,
        departmentId: department.id,
        customerId: customer.id,
        vehicleId: vehicle.id,
        assignedToId: assignedMembership?.id,
        description: input.description,
        bookingId: input.bookingId,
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
    // Auto-create notifications for assigned technician
    if (assignedMembership) {
      await db.notification.create({
        data: {
          shopId,
          userId: (await db.shopMembership.findUnique({ where: { id: assignedMembership.id }, select: { userId: true } }))!.userId,
          kind: 'JOB_ASSIGNED',
          title: 'New job assigned',
          body: `Job for ${customer.name} (${vehicle.registrationNumber}) has been assigned to you.`,
          linkType: 'JOB',
          linkId: job.id,
        },
      });
    }
    return reply.code(201).send(
      await db.job.findUniqueOrThrow({
        where: { id: job.id },
        include: { services: true, vehicle: true, customer: true },
      }),
    );
  });

  // ── Assign technician ──────────────────────────────────────────────────────
  app.post('/api/v1/shops/:shopId/jobs/:jobId/assign', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId, [...managerRoles]);
    const input = z
      .object({ technicianMembershipId: z.string().uuid() })
      .parse(request.body);
    const [job, technician] = await Promise.all([
      db.job.findFirst({ where: { id: jobId, shopId } }),
      db.shopMembership.findFirst({ where: { id: input.technicianMembershipId, shopId, role: 'TECHNICIAN', status: 'ACTIVE' } }),
    ]);
    if (!job || !technician) return reply.notFound('Job or technician not found');
    const updated = await db.job.update({
      where: { id: job.id },
      data: {
        assignedToId: technician.id,
        status: job.status === 'CHECKED_IN' ? 'ASSIGNED' : job.status,
        version: { increment: 1 },
      },
    });
    await db.jobEvent.create({
      data: { jobId: job.id, actorUserId: access.userId, eventType: 'TECHNICIAN_ASSIGNED', toStatus: updated.status },
    });
    await db.notification.create({
      data: {
        shopId,
        userId: technician.userId,
        kind: 'JOB_ASSIGNED',
        title: 'Job assigned to you',
        body: `Job ${job.id.slice(-8).toUpperCase()} has been assigned to you.`,
        linkType: 'JOB',
        linkId: job.id,
      },
    });
    const now = new Date();
    const shift = await db.staffShift.findFirst({ where: { shopId, membershipId: technician.id, shiftDate: new Date(now.toISOString().slice(0, 10)), startTime: { lte: now.toTimeString().slice(0, 5) }, endTime: { gt: now.toTimeString().slice(0, 5) } } });
    if (!shift) await db.notification.create({ data: { shopId, userId: access.userId, kind: 'ASSIGNMENT_OUTSIDE_SHIFT', title: 'Assignment outside shift', body: 'This technician has no active shift scheduled at the current time.', linkType: 'JOB', linkId: job.id } });
    return updated;
  });

  // ── Transitions ────────────────────────────────────────────────────────────
  app.post('/api/v1/shops/:shopId/jobs/:jobId/transitions', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId);
    const input = z
      .object({
        toStatus: z.enum([
          'CHECKED_IN', 'ASSIGNED', 'IN_PROGRESS', 'QUALITY_CHECK',
          'READY_FOR_HANDOVER', 'COMPLETED', 'ON_HOLD', 'CANCELLED',
        ]),
        version: z.number().int().positive(),
      })
      .parse(request.body);
    const job = await db.job.findFirst({
      where: { id: jobId, shopId },
      include: { services: { include: { service: true } }, photos: true, checklist: true },
    });
    if (!job) return reply.notFound('Job not found');
    if (access.membershipRole === 'TECHNICIAN' && job.assignedToId !== access.membershipId) {
      return reply.forbidden('This job is not assigned to you');
    }
    if (!allowedTransitions[job.status]?.includes(input.toStatus)) {
      return reply.badRequest(`Invalid transition from ${job.status} to ${input.toStatus}`);
    }
    if (job.version !== input.version) return reply.code(409).send({ error: { code: 'JOB_VERSION_CONFLICT', message: 'This job was updated by someone else. Reload before continuing.' } });
    // Required photo check before quality check
    if (input.toStatus === 'QUALITY_CHECK') {
      const incomplete = job.checklist.filter(item => item.mandatory && !item.isDone);
      if (incomplete.length) return reply.badRequest(`Complete mandatory checklist items before quality check: ${incomplete.map(item => item.label).join(', ')}`);
      const needsBefore = job.services.some((item) => item.service.requiresBeforePhoto);
      const hasBefore = job.photos.some((p) => p.photoKind === 'BEFORE' || p.photoKind === 'VEHICLE');
      if (needsBefore && !hasBefore) {
        return reply.badRequest('A required before photo must be uploaded before quality check.');
      }
    }
    if (input.toStatus === 'COMPLETED') {
      const invoice = await db.invoice.findUnique({ where: { jobId: job.id }, select: { status: true, total: true, paidAmount: true } });
      if (!invoice || invoice.status !== 'PAID' || Number(invoice.paidAmount) + 0.001 < Number(invoice.total)) {
        return reply.badRequest('The invoice must be fully paid before the job can be completed.');
      }
    }
    const updated = await db.job.update({
      where: { id: job.id },
      data: {
        status: input.toStatus,
        version: { increment: 1 },
        ...(input.toStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
      },
    });
    await db.jobEvent.create({
      data: {
        jobId: job.id,
        actorUserId: access.userId,
        eventType: 'STATUS_CHANGED',
        fromStatus: job.status as never,
        toStatus: input.toStatus as never,
      },
    });
    if (input.toStatus === 'READY_FOR_HANDOVER' || input.toStatus === 'COMPLETED') {
      const recipients = await db.shopMembership.findMany({ where: { shopId, status: 'ACTIVE' }, select: { userId: true } });
      await db.notification.createMany({ data: recipients.map(r => ({ shopId, userId: r.userId, kind: input.toStatus === 'READY_FOR_HANDOVER' ? 'JOB_READY_FOR_PICKUP' : 'JOB_COMPLETED', title: input.toStatus === 'READY_FOR_HANDOVER' ? 'Vehicle ready for pickup' : 'Job completed', body: input.toStatus === 'READY_FOR_HANDOVER' ? 'A vehicle has passed quality check and is ready for customer handover.' : 'The job has been completed and paid.', linkType: 'JOB', linkId: job.id })) });
    }
    return updated;
  });

  // ── Checklist ──────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/jobs/:jobId/checklist', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId);
    const job = await db.job.findFirst({
      where: {
        id: jobId,
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { assignedToId: access.membershipId }
          : {}),
      },
    });
    if (!job) return reply.notFound('Job not found');
    return db.jobChecklistItem.findMany({ where: { jobId }, orderBy: { createdAt: 'asc' } });
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/checklist', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId);
    const input = z
      .object({
        label: z.string().min(2),
        mandatory: z.boolean().optional(),
        requiresPhoto: z.boolean().optional(),
      })
      .parse(request.body);
    const job = await db.job.findFirst({
      where: {
        id: jobId,
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { assignedToId: access.membershipId }
          : {}),
      },
    });
    if (!job) return reply.notFound('Job not found');
    return reply.code(201).send(
      await db.jobChecklistItem.create({
        data: { jobId, label: input.label, mandatory: input.mandatory ?? true, requiresPhoto: input.requiresPhoto ?? false },
      }),
    );
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/checklist/:itemId/complete', async (request, reply) => {
    const { shopId, jobId, itemId } = request.params as { shopId: string; jobId: string; itemId: string };
    const access = await shopAccess(request, shopId);
    const job = await db.job.findFirst({
      where: {
        id: jobId,
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { assignedToId: access.membershipId }
          : {}),
      },
    });
    if (!job) return reply.notFound('Job not found');
    const item = await db.jobChecklistItem.findFirst({ where: { id: itemId, jobId } });
    if (!item) return reply.notFound('Checklist item not found');
    return db.jobChecklistItem.update({
      where: { id: item.id },
      data: { isDone: true, doneBy: access.userId, doneAt: new Date() },
    });
  });

  // ── Photos ─────────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/jobs/:jobId/photos', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId);
    const job = await db.job.findFirst({
      where: {
        id: jobId,
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { assignedToId: access.membershipId }
          : {}),
      },
    });
    if (!job) return reply.notFound('Job not found');
    return db.jobPhoto.findMany({ where: { jobId }, orderBy: { capturedAt: 'desc' } });
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/photos/presign', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId);
    const input = z
      .object({
        contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
        photoKind: z.enum(['VEHICLE', 'BEFORE', 'DURING', 'AFTER']),
        inspectionZone: z.string().max(80).optional(),
      })
      .parse(request.body);
    const job = await db.job.findFirst({
      where: {
        id: jobId,
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { assignedToId: access.membershipId }
          : {}),
      },
    });
    if (!job) return reply.notFound('Job not found');
    if (!config.S3_BUCKET) return reply.serviceUnavailable('S3_BUCKET is not configured');
    const ext = input.contentType.split('/')[1];
    const key = `shops/${shopId}/jobs/${jobId}/${randomUUID()}.${ext}`;
    const uploadUrl = await presignUpload(config.S3_BUCKET, key, input.contentType);
    return { uploadUrl, key, expiresIn: 600 };
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/photos/complete', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId);
    const input = z
      .object({
        contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
        photoKind: z.enum(['VEHICLE', 'BEFORE', 'DURING', 'AFTER']),
        inspectionZone: z.string().max(80).optional(),
        key: z.string().regex(new RegExp(`^shops/${shopId}/jobs/${jobId}/`)),
      })
      .parse(request.body);
    const job = await db.job.findFirst({
      where: {
        id: jobId,
        shopId,
        ...(access.membershipRole === 'TECHNICIAN' && access.membershipId
          ? { assignedToId: access.membershipId }
          : {}),
      },
    });
    if (!job) return reply.notFound('Job not found');
    return reply.code(201).send(
      await db.jobPhoto.create({
        data: {
          jobId,
          capturedById: access.userId,
          s3Key: input.key,
          contentType: input.contentType,
          photoKind: input.photoKind,
          inspectionZone: input.inspectionZone,
        },
      }),
    );
  });

  // ── Approvals ──────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/jobs/:jobId/approvals', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    await shopAccess(request, shopId);
    const job = await db.job.findFirst({ where: { id: jobId, shopId } });
    if (!job) return reply.notFound('Job not found');
    return db.jobApproval.findMany({
      where: { jobId },
      include: { recorder: { select: { displayName: true } } },
      orderBy: { approvedAt: 'desc' },
    });
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/approvals', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        amount: z.number().nonnegative(),
        method: z.enum(['VERBAL', 'WHATSAPP', 'SIGNED', 'PHONE']),
        note: z.string().max(500).optional(),
      })
      .parse(request.body);
    const job = await db.job.findFirst({ where: { id: jobId, shopId } });
    if (!job) return reply.notFound('Job not found');
    return reply.code(201).send(
      await db.jobApproval.create({
        data: { jobId, recordedBy: access.userId, amount: input.amount, method: input.method, note: input.note },
      }),
    );
  });

  // ── Communications ─────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/jobs/:jobId/communications', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    await shopAccess(request, shopId);
    const job = await db.job.findFirst({ where: { id: jobId, shopId } });
    if (!job) return reply.notFound('Job not found');
    return db.jobCommunication.findMany({
      where: { jobId },
      include: { recorder: { select: { displayName: true } } },
      orderBy: { sentAt: 'asc' },
    });
  });

  app.post('/api/v1/shops/:shopId/jobs/:jobId/communications', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    const access = await shopAccess(request, shopId, ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK']);
    const input = z
      .object({
        channel: z.enum(['WHATSAPP', 'SMS', 'PHONE', 'EMAIL', 'INTERNAL']),
        direction: z.enum(['OUTBOUND', 'INBOUND']),
        content: z.string().min(1).max(4000),
      })
      .parse(request.body);
    const job = await db.job.findFirst({ where: { id: jobId, shopId } });
    if (!job) return reply.notFound('Job not found');
    return reply.code(201).send(
      await db.jobCommunication.create({
        data: { jobId, recordedBy: access.userId, channel: input.channel, direction: input.direction, content: input.content },
      }),
    );
  });

  // ── Events ─────────────────────────────────────────────────────────────────
  app.get('/api/v1/shops/:shopId/jobs/:jobId/events', async (request, reply) => {
    const { shopId, jobId } = request.params as { shopId: string; jobId: string };
    await shopAccess(request, shopId);
    const job = await db.job.findFirst({ where: { id: jobId, shopId } });
    if (!job) return reply.notFound('Job not found');
    return db.jobEvent.findMany({
      where: { jobId },
      include: { actor: { select: { displayName: true } } },
      orderBy: { createdAt: 'asc' },
    });
  });
}
