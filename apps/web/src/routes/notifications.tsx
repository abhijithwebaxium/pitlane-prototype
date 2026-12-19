import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getNotifications, markNotificationRead, markAllRead, deleteNotification, clearNotifications } from '../api';
import { isLoggedIn } from '../auth';

export const Route = createFileRoute('/notifications')({ component: NotificationsPage });

function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    load();
  }, [unreadOnly]);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const r = await getNotifications(unreadOnly ? { unreadOnly: 'true' } : {});
      setNotifications(r.data); setTotal(r.total); setUnreadCount(r.unreadCount);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const markRead = (id: string) => run(() => markNotificationRead(id), '');
  const del = (id: string) => run(() => deleteNotification(id), 'Notification deleted');
  const readAll = () => run(() => markAllRead(), 'All marked as read');
  const clearAll = () => {
    if (window.confirm('Clear all notifications?')) run(() => clearNotifications(), 'All notifications cleared');
  };

  if (loading) return <section className="page"><p className="muted loading">Loading notifications…</p></section>;

  return (
    <section className="page">
      <div className="pageHeader">
        <div><p className="eyebrow">Notifications</p><h1>Inbox {unreadCount > 0 && <span className="badge badge-orange">{unreadCount} unread</span>}</h1></div>
        <div className="headerActions">
          <label className="toggle"><input type="checkbox" checked={unreadOnly} onChange={e => setUnreadOnly(e.target.checked)} /> Unread only</label>
          <button onClick={readAll}>Mark all read</button>
          <button onClick={clearAll}>Clear all</button>
          <button onClick={load}>↺</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="success">{notice}</p>}
      {notifications.length === 0 && <div className="panel"><p className="muted empty">{unreadOnly ? 'No unread notifications.' : 'No notifications.'}</p></div>}
      <div className="notificationList">
        {notifications.map(n => (
          <div key={n.id} className={`notificationItem ${!n.isRead ? 'unread' : ''}`}>
            <div className="notificationContent" onClick={() => !n.isRead && markRead(n.id)}>
              <div className="notificationTitle">{n.title}</div>
              <div className="notificationBody">{n.body}</div>
              <div className="notificationMeta">
                <span className="notificationTime">{new Date(n.createdAt).toLocaleString()}</span>
                {n.linkType && <span className="notificationLink">→ {n.linkType}</span>}
              </div>
            </div>
            <button className="iconBtn" onClick={() => del(n.id)} title="Delete">✕</button>
          </div>
        ))}
      </div>
      {total > notifications.length && <p className="muted">Showing {notifications.length} of {total}</p>}
    </section>
  );
}
