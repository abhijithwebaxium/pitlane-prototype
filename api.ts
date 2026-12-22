import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:4000';
const tokenKey = 'pitlane.auth.token';
const refreshKey = 'pitlane.auth.refresh-token';

export type Session = { accessToken: string; refreshToken?: string; user: { id: string; username: string; displayName: string }; membership?: { shopId: string; role: string } };

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers ?? {}) } });
  if (response.status === 401 && token && !path.includes('/auth/')) {
    const refreshToken = await AsyncStorage.getItem(refreshKey);
    if (refreshToken) {
      const refreshed = await request<{ accessToken: string }>('/api/v1/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken }) });
      await AsyncStorage.setItem(tokenKey, refreshed.accessToken);
      return request<T>(path, init, refreshed.accessToken);
    }
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.message ?? body?.message ?? `Request failed (${response.status})`);
  return body as T;
}

async function accountRequest<T>(path: string, action: string, init: RequestInit = {}, token?: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    return await request<T>(path, { ...init, signal: controller.signal }, token);
  } catch (error) {
    if (controller.signal.aborted) throw new Error(`${action} timed out. Try again.`);
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function login(username: string, password: string): Promise<Session> {
  const { membership, ...session } = await accountRequest<Omit<Session, 'membership'> & {
    membership: { role: string; shop: { id: string } } | null;
  }>('/api/v1/auth/login', 'Sign-in request', { method: 'POST', body: JSON.stringify({ username, password }) });
  await AsyncStorage.setItem(tokenKey, session.accessToken);
  if (session.refreshToken) await AsyncStorage.setItem(refreshKey, session.refreshToken);
  return { ...session, membership: membership ? { shopId: membership.shop.id, role: membership.role } : undefined };
}

export async function getStoredToken() { return AsyncStorage.getItem(tokenKey); }
export async function logout() {
  const refreshToken = await AsyncStorage.getItem(refreshKey);
  if (refreshToken) { try { await request('/api/v1/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }); } catch { /* local logout still succeeds */ } }
  await AsyncStorage.multiRemove([tokenKey, refreshKey]);
}
export async function getMe(token: string) { return accountRequest<Session['user'] & { memberships: Session['membership'][] }>('/api/v1/auth/me', 'Saved account check', {}, token); }
export type ShopMember = { id: string; role: string; user: { id: string; username: string; displayName: string; status: string } };
export type ShopService = { id: string; name: string; description?: string; department: { id: string; name: string; code: string } };
export async function getMembers(shopId: string, token: string) { return request<ShopMember[]>(`/api/v1/shops/${shopId}/members`, {}, token); }
export async function getServices(shopId: string, token: string) { return request<ShopService[]>(`/api/v1/shops/${shopId}/services`, {}, token); }
export async function createCustomer(shopId: string, token: string, input: { name: string; phone: string }) { return request<{ id: string }>(`/api/v1/shops/${shopId}/customers`, { method: 'POST', body: JSON.stringify(input) }, token); }
export async function findCustomers(shopId: string, token: string, query: string) { return request<{ id: string; name: string; phone: string }[]>(`/api/v1/shops/${shopId}/customers?query=${encodeURIComponent(query)}`, {}, token); }
export async function createVehicle(shopId: string, token: string, input: { customerId: string; registrationNumber: string; make: string; model: string }) { return request<{ id: string }>(`/api/v1/shops/${shopId}/vehicles`, { method: 'POST', body: JSON.stringify(input) }, token); }
export async function createRemoteJob(shopId: string, token: string, input: { departmentId: string; customerId: string; vehicleId: string; serviceIds: string[]; description?: string }) { return request<{ id: string; status: string; version: number }>(`/api/v1/shops/${shopId}/jobs`, { method: 'POST', body: JSON.stringify(input) }, token); }
export type RemoteJob = { id: string; version: number; status: string; description?: string; department?: { id: string; name: string }; vehicle: { registrationNumber: string; make: string; model: string }; services: { serviceNameSnapshot: string }[]; assignedTo?: { user: { displayName: string } } };
export async function getJobs(shopId: string, token: string) { const result = await request<{ data: RemoteJob[] } | RemoteJob[]>(`/api/v1/shops/${shopId}/jobs`, {}, token); return Array.isArray(result) ? result : result.data; }
export async function transitionRemoteJob(shopId: string, jobId: string, token: string, toStatus: string, version: number) { return request<{ id: string; version: number; status: string }>(`/api/v1/shops/${shopId}/jobs/${jobId}/transitions`, { method: 'POST', body: JSON.stringify({ toStatus, version }) }, token); }
export async function assignRemoteJob(shopId: string, jobId: string, token: string, technicianMembershipId: string) { return request<{ id: string; version: number; status: string }>(`/api/v1/shops/${shopId}/jobs/${jobId}/assign`, { method: 'POST', body: JSON.stringify({ technicianMembershipId }) }, token); }
export type RemoteChecklistItem = { id: string; label: string; mandatory: boolean; requiresPhoto: boolean; isDone: boolean; doneAt?: string };
export async function getJobChecklist(shopId: string, jobId: string, token: string) { return request<RemoteChecklistItem[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/checklist`, {}, token); }
export async function addJobChecklistItem(shopId: string, jobId: string, token: string, input: { label: string; mandatory?: boolean; requiresPhoto?: boolean }) { return request<RemoteChecklistItem>(`/api/v1/shops/${shopId}/jobs/${jobId}/checklist`, { method: 'POST', body: JSON.stringify(input) }, token); }
export async function completeJobChecklistItem(shopId: string, jobId: string, itemId: string, token: string) { return request<RemoteChecklistItem>(`/api/v1/shops/${shopId}/jobs/${jobId}/checklist/${itemId}/complete`, { method: 'POST', body: JSON.stringify({}) }, token); }
export type JobPhoto = { id: string; s3Key: string; contentType: string; photoKind: string; inspectionZone?: string; capturedAt: string };
export async function getJobPhotos(shopId: string, jobId: string, token: string) { return request<JobPhoto[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/photos`, {}, token); }
export async function presignJobPhoto(shopId: string, jobId: string, token: string, input: { contentType: 'image/jpeg' | 'image/png' | 'image/webp'; photoKind: 'VEHICLE' | 'BEFORE' | 'DURING' | 'AFTER'; inspectionZone?: string }) { return request<{ uploadUrl: string; key: string; expiresIn: number }>(`/api/v1/shops/${shopId}/jobs/${jobId}/photos/presign`, { method: 'POST', body: JSON.stringify(input) }, token); }
export async function confirmJobPhoto(shopId: string, jobId: string, token: string, input: { key: string; contentType: 'image/jpeg' | 'image/png' | 'image/webp'; photoKind: 'VEHICLE' | 'BEFORE' | 'DURING' | 'AFTER'; inspectionZone?: string }) { return request<JobPhoto>(`/api/v1/shops/${shopId}/jobs/${jobId}/photos/complete`, { method: 'POST', body: JSON.stringify(input) }, token); }
export function uploadPhotoWithProgress(uploadUrl: string, uri: string, contentType: string, onProgress: (value: number) => void) { return new Promise<void>((resolve, reject) => { const xhr = new XMLHttpRequest(); xhr.open('PUT', uploadUrl); xhr.setRequestHeader('Content-Type', contentType); xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(event.loaded / event.total); }; xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Photo upload failed (${xhr.status})`)); xhr.onerror = () => reject(new Error('Photo upload failed')); xhr.send({ uri, type: contentType, name: 'pitlane-photo' } as unknown as Blob); }); }
export type JobApproval = { id: string; amount: string; method: string; note?: string; approvedAt: string; recorder?: { displayName: string } };
export async function getJobApprovals(shopId: string, jobId: string, token: string) { return request<JobApproval[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/approvals`, {}, token); }
export async function recordJobApproval(shopId: string, jobId: string, token: string, input: { amount: number; method: 'VERBAL' | 'WHATSAPP' | 'SIGNED' | 'PHONE'; note?: string }) { return request<JobApproval>(`/api/v1/shops/${shopId}/jobs/${jobId}/approvals`, { method: 'POST', body: JSON.stringify(input) }, token); }
export type Invoice = { id: string; total: string; paidAmount: string; status: string; payments: { amount: string; method: string; paidAt: string }[] };
export async function createJobInvoice(shopId: string, jobId: string, token: string) { return request<Invoice>(`/api/v1/shops/${shopId}/jobs/${jobId}/invoice`, { method: 'POST', body: JSON.stringify({}) }, token); }
export async function getJobInvoice(shopId: string, jobId: string, token: string) { return request<Invoice>(`/api/v1/shops/${shopId}/jobs/${jobId}/invoice`, {}, token); }
export async function recordJobPayment(shopId: string, jobId: string, token: string, input: { amount: number; method: 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER'; reference?: string }) { return request<{ id: string }>(`/api/v1/shops/${shopId}/jobs/${jobId}/invoice/payments`, { method: 'POST', body: JSON.stringify(input) }, token); }
export type JobEvent = { id: string; eventType: string; fromStatus?: string; toStatus?: string; createdAt: string; actor: { displayName: string } };
export type JobCommunication = { id: string; channel: string; direction: string; content: string; sentAt: string; recorder: { displayName: string } };
export async function getJobEvents(shopId: string, jobId: string, token: string) { return request<JobEvent[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/events`, {}, token); }
export async function getJobCommunications(shopId: string, jobId: string, token: string) { return request<JobCommunication[]>(`/api/v1/shops/${shopId}/jobs/${jobId}/communications`, {}, token); }
export async function logJobCommunication(shopId: string, jobId: string, token: string, input: { channel: 'WHATSAPP' | 'SMS' | 'PHONE' | 'EMAIL' | 'INTERNAL'; direction: 'OUTBOUND' | 'INBOUND'; content: string }) { return request<JobCommunication>(`/api/v1/shops/${shopId}/jobs/${jobId}/communications`, { method: 'POST', body: JSON.stringify(input) }, token); }
export type ShopDashboard = { date: string; jobsToday: number; activeJobs: number; completedToday: number; revenueToday: number; collectedToday: number; unpaidInvoices: number };
export async function getShopDashboard(shopId: string, token: string) { return request<ShopDashboard>(`/api/v1/shops/${shopId}/dashboard`, {}, token); }
