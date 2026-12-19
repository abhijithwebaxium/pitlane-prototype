import type { FastifyInstance } from 'fastify';
import { registerAuthRoutes } from './auth.js';
import { registerPlatformRoutes } from './platform.js';
import { registerShopRoutes } from './shop.js';
import { registerJobRoutes } from './jobs.js';
import { registerBookingRoutes } from './bookings.js';
import { registerCrmRoutes } from './crm.js';
import { registerFinanceRoutes } from './finance.js';
import { registerInventoryRoutes } from './inventory.js';
import { registerProcurementRoutes } from './procurement.js';
import { registerNotificationRoutes } from './notifications.js';
import { registerTicketRoutes } from './tickets.js';
import { registerSubscriptionRoutes } from './subscriptions.js';

export async function registerRoutes(app: FastifyInstance) {
  registerAuthRoutes(app);
  registerPlatformRoutes(app);
  registerShopRoutes(app);
  registerJobRoutes(app);
  registerBookingRoutes(app);
  registerCrmRoutes(app);
  registerFinanceRoutes(app);
  registerInventoryRoutes(app);
  registerProcurementRoutes(app);
  registerNotificationRoutes(app);
  registerTicketRoutes(app);
  registerSubscriptionRoutes(app);
}
