import dotenv from 'dotenv';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

dotenv.config({ path: resolve(process.cwd(), '.env') });
dotenv.config({ path: resolve(process.cwd(), '.env.local'), override: false });
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url).href) });

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.string().default('http://localhost:3000'),
  AWS_REGION: z.string().default('ap-south-1'),
  AWS_ENDPOINT_URL_S3: z.string().url().optional(),
  S3_BUCKET: z.string().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

const parsed = schema.parse(process.env);
export const config = {
  ...parsed,
  DIRECT_DATABASE_URL:
    process.env.DIRECT_DATABASE_URL ??
    parsed.DATABASE_URL.replace('-pooler.', '.').replace('&channel_binding=require', ''),
};
