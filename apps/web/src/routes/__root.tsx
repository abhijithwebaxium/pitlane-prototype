import { AppIcon, type AppIconName } from '../AppIcon';
import { AnimateIcon } from '@animate-ui/react/icons';
import { Button } from '../animated-ui';
import { createRootRoute, Link, Outlet, useNavigate, useLocation } from '@tanstack/react-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useAnimate, useReducedMotion } from 'motion/react';
import '../styles.css';
import '../appearance.css';
import '../workspace.css';
import { getUser, getRole, clearSession, getRefreshToken, getShopId, getShopName, isLoggedIn } from '../auth';
import { logout as apiLogout, getUnreadCount } from '../api';

export const Route = createRootRoute({ component: Root });

// ── Nav item helper ──────────────────────────────────────────────────────────
function NavLink({
  to,
  icon,
  label,
  badge,
  pathname,
}: {
  to: string;
  icon: AppIconName;
  label: string;
  badge?: number;
  pathname: string;
}) {
  const isActive = pathname === to || (to !== '/' && pathname.startsWith(to));
  return (
    <AnimateIcon asChild animateOnHover animateOnTap>
      <Link to={to} className={`navItem${isActive ? ' active' : ''}`} aria-label={label} aria-current={isActive ? 'page' : undefined}>
        <AppIcon name={icon} />
        <span>{label}</span>
        {badge != null && badge > 0 && <span className="navBadge">{badge > 99 ? '99+' : badge}</span>}
      </Link>
    </AnimateIcon>
  );
}

// ── Root component ───────────────────────────────────────────────────────────
function Root() {
  const navigate = useNavigate();
  const location = useLocation();
  const pathname = location.pathname;
  const [pageScope, animatePage] = useAnimate<HTMLDivElement>();
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    if (reduceMotion) return;
    const page = pageScope.current;
    const animation = animatePage(page, { opacity: [0.78, 1] }, { duration: 0.18, ease: 'easeOut' });
    return () => {
      animation.stop();
      page.style.removeProperty('opacity');
    };
  }, [animatePage, pageScope, pathname, reduceMotion]);

  const user = getUser();
  const role = getRole();
  const shopId = getShopId();
  const isPlatformAdmin = role === 'PLATFORM_ADMIN';
  const isShopUser = !!shopId && !isPlatformAdmin;
  const loggedIn = isLoggedIn();

  const [unreadCount, setUnreadCount] = useState(0);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);

  useEffect(() => {
    if (!loggedIn) return;
    getUnreadCount()
      .then(res => setUnreadCount(res.count))
      .catch(() => {});
  }, [loggedIn, pathname]);
  useEffect(() => { const offlineHandler = () => setOffline(true); const onlineHandler = () => setOffline(false); window.addEventListener('offline', offlineHandler); window.addEventListener('online', onlineHandler); return () => { window.removeEventListener('offline', offlineHandler); window.removeEventListener('online', onlineHandler); }; }, []);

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
  const canFinance = ['SHOP_OWNER', 'MANAGER', 'FINANCE'].includes(role);
  const canManage = ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK'].includes(role);
  const canOperate = ['SHOP_OWNER', 'MANAGER', 'FRONT_DESK', 'TECHNICIAN'].includes(role);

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
              <NavLink to="/login" icon="shield-check" label="Sign in" pathname={pathname} />
            </div>
          )}

          {isShopUser && (
            <div className="navSection">
              <span className="navSectionLabel">Main</span>
              <NavLink to="/dashboard"     icon="chart-column"      label="Dashboard"     pathname={pathname} />
              {canOperate && <NavLink to="/operations" icon="hammer" label="Operations" pathname={pathname} />}
              {canManage && <NavLink to="/bookings" icon="calendar" label="Bookings" pathname={pathname} />}
              {canManage && <NavLink to="/crm" icon="users" label="CRM" pathname={pathname} />}
              {canFinance && <NavLink to="/finance" icon="credit-card" label="Finance" pathname={pathname} />}
              {canManage && <NavLink to="/inventory" icon="blocks" label="Inventory" pathname={pathname} />}
              {canManage && <NavLink to="/procurement" icon="forklift" label="Procurement" pathname={pathname} />}
              <NavLink to="/tickets"       icon="message-circle"       label="Support"       pathname={pathname} />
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
              <NavLink to="/platform" icon="shield-check" label="Platform"  pathname={pathname} />
              <NavLink to="/shops"    icon="house"   label="Shops"     pathname={pathname} />
              <NavLink
                to="/notifications"
                icon="bell"
                label="Notifications"
                badge={unreadCount}
                pathname={pathname}
              />
            </div>
          )}
          {loggedIn && (
            <div className="navSection">
              <NavLink to="/settings" icon="settings" label="Settings" pathname={pathname} />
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
              <Button className="signOutBtn" onClick={handleLogout} title="Sign out">
                <AppIcon name="log-out" />
              </Button>
            </div>
          ) : (
            <div className="userCard">
              <div className="userAvatar">?</div>
            </div>
          )}
        </div>
      </aside>
      {loggedIn && pathname !== '/settings' && <Link to="/settings" className="btn mobileSettingsLink">Settings</Link>}

      {/* ── Main content ── */}
      <main className="mainContent">
        {offline && <div role="status" className="panel" style={{ margin: '12px 20px 0', color: 'var(--text-muted)' }}>You are offline. Saved drafts will remain available and can be submitted when you reconnect.</div>}
        <div className="pageWrapper" ref={pageScope}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}
