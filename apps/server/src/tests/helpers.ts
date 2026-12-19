import type { FastifyInstance } from 'fastify';
import type { InjectOptions } from 'fastify';
import { createApp } from '../app.js';

let _app: FastifyInstance | null = null;

export async function getApp(): Promise<FastifyInstance> {
  if (!_app) {
    _app = await createApp();
    await _app.ready();
  }
  return _app;
}

export async function closeApp() {
  if (_app) { await _app.close(); _app = null; }
}

export async function inject(app: FastifyInstance, opts: InjectOptions) {
  const res = await app.inject(opts);
  let body: any = null;
  try { body = res.json(); } catch { body = res.payload || null; }
  return { status: res.statusCode, body };
}

export function auth(token: string): InjectOptions['headers'] {
  return { authorization: `Bearer ${token}` };
}

// Thin typed wrappers
export const GET  = (app: FastifyInstance, url: string, headers?: InjectOptions['headers']) =>
  inject(app, { method: 'GET',    url, headers });
export const POST = (app: FastifyInstance, url: string, payload: Record<string, unknown>, headers?: InjectOptions['headers']) =>
  inject(app, { method: 'POST',   url, payload, headers });
export const PATCH = (app: FastifyInstance, url: string, payload: Record<string, unknown>, headers?: InjectOptions['headers']) =>
  inject(app, { method: 'PATCH',  url, payload, headers });
export const DEL  = (app: FastifyInstance, url: string, headers?: InjectOptions['headers']) =>
  inject(app, { method: 'DELETE', url, headers });

export const TS = () => Date.now().toString(36);
