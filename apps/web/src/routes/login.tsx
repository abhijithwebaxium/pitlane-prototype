import { AppIcon } from '../AppIcon';
import { useToastFeedback } from '../toasts';
import { Button } from '../animated-ui';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { Effect } from '@animate-ui/react/primitives/effects/effect';
import { useState } from 'react';
import { login as apiLogin } from '../api';
import { saveSession, setShopId, setShopName } from '../auth';

export const Route = createFileRoute('/login')({ component: LoginPage });

function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useToastFeedback(error, setError);

  const handleLogin = async () => {
    if (!username || !password) {
      setError('Please enter your username and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await apiLogin(username, password);
      saveSession(result.accessToken, result.refreshToken, result.user);
      if (result.membership?.shop) {
        setShopId(result.membership.shop.id);
        setShopName(result.membership.shop.name ?? '');
      }
      const role = result.membership?.role ?? 'PLATFORM_ADMIN';
      if (role === 'PLATFORM_ADMIN') {
        navigate({ to: '/platform' });
      } else {
        navigate({ to: '/dashboard' });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleLogin();
  };

  return (
    <div className="loginShell">
      {/* ── Left brand panel ── */}
      <div className="loginBrand">
        <Effect className="loginBrandTop" fade={{ initialOpacity: 0.6 }} slide={{ direction: 'up', offset: 12 }}>
          {/* Logo */}
          <div className="loginLogoRow">
            <div className="logoMark">PL</div>
            <span className="logoText">Pitlane</span>
          </div>

          <h1 className="loginBrandHeadline">
            Run your workshop<br />with <span>clarity.</span>
          </h1>
          <p className="loginBrandDesc">
            Pitlane gives your team one unified platform to manage jobs, customers, finance, and growth.
          </p>

          <ul className="loginFeatureList">
            <li>Live job board &amp; technician queues</li>
            <li>Invoicing, payments &amp; finance reports</li>
            <li>CRM with lead tracking &amp; quotes</li>
            <li>Inventory, procurement &amp; subscriptions</li>
          </ul>
        </Effect>

        <div className="loginBrandBottom">
          <span className="loginCopyright">&copy; 2026 Pitlane</span>
        </div>
      </div>

      {/* ── Right form panel ── */}
      <div className="loginForm">
        <div className="loginFormInner">
          <h2>Welcome back</h2>
          <p>Sign in to your shop account</p>



          <div className="loginField">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              onKeyDown={onKey}
              autoFocus
              autoComplete="username"
              placeholder="Enter your username"
              disabled={loading}
            />
          </div>

          <div className="loginField">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={onKey}
              autoComplete="current-password"
              placeholder="Enter your password"
              disabled={loading}
            />
          </div>

          <Button
            className="btn-primary btn-full"
            style={{ marginTop: '8px', padding: '11px 20px', fontSize: '14px' }}
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <>
                <AppIcon name="loader-circle" size={14} loading />
                Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </Button>
          <Link to="/settings" className="loginSettingsLink">Settings</Link>
        </div>
      </div>
    </div>
  );
}
