const TOKEN_KEY = 'pitlane.web.access-token';
const REFRESH_KEY = 'pitlane.web.refresh-token';
const USER_KEY = 'pitlane.web.user';
const SHOP_KEY = 'pitlane.web.shop-id';
const SHOP_NAME_KEY = 'pitlane.web.shop-name';

export type AuthUser = {
  id: string;
  username: string;
  displayName: string;
  email?: string;
};

export type AuthMembership = {
  id: string;
  role: string;
  shop: { id: string; name: string; slug: string };
};

const storage = typeof window === 'undefined' ? null : window.sessionStorage;
export function getToken(): string | null { return storage?.getItem(TOKEN_KEY) ?? null; }
export function getRefreshToken(): string | null { return storage?.getItem(REFRESH_KEY) ?? null; }
export function setAccessToken(token: string) { storage?.setItem(TOKEN_KEY, token); }
export function getUser(): AuthUser | null {
  const raw = storage?.getItem(USER_KEY) ?? null;
  return raw ? JSON.parse(raw) : null;
}
export function getShopId(): string { return storage?.getItem(SHOP_KEY) ?? ''; }
export function setShopId(id: string) { storage?.setItem(SHOP_KEY, id); }
export function getShopName(): string { return storage?.getItem(SHOP_NAME_KEY) ?? ''; }
export function setShopName(name: string) { storage?.setItem(SHOP_NAME_KEY, name); }

export function saveSession(accessToken: string, refreshToken: string, user: AuthUser) {
  storage?.setItem(TOKEN_KEY, accessToken);
  storage?.setItem(REFRESH_KEY, refreshToken);
  storage?.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  storage?.removeItem(TOKEN_KEY); storage?.removeItem(REFRESH_KEY); storage?.removeItem(USER_KEY); storage?.removeItem(SHOP_KEY); storage?.removeItem(SHOP_NAME_KEY);
}

export function isLoggedIn(): boolean { return !!getToken(); }

export function getRole(): string {
  const raw = getToken();
  if (!raw) return '';
  try {
    const payload = JSON.parse(atob(raw.split('.')[1]));
    return payload.role ?? '';
  } catch { return ''; }
}

export function isPlatformAdmin(): boolean { return getRole() === 'PLATFORM_ADMIN'; }
