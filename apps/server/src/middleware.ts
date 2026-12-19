import type { FastifyRequest } from 'fastify';
import { db } from './db.js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from './config.js';
import { createHash, randomBytes } from 'node:crypto';

export type AuthUser = {
  userId: string;
  role: string;
  shopId?: string;
  membershipId?: string;
  membershipRole?: string;
};

export const auth = async (request: FastifyRequest): Promise<AuthUser> => {
  await request.jwtVerify();
  return request.user as AuthUser;
};

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const makeRefreshToken = () => randomBytes(48).toString('base64url');

export const s3 = new S3Client({
  region: config.AWS_REGION,
  ...(config.AWS_ENDPOINT_URL_S3
    ? { endpoint: config.AWS_ENDPOINT_URL_S3, forcePathStyle: true }
    : {}),
});

export async function presignUpload(
  bucket: string,
  key: string,
  contentType: string,
): Promise<string> {
  return getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    { expiresIn: 600 },
  );
}

export async function shopAccess(
  request: FastifyRequest,
  shopId: string,
  roles?: string[],
): Promise<AuthUser> {
  const user = await auth(request);
  if (user.role === 'PLATFORM_ADMIN') return user;
  const membership = await db.shopMembership.findFirst({
    where: { shopId, userId: user.userId, status: 'ACTIVE' },
  });
  if (!membership || (roles && !roles.includes(membership.role))) {
    throw new Error('FORBIDDEN');
  }
  return {
    ...user,
    shopId,
    membershipId: membership.id,
    membershipRole: membership.role,
  };
}

export async function requirePlatformAdmin(request: FastifyRequest): Promise<AuthUser> {
  const user = await auth(request);
  if (user.role !== 'PLATFORM_ADMIN') throw new Error('FORBIDDEN');
  return user;
}

export const managerRoles = ['SHOP_OWNER', 'MANAGER'] as const;
export const financeRoles = ['SHOP_OWNER', 'MANAGER', 'FINANCE'] as const;
export const allShopRoles = ['SHOP_OWNER', 'MANAGER', 'TECHNICIAN', 'FRONT_DESK', 'FINANCE'] as const;
