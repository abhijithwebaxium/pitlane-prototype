import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { neonConfig } from '@neondatabase/serverless';
import { config } from './config.js';

// WebSocket transport enables updateMany, $transaction, and all Prisma operations.
if (typeof globalThis.WebSocket === 'undefined') {
  const { default: ws } = await import('ws');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (neonConfig as any).webSocketConstructor = ws;
}

const adapter = new PrismaNeon({ connectionString: config.DIRECT_DATABASE_URL });
export const db = new PrismaClient({ adapter });
