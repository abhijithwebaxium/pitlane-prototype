import { getToken, getRefreshToken, setAccessToken, clearSession } from './auth';
import type { ApiList, AuthLoginResponse, AuthUser } from '@pitlane/shared';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';
export class ApiError extends Error { constructor(message: string, public readonly status: number, public readonly code?: string) { super(message); this.name = 'ApiError'; } }

export async function request<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const token = getToken();
  let response: Response;
  try { response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  }); } catch { throw new ApiError('You appear to be offline. Your draft was kept locally; reconnect and try again.', 0, 'OFFLINE'); }
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) {
    const refreshToken = getRefreshToken();
    if (!retried && refreshToken && !path.includes('/auth/')) {
      const refresh = await fetch(`${API_URL}/api/v1/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) });
      if (refresh.ok) {
        const refreshed = await refresh.json() as { accessToken: string };
        setAccessToken(refreshed.accessToken);
        return request<T>(path, init, true);
      }
    }
    clearSession();
    window.location.href = '/login';
    throw new Error('Session expired. Please sign in again.');
  }
  if (!response.ok) throw new ApiError(body?.error?.message ?? body?.message ?? `Request failed (${response.status})`, response.status, body?.error?.code);
  return body as T;
}

// ── Auth ───────────────────────────────────────────────────────────────────────
export const login = (username: string, password: string) =>
  request<AuthLoginResponse>(
    '/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
export const logout = (refreshToken: string) =>
  request('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) });
export const getMe = () => request<AuthUser & { memberships: NonNullable<AuthUser['memberships']> }>('/api/v1/auth/me');
export const changePassword = (currentPassword: string, newPassword: string) =>
  request('/api/v1/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });

// ── Platform ───────────────────────────────────────────────────────────────────
export type Shop = { id: string; name: string; slug: string; status: string; category?: string | null; _count?: { memberships: number; customers: number; jobs: number } };
export const listShops = () => request<Shop[]>('/api/v1/platform/shops');
export const getShop = (shopId: string) => request<Shop & { phone?: string | null; email?: string | null; address?: string | null; memberships: any[] }>(`/api/v1/platform/shops/${shopId}`);
export const createShop = (input: { name: string; slug: string; ownerUsername: string; ownerPassword: string; ownerDisplayName: string; category?: string }) =>
  request<{ shop: Shop }>('/api/v1/platform/shops', { method: 'POST', body: JSON.stringify(input) });
export const updatePlatformShop = (shopId: string, input: { name?: string; slug?: string; status?: string; reviewNote?: string; category?: string; phone?: string; email?: string; address?: string; ownerUsername?: string; ownerDisplayName?: string; ownerEmail?: string; ownerPassword?: string }) =>
  request<Shop>(`/api/v1/platform/shops/${shopId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const getPlatformUsers = () => request<any[]>('/api/v1/platform/users');
export const updatePlatformUser = (userId: string, input: { status: 'ACTIVE' | 'SUSPENDED' }) => request(`/api/v1/platform/users/${userId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const getPlatformFinance = () => request<any>('/api/v1/platform/finance-summary');
export const getPlatformTickets = () => request<any[]>('/api/v1/platform/tickets');
export const getPlatformOverview = () => request<any>('/api/v1/platform/overview');
export type PlatformHealth = { status: string; checkedAt: string; shops: number; activeUsers: number; openTickets: number; unreadNotifications: number; lastAuditAt: string | null };
export const getPlatformHealth = () => request<PlatformHealth>('/api/v1/platform/health');
export const searchPlatform = (q: string) => request<{ shops: Shop[]; users: { id: string; username: string; displayName: string; status: string }[]; tickets: { id: string; subject: string; status: string; priority: string; shop: { id: string; name: string } }[] }>(`/api/v1/platform/search?q=${encodeURIComponent(q)}`);
export type PlatformAuditLog = { id: string; action: string; resourceType: string; resourceId?: string; createdAt: string; user: { username: string; displayName: string }; shop?: { name: string } | null };
export const getPlatformAuditLogs = (limit = 50) => request<PlatformAuditLog[]>(`/api/v1/platform/audit-logs?limit=${limit}`);
export const exportPlatformData = () => request<{ exportedAt: string; shops: Shop[]; users: unknown[]; tickets: unknown[] }>('/api/v1/platform/export');

// ── Shop ───────────────────────────────────────────────────────────────────────
export const getShopProfile = (shopId: string) => request<any>(`/api/v1/shops/${shopId}`);
export const updateShop = (shopId: string, input: Record<string, unknown>) =>
  request(`/api/v1/shops/${shopId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const getDepartments = (shopId: string) => request<{ id: string; name: string; code: string }[]>(`/api/v1/shops/${shopId}/departments`);
export const createDepartment = (shopId: string, input: { name: string; code: string }) =>
  request(`/api/v1/shops/${shopId}/departments`, { method: 'POST', body: JSON.stringify(input) });
export const getServices = (shopId: string) =>
  request<{ id: string; name: string; unitPrice: string; pricingType: string; department: { name: string } }[]>(`/api/v1/shops/${shopId}/services`);
export const createService = (shopId: string, input: { departmentId: string; name: string; unitPrice: number; pricingType: string; requiresBeforePhoto?: boolean }) =>
  request(`/api/v1/shops/${shopId}/services`, { method: 'POST', body: JSON.stringify(input) });
export const updateService = (shopId: string, serviceId: string, input: Record<string, unknown>) =>
  request(`/api/v1/shops/${shopId}/services/${serviceId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const getMembers = (shopId: string) =>
  request<{ id: string; role: string; status: string; user: { id: string; displayName: string; username: string } }[]>(`/api/v1/shops/${shopId}/members`);
export const createMember = (shopId: string, input: { username: string; password: string; displayName: string; role: string }) =>
  request(`/api/v1/shops/${shopId}/members`, { method: 'POST', body: JSON.stringify(input) });
export const updateMember = (shopId: string, membershipId: string, input: { role?: string; status?: string; displayName?: string; email?: string; phone?: string; password?: string }) =>
  request(`/api/v1/shops/${shopId}/members/${membershipId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const removeMember = (shopId: string, membershipId: string) =>
  request(`/api/v1/shops/${shopId}/members/${membershipId}`, { method: 'DELETE' });
export const getShifts = (shopId: string, from?: string, to?: string) => request<any[]>(`/api/v1/shops/${shopId}/shifts${from ? `?from=${from}${to ? `&to=${to}` : ''}` : ''}`);
export const createShift = (shopId: string, input: { membershipId: string; shiftDate: string; startTime: string; endTime: string; notes?: string }) => request<any>(`/api/v1/shops/${shopId}/shifts`, { method: 'POST', body: JSON.stringify(input) });
export const deleteShift = (shopId: string, shiftId: string) => request(`/api/v1/shops/${shopId}/shifts/${shiftId}`, { method: 'DELETE' });
export const updateShift = (shopId: string, shiftId: string, input: Record<string, unknown>) => request<any>(`/api/v1/shops/${shopId}/shifts/${shiftId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const clockInShift = (shopId: string, shiftId: string) => request<any>(`/api/v1/shops/${shopId}/shifts/${shiftId}/clock-in`, { method: 'POST' });
export const clockOutShift = (shopId: string, shiftId: string) => request<any>(`/api/v1/shops/${shopId}/shifts/${shiftId}/clock-out`, { method: 'POST' });

// ── Customers / Vehicles ───────────────────────────────────────────────────────
export type Customer = { id: string; name: string; phone: string; email?: string; normalizedPhone?: string };
export type Vehicle = { id: string; registrationNumber: string; make: string; model: string; customer: Customer };
export const getCustomers = (shopId: string, query = '', page = 1) =>
  request<{ data: Customer[]; total: number }>(`/api/v1/shops/${shopId}/customers?query=${encodeURIComponent(query)}&page=${page}`);
export const getCustomer = (shopId: string, customerId: string) =>
  request<Customer & { vehicles: Vehicle[]; jobs: any[] }>(`/api/v1/shops/${shopId}/customers/${customerId}`);
export const getCustomerBalance = (shopId: string, customerId: string) => request<{ customerId: string; outstanding: number; invoices: any[] }>(`/api/v1/shops/${shopId}/customers/${customerId}/balance`);
export const createCustomer = (shopId: string, input: { name: string; phone: string; email?: string; address?: string }) =>
  request<Customer>(`/api/v1/shops/${shopId}/customers`, { method: 'POST', body: JSON.stringify(input) });
export const updateCustomer = (shopId: string, customerId: string, input: Record<string, unknown>) =>
  request<Customer>(`/api/v1/shops/${shopId}/customers/${customerId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const archiveCustomer = (shopId: string, customerId: string) =>
  request(`/api/v1/shops/${shopId}/customers/${customerId}`, { method: 'DELETE' });
export const getVehicles = (shopId: string, plate = '') =>
  request<Vehicle[]>(`/api/v1/shops/${shopId}/vehicles?plate=${encodeURIComponent(plate)}`);
export const getVehicle = (shopId: string, vehicleId: string) =>
  request<Vehicle & { jobs: any[] }>(`/api/v1/shops/${shopId}/vehicles/${vehicleId}`);
export const createVehicle = (shopId: string, input: { customerId: string; registrationNumber: string; make: string; model: string; year?: number; color?: string }) =>
  request<Vehicle>(`/api/v1/shops/${shopId}/vehicles`, { method: 'POST', body: JSON.stringify(input) });
export const updateVehicle = (shopId: string, vehicleId: string, input: Record<string, unknown>) =>
  request(`/api/v1/shops/${shopId}/vehicles/${vehicleId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const scanVehicle = (shopId: string, plate: string) =>
  request<{ normalized: string; found: boolean; vehicle: Vehicle | null }>(`/api/v1/shops/${shopId}/vehicles/scan`, { method: 'POST', body: JSON.stringify({ plate }) });

// ── Jobs ───────────────────────────────────────────────────────────────────────
export type Job = { id: string; version: number; status: string; description?: string; customer: Customer; vehicle: Vehicle; department: { id: string; name: string }; services: { serviceNameSnapshot: string; lineTotal: string }[]; assignedTo?: { id: string; user: { displayName: string } } };
export const getJobs = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: Job[]; total: number }>(`/api/v1/shops/${shopId}/jobs${qs ? `?${qs}` : ''}`);
};
export const getJob = (shopId: string, jobId: string) => request<Job & { invoice?: any; checklist: any[]; photos: any[] }>(`/api/v1/shops/${shopId}/jobs/${jobId}`);
export const createJob = (shopId: string, input: { departmentId: string; customerId: string; vehicleId: string; serviceIds: string[]; assignedToId?: string; description?: string; draft?: boolean }) =>
  request<Job>(`/api/v1/shops/${shopId}/jobs`, { method: 'POST', body: JSON.stringify(input) });
export const assignJob = (shopId: string, jobId: string, technicianMembershipId: string) =>
  request<Job>(`/api/v1/shops/${shopId}/jobs/${jobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianMembershipId }) });
export const transitionJob = (shopId: string, jobId: string, toStatus: string, version: number) =>
  request<Job>(`/api/v1/shops/${shopId}/jobs/${jobId}/transitions`, { method: 'POST', body: JSON.stringify({ toStatus, version }) });
export const getDashboard = (shopId: string) =>
  request<{ date: string; jobsToday: number; activeJobs: number; completedToday: number; revenueToday: number; collectedToday: number; unpaidInvoices: number }>(`/api/v1/shops/${shopId}/dashboard`);
export const getApprovals = (shopId: string, jobId: string) => request<any[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/approvals`);
export const recordApproval = (shopId: string, jobId: string, input: { amount: number; method: string; note?: string }) =>
  request(`/api/v1/shops/${shopId}/jobs/${jobId}/approvals`, { method: 'POST', body: JSON.stringify(input) });
export const getInvoice = (shopId: string, jobId: string) => request<any>(`/api/v1/shops/${shopId}/jobs/${jobId}/invoice`);
export const createInvoice = (shopId: string, jobId: string, input: { gstRate?: number; discountAmount?: number } = {}) =>
  request<any>(`/api/v1/shops/${shopId}/jobs/${jobId}/invoice`, { method: 'POST', body: JSON.stringify(input) });
export const recordPayment = (shopId: string, jobId: string, input: { amount: number; method: string; reference?: string }) =>
  request(`/api/v1/shops/${shopId}/jobs/${jobId}/invoice/payments`, { method: 'POST', body: JSON.stringify(input) });
export const getEvents = (shopId: string, jobId: string) => request<any[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/events`);
export const getCommunications = (shopId: string, jobId: string) => request<any[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/communications`);
export const logCommunication = (shopId: string, jobId: string, input: { channel: string; direction: string; content: string }) =>
  request(`/api/v1/shops/${shopId}/jobs/${jobId}/communications`, { method: 'POST', body: JSON.stringify(input) });

// ── Bookings ───────────────────────────────────────────────────────────────────
export const getBookings = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/bookings${qs ? `?${qs}` : ''}`);
};
export const createBooking = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/bookings`, { method: 'POST', body: JSON.stringify(input) });
export const updateBooking = (shopId: string, bookingId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/bookings/${bookingId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const convertBooking = (shopId: string, bookingId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/bookings/${bookingId}/convert`, { method: 'POST', body: JSON.stringify(input) });

// ── CRM ────────────────────────────────────────────────────────────────────────
export const getLeads = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/leads${qs ? `?${qs}` : ''}`);
};
export const getLead = (shopId: string, leadId: string) => request<any>(`/api/v1/shops/${shopId}/leads/${leadId}`);
export const createLead = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/leads`, { method: 'POST', body: JSON.stringify(input) });
export const updateLead = (shopId: string, leadId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/leads/${leadId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const createFollowup = (shopId: string, leadId: string, input: { note: string; followUpAt: string }) =>
  request<any>(`/api/v1/shops/${shopId}/leads/${leadId}/followups`, { method: 'POST', body: JSON.stringify(input) });
export const completeFollowup = (shopId: string, leadId: string, followupId: string) =>
  request<any>(`/api/v1/shops/${shopId}/leads/${leadId}/followups/${followupId}/done`, { method: 'PATCH', body: JSON.stringify({}) });
export const createQuote = (shopId: string, leadId: string, input: { amount: number; note?: string; validUntil?: string }) =>
  request<any>(`/api/v1/shops/${shopId}/leads/${leadId}/quotes`, { method: 'POST', body: JSON.stringify(input) });
export const updateQuote = (shopId: string, leadId: string, quoteId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/leads/${leadId}/quotes/${quoteId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const convertLead = (shopId: string, leadId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/leads/${leadId}/convert`, { method: 'POST', body: JSON.stringify(input) });

// ── Finance ────────────────────────────────────────────────────────────────────
export const getInvoices = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/invoices${qs ? `?${qs}` : ''}`);
};
export const getPayments = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/payments${qs ? `?${qs}` : ''}`);
};
export const getExpenses = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/expenses${qs ? `?${qs}` : ''}`);
};
export const createExpense = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/expenses`, { method: 'POST', body: JSON.stringify(input) });
export const getFinanceReport = (shopId: string, from?: string, to?: string) => {
  const qs = new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) }).toString();
  return request<any>(`/api/v1/shops/${shopId}/finance/report${qs ? `?${qs}` : ''}`);
};

// ── Inventory ──────────────────────────────────────────────────────────────────
export const getProducts = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/products${qs ? `?${qs}` : ''}`);
};
export const createProduct = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/products`, { method: 'POST', body: JSON.stringify(input) });
export const updateProduct = (shopId: string, productId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/products/${productId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const addStockMovement = (shopId: string, productId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/products/${productId}/movements`, { method: 'POST', body: JSON.stringify(input) });
export const getInventoryAlerts = (shopId: string) =>
  request<{ count: number; products: any[] }>(`/api/v1/shops/${shopId}/inventory/alerts`);

// ── Procurement ────────────────────────────────────────────────────────────────
export const getVendors = (shopId: string) => request<any[]>(`/api/v1/shops/${shopId}/vendors`);
export const createVendor = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/vendors`, { method: 'POST', body: JSON.stringify(input) });
export const getPurchaseOrders = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/purchase-orders${qs ? `?${qs}` : ''}`);
};
export const createPurchaseOrder = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/purchase-orders`, { method: 'POST', body: JSON.stringify(input) });
export const receivePurchaseOrder = (shopId: string, poId: string, items: any[]) =>
  request<any>(`/api/v1/shops/${shopId}/purchase-orders/${poId}/receive`, { method: 'POST', body: JSON.stringify({ items }) });
export const updatePurchaseOrder = (shopId: string, poId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/purchase-orders/${poId}`, { method: 'PATCH', body: JSON.stringify(input) });

// ── Notifications ──────────────────────────────────────────────────────────────
export const getNotifications = (params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number; unreadCount: number }>(`/api/v1/notifications${qs ? `?${qs}` : ''}`);
};
export const getUnreadCount = () => request<{ count: number }>('/api/v1/notifications/unread-count');
export const markNotificationRead = (id: string) =>
  request(`/api/v1/notifications/${id}/read`, { method: 'PATCH' });
export const markAllRead = () =>
  request('/api/v1/notifications/mark-all-read', { method: 'POST' });
export const deleteNotification = (id: string) =>
  request(`/api/v1/notifications/${id}`, { method: 'DELETE' });
export const clearNotifications = () =>
  request('/api/v1/notifications', { method: 'DELETE' });

// ── Tickets ────────────────────────────────────────────────────────────────────
export const getTickets = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/tickets${qs ? `?${qs}` : ''}`);
};
export const getTicket = (shopId: string, ticketId: string) =>
  request<any>(`/api/v1/shops/${shopId}/tickets/${ticketId}`);
export const createTicket = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/tickets`, { method: 'POST', body: JSON.stringify(input) });
export const updateTicket = (shopId: string, ticketId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/tickets/${ticketId}`, { method: 'PATCH', body: JSON.stringify(input) });
export const addTicketMessage = (shopId: string, ticketId: string, body: string) =>
  request<any>(`/api/v1/shops/${shopId}/tickets/${ticketId}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
export const getTicketMetrics = (shopId: string) =>
  request<any>(`/api/v1/shops/${shopId}/tickets/metrics`);

// ── Subscriptions ──────────────────────────────────────────────────────────────
export const getSubscriptionPlans = (shopId: string) =>
  request<any[]>(`/api/v1/shops/${shopId}/subscription-plans`);
export const createSubscriptionPlan = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/subscription-plans`, { method: 'POST', body: JSON.stringify(input) });
export const getSubscriptions = (shopId: string, params: Record<string, string> = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request<{ data: any[]; total: number }>(`/api/v1/shops/${shopId}/subscriptions${qs ? `?${qs}` : ''}`);
};
export const createSubscription = (shopId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/subscriptions`, { method: 'POST', body: JSON.stringify(input) });
export const updateSubscription = (shopId: string, subId: string, input: Record<string, unknown>) =>
  request<any>(`/api/v1/shops/${shopId}/subscriptions/${subId}`, { method: 'PATCH', body: JSON.stringify(input) });
