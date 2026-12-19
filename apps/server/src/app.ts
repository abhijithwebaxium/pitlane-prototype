import Fastify from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import jwt from '@fastify/jwt';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { config } from './config.js';
import { registerRoutes } from './routes/index.js';
import { randomUUID } from 'node:crypto';

export async function createApp() {
  const app = Fastify({
    logger: false,
    genReqId: () => randomUUID(),
  });

  await app.register(cors, {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(rateLimit, { global: false, max: 1000, timeWindow: '1 minute' });
  await app.register(sensible);
  await app.register(jwt, { secret: config.JWT_SECRET, sign: { expiresIn: '15m' } });

  app.addHook('onSend', async (request, reply) => {
    reply.header('X-Request-Id', request.id as string);
  });

  await registerRoutes(app);

  app.get('/health', async () => ({ ok: true, service: 'pitlane-api' }));

  app.setErrorHandler((error: Error & { statusCode?: number; code?: string }, request, reply) => {
    // JWT auth errors → 401
    if (error.code?.startsWith('FST_JWT') || error.statusCode === 401) {
      return reply.unauthorized(error.message);
    }
    if (error instanceof ZodError) {
      return reply.badRequest('Invalid request data: ' + error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', '));
    }
    if (error.message === 'FORBIDDEN') return reply.forbidden();
    if (error.message === 'JOB_VERSION_CONFLICT') {
      return reply.conflict('Job was changed by another user. Refresh and try again.');
    }
    // Prisma not-found errors
    if ((error as any).code === 'P2025' || error.message?.endsWith('not found') || error.message?.endsWith('Not Found')) {
      return reply.notFound(error.message);
    }
    return reply.status(error.statusCode ?? 500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: error.statusCode ? error.message
          : (process.env.NODE_ENV === 'test' ? error.message : 'Internal server error'),
        requestId: request.id,
      },
    });
  });

  return app;
}
