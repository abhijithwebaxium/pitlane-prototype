import { config } from './config.js';
import { createApp } from './app.js';
import { db } from './db.js';

const app = await createApp();

// Override logger for production in the listening server
app.get('/health/ready', async (_request, reply) => {
  try {
    await db.$queryRaw`SELECT 1`;
    return { ok: true, database: 'ready' };
  } catch {
    return reply.serviceUnavailable('Database is not ready');
  }
});

await app.listen({ port: config.PORT, host: '0.0.0.0' });
console.log(`Pitlane API running on port ${config.PORT}`);
