import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { isLoggedIn, getShopId, getRole } from '../auth';

export const Route = createFileRoute('/')({ component: IndexPage });

function IndexPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const loggedIn = isLoggedIn();
    if (!loggedIn) {
      navigate({ to: '/login' });
      return;
    }
    const role = getRole();
    const shopId = getShopId();
    if (role === 'PLATFORM_ADMIN') {
      navigate({ to: '/platform' });
    } else if (shopId) {
      navigate({ to: '/dashboard' });
    } else {
      navigate({ to: '/shops' });
    }
  }, []);

  return null;
}
