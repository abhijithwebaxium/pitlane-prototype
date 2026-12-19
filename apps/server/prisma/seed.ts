import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const username = process.env.PLATFORM_ADMIN_USERNAME;
const password = process.env.PLATFORM_ADMIN_PASSWORD;
const displayName = process.env.PLATFORM_ADMIN_DISPLAY_NAME ?? 'Pitlane Platform Admin';

if (!username || !password || password.length < 8) throw new Error('Set PLATFORM_ADMIN_USERNAME and PLATFORM_ADMIN_PASSWORD (minimum 8 characters).');

const passwordHash = await argon2.hash(password);
await db.user.upsert({
  where: { username },
  update: { passwordHash, displayName, status: 'ACTIVE' },
  create: { username, passwordHash, displayName },
});
console.log(`Platform admin ready: ${username}`);
await db.$disconnect();
