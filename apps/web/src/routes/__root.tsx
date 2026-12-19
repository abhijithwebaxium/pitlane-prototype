import { createRootRoute, Link, Outlet, useNavigate, useLocation } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import '../styles.css';
import { getUser, getRole, clearSession, getRefreshToken, getShopId, getShopName, isLoggedIn } from '../auth';
import { logout as apiLogout, getUnreadCount } from '../api';

export const Route = createRootRoute({ component: Root });

// ── SVG Icon component ───────────────────────────────────────────────────────
const PATHS: Record<string, string> = {
  home:       "M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25",
  wrench:     "M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z",
  calendar:   "M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5m-9-6h.008v.008H12v-.008zM12 15h.008v.008H12V15zm0 2.25h.008v.008H12v-.008zM9.75 15h.008v.008H9.75V15zm0 2.25h.008v.008H9.75v-.008zM7.5 15h.008v.008H7.5V15zm0 2.25h.008v.008H7.5v-.008zm6.75-4.5h.008v.008h-.008v-.008zm0 2.25h.008v.008h-.008V15zm0 2.25h.008v.008h-.008v-.008zm2.25-4.5h.008v.008H16.5v-.008zm0 2.25h.008v.008H16.5V15z",
  users:      "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z",
  creditcard: "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z",
  cube:       "M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9",
  truck:      "M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12",
  chat:       "M2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z",
  repeat:     "M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 00-3.7-3.7 48.678 48.678 0 00-7.324 0 4.006 4.006 0 00-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3l-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 003.7 3.7 48.656 48.656 0 007.324 0 4.006 4.006 0 003.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3l-3 3",
  bell:       "M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0",
  shield:     "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
  logout:     "M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75",
  chart:      "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z",
};

function Icon({ name }: { name: string }) {
  const d = PATHS[name] ?? '';
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

// ── Nav item helper ──────────────────────────────────────────────────────────
function NavLink({
  to,
  icon,
  label,
  badge,
  pathname,
}: {
  to: string;
  icon: string;
  label: string;
  badge?: number;
  pathname: string;
}) {
  const isActive = pathname === to || (to !== '/' && pathname.startsWith(to));
  return (
    <Link to={to} className={`navItem${isActive ? ' active' : ''}`}>
      <Icon name={icon} />
      <span>{label}</span>
      {badge != null && badge > 0 && <span className="navBadge">{badge > 99 ? '99+' : badge}</span>}
    </Link>
  );
}

// ── Root component ───────────────────────────────────────────────────────────
function Root() {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;

  const user = getUser();
  const role = getRole();
  const shopId = getShopId();
  const isPlatformAdmin = role === 'PLATFORM_ADMIN';
  const isShopUser = !!shopId && !isPlatformAdmin;
  const loggedIn = isLoggedIn();

  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!loggedIn) return;
    getUnreadCount()
      .then(res => setUnreadCount(res.count))
      .catch(() => {});
  }, [loggedIn, pathname]);

  const handleLogout = async () => {
    const refresh = getRefreshToken();
    if (refresh) await apiLogout(refresh).catch(() => {});
    clearSession();
    navigate({ to: '/login' });
  };

  const initials = user?.displayName
    ? user.displayName.slice(0, 2).toUpperCase()
    : '??';

  const roleLabel = isPlatformAdmin ? 'Platform Admin' : role || 'Member';

  const shopName = getShopName() || (shopId ? `Shop ···${shopId.slice(-4)}` : '');

  return (
    <div className="appShell">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebarLogo">
          <div className="logoMark">PL</div>
          <span className="logoText">Pitlane</span>
        </div>

        {/* Shop chip */}
        {isShopUser && shopId && (
          <div className="shopChip">
            <span className="shopChipDot" />
            <span className="shopChipName">{shopName}</span>
          </div>
        )}

        {/* Nav */}
        <nav className="sidebarNav">
          {!loggedIn && (
            <div className="navSection">
              <NavLink to="/login" icon="shield" label="Sign in" pathname={pathname} />
            </div>
          )}

          {isShopUser && (
            <div className="navSection">
              <span className="navSectionLabel">Main</span>
              <NavLink to="/dashboard"     icon="chart"      label="Dashboard"     pathname={pathname} />
              <NavLink to="/operations"    icon="wrench"     label="Operations"    pathname={pathname} />
              <NavLink to="/bookings"      icon="calendar"   label="Bookings"      pathname={pathname} />
              <NavLink to="/crm"           icon="users"      label="CRM"           pathname={pathname} />
              <NavLink to="/finance"       icon="creditcard" label="Finance"       pathname={pathname} />
              <NavLink to="/inventory"     icon="cube"       label="Inventory"     pathname={pathname} />
              <NavLink to="/procurement"   icon="truck"      label="Procurement"   pathname={pathname} />
              <NavLink to="/tickets"       icon="chat"       label="Support"       pathname={pathname} />
              <NavLink to="/subscriptions" icon="repeat"     label="Subscriptions" pathname={pathname} />
              <NavLink
                to="/notifications"
                icon="bell"
                label="Notifications"
                badge={unreadCount}
                pathname={pathname}
              />
            </div>
          )}

          {isPlatformAdmin && (
            <div className="navSection">
              <span className="navSectionLabel">Platform</span>
              <NavLink to="/platform" icon="shield" label="Platform"  pathname={pathname} />
              <NavLink to="/shops"    icon="home"   label="Shops"     pathname={pathname} />
              <NavLink
                to="/notifications"
                icon="bell"
                label="Notifications"
                badge={unreadCount}
                pathname={pathname}
              />
            </div>
          )}
        </nav>

        {/* Bottom user card */}
        <div className="sidebarBottom">
          {user ? (
            <div className="userCard">
              <div className="userAvatar">{initials}</div>
              <div className="userInfo">
                <span className="userName">{user.displayName}</span>
                <span className="userRole">{roleLabel}</span>
              </div>
              <button className="signOutBtn" onClick={handleLogout} title="Sign out">
                <Icon name="logout" />
              </button>
            </div>
          ) : (
            <div className="userCard">
              <div className="userAvatar">?</div>
            </div>
          )}
        </div>
      </aside>

      {/* ── Main content ── */}
      <main className="mainContent">
        <div className="pageWrapper">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
