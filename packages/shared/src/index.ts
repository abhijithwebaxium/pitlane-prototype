import { z } from 'zod';

export const roles = ['PLATFORM_ADMIN', 'SHOP_OWNER', 'MANAGER', 'TECHNICIAN'] as const;
export type Role = (typeof roles)[number];

export const jobStatuses = [
  'DRAFT', 'CHECKED_IN', 'ASSIGNED', 'IN_PROGRESS', 'QUALITY_CHECK',
  'READY_FOR_HANDOVER', 'COMPLETED', 'ON_HOLD', 'CANCELLED',
] as const;
export type JobStatus = (typeof jobStatuses)[number];

export const createJobSchema = z.object({
  departmentId: z.string().uuid(),
  customerId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  serviceIds: z.array(z.string().uuid()).min(1),
  assignedToId: z.string().uuid().optional(),
  description: z.string().trim().max(2000).optional(),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;

export const allowedTransitions: Record<JobStatus, readonly JobStatus[]> = {
  DRAFT: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  ASSIGNED: ['IN_PROGRESS', 'ON_HOLD', 'CANCELLED'],
  IN_PROGRESS: ['QUALITY_CHECK', 'ON_HOLD', 'CANCELLED'],
  QUALITY_CHECK: ['READY_FOR_HANDOVER', 'IN_PROGRESS', 'ON_HOLD'],
  READY_FOR_HANDOVER: ['COMPLETED', 'ON_HOLD'],
  COMPLETED: [],
  ON_HOLD: ['CHECKED_IN', 'ASSIGNED', 'IN_PROGRESS', 'CANCELLED'],
  CANCELLED: [],
};
export type ShopMembership = { id: string; role: string; shop: { id: string; name: string; slug?: string } };
export type AuthUser = { id: string; username: string; displayName: string; email?: string; memberships?: ShopMembership[] };
export type AuthLoginResponse = { accessToken: string; refreshToken: string; user: Omit<AuthUser, 'memberships'>; membership: ShopMembership | null };
export type ApiList<T> = { data: T[]; total: number };
