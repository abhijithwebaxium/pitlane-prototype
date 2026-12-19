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

export function getToken(): string | null { return localStorage.getItem(TOKEN_KEY); }
export function getRefreshToken(): string | null { return localStorage.getItem(REFRESH_KEY); }
export function getUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}
export function getShopId(): string { return localStorage.getItem(SHOP_KEY) ?? ''; }
export function setShopId(id: string) { localStorage.setItem(SHOP_KEY, id); }
export function getShopName(): string { return localStorage.getItem(SHOP_NAME_KEY) ?? ''; }
export function setShopName(name: string) { localStorage.setItem(SHOP_NAME_KEY, name); }

export function saveSession(accessToken: string, refreshToken: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(SHOP_NAME_KEY);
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
