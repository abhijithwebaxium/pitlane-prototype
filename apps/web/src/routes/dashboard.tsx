import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getDashboard, getJobs } from '../api';
import type { Job } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/dashboard')({ component: DashboardPage });

// ── Minimal SVG icon ─────────────────────────────────────────────────────────
function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" width={16} height={16}>
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  chart:      "M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z",
  wrench:     "M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z",
  shield:     "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
  creditcard: "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z",
  repeat:     "M19.5 12c0-1.232-.046-2.453-.138-3.662a4.006 4.006 0 00-3.7-3.7 48.678 48.678 0 00-7.324 0 4.006 4.006 0 00-3.7 3.7c-.017.22-.032.441-.046.662M19.5 12l3-3m-3 3l-3-3m-12 3c0 1.232.046 2.453.138 3.662a4.006 4.006 0 003.7 3.7 48.656 48.656 0 007.324 0 4.006 4.006 0 003.7-3.7c.017-.22.032-.441.046-.662M4.5 12l3 3m-3-3l-3 3",
  bell:       "M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0",
  refresh:    "M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99",
  users:      "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z",
  calendar:   "M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5",
  cube:       "M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9",
};

// ── Status → badge color ─────────────────────────────────────────────────────
function statusBadge(status: string) {
  const map: Record<string, string> = {
    CHECKED_IN:          'badge-blue',
    ASSIGNED:            'badge-orange',
    IN_PROGRESS:         'badge-orange',
    QUALITY_CHECK:       'badge-purple',
    READY_FOR_HANDOVER:  'badge-teal',
    COMPLETED:           'badge-green',
    CANCELLED:           'badge-gray',
  };
  return map[status] ?? 'badge-gray';
}

function statusLabel(status: string) {
  return status.replace(/_/g, ' ');
}

// ── Component ────────────────────────────────────────────────────────────────
function DashboardPage() {
  const navigate = useNavigate();
  const shopId = getShopId();
  const loggedIn = isLoggedIn();

  type DashData = Awaited<ReturnType<typeof getDashboard>>;
  const [data, setData] = useState<DashData | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!loggedIn) { navigate({ to: '/login' }); return; }
    if (!shopId)   { navigate({ to: '/shops' }); return; }
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [dash, jobRes] = await Promise.all([
        getDashboard(shopId),
        getJobs(shopId, { page: '1', limit: '8' }),
      ]);
      setData(dash);
      setJobs(jobRes.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  if (loading && !data) {
    return (
      <div>
        <div className="pageHead">
          <div className="pageHeadLeft">
            <span className="eyebrow">Shop pulse</span>
            <h1>Dashboard</h1>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '40px 0', color: 'var(--text-muted)' }}>
          <span className="spinner" />
          <span>Loading dashboard…</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <div className="pageHead">
        <div className="pageHeadLeft">
          <span className="eyebrow">Shop pulse</span>
          <h1>Dashboard</h1>
          <p className="dashDate">{today}</p>
        </div>
        <div className="pageHeadRight">
          <button className="btn-ghost btn-sm" onClick={handleRefresh} disabled={refreshing}>
            {refreshing
              ? <span className="spinner" style={{ width: 12, height: 12, borderWidth: 1.5 }} />
              : <Icon d={ICONS.refresh} />}
            Refresh
          </button>
        </div>
      </div>

      {error && <p className="error" style={{ marginBottom: 16 }}>{error}</p>}

      {/* Metric cards */}
      {data && (
        <div className="metricsGrid">
          <div className="metricCard metric-accent">
            <div className="metricIcon"><Icon d={ICONS.chart} /></div>
            <span className="metricValue">{data.jobsToday}</span>
            <span className="metricLabel">Jobs Today</span>
          </div>

          <div className="metricCard metric-blue">
            <div className="metricIcon"><Icon d={ICONS.wrench} /></div>
            <span className="metricValue">{data.activeJobs}</span>
            <span className="metricLabel">Active Jobs</span>
          </div>

          <div className="metricCard metric-green">
            <div className="metricIcon"><Icon d={ICONS.shield} /></div>
            <span className="metricValue">{data.completedToday}</span>
            <span className="metricLabel">Completed</span>
          </div>

          <div className="metricCard metric-orange">
            <div className="metricIcon"><Icon d={ICONS.creditcard} /></div>
            <span className="metricValue">₹{data.revenueToday.toLocaleString('en-IN')}</span>
            <span className="metricLabel">Invoiced Today</span>
          </div>

          <div className="metricCard metric-purple">
            <div className="metricIcon"><Icon d={ICONS.repeat} /></div>
            <span className="metricValue">₹{data.collectedToday.toLocaleString('en-IN')}</span>
            <span className="metricLabel">Collected</span>
          </div>

          <div className="metricCard metric-red">
            <div className="metricIcon"><Icon d={ICONS.bell} /></div>
            <span className="metricValue">{data.unpaidInvoices}</span>
            <span className="metricLabel">Unpaid Invoices</span>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="quickActions">
        <Link to="/operations" className="quickAction">
          <div className="quickActionIcon metric-blue"><Icon d={ICONS.wrench} /></div>
          <strong>New Job</strong>
          <span>Open the job board and check in a vehicle</span>
        </Link>
        <Link to="/crm" className="quickAction">
          <div className="quickActionIcon metric-accent"><Icon d={ICONS.users} /></div>
          <strong>Add Customer</strong>
          <span>Register a new customer and their vehicle</span>
        </Link>
        <Link to="/bookings" className="quickAction">
          <div className="quickActionIcon metric-purple"><Icon d={ICONS.calendar} /></div>
          <strong>New Booking</strong>
          <span>Schedule an appointment for a customer</span>
        </Link>
        <Link to="/finance" className="quickAction">
          <div className="quickActionIcon metric-orange"><Icon d={ICONS.creditcard} /></div>
          <strong>Finance</strong>
          <span>View invoices, collect payments, run reports</span>
        </Link>
      </div>

      {/* Live jobs panel */}
      <div className="panel">
        <div className="panelHead">
          <div className="panelTitle">
            Live Jobs
            {jobs.length > 0 && (
              <span className="badge badge-gray" style={{ fontSize: 11 }}>{jobs.length}</span>
            )}
          </div>
          <button className="btn-ghost btn-sm" onClick={handleRefresh} disabled={refreshing}>
            {refreshing
              ? <span className="spinner" style={{ width: 12, height: 12, borderWidth: 1.5 }} />
              : <Icon d={ICONS.refresh} />}
            Refresh
          </button>
        </div>

        {jobs.length === 0 ? (
          <div className="emptyState">
            <span className="emptyIcon">🔧</span>
            <p className="emptyTitle">No active jobs</p>
            <p className="emptyDesc">Jobs checked in today will appear here in real time.</p>
          </div>
        ) : (
          <div className="tableWrap">
            <table className="dt">
              <thead>
                <tr>
                  <th>Registration</th>
                  <th>Customer</th>
                  <th>Services</th>
                  <th>Status</th>
                  <th>Dept</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map(job => (
                  <tr key={job.id}>
                    <td>
                      <code>{job.vehicle?.registrationNumber ?? '—'}</code>
                    </td>
                    <td style={{ color: 'var(--text)' }}>
                      {job.customer?.name ?? '—'}
                      {job.vehicle?.make && (
                        <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          {job.vehicle.make} {job.vehicle.model}
                        </span>
                      )}
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12.5, maxWidth: 220 }}>
                      {job.services?.length
                        ? job.services.map(s => s.serviceNameSnapshot).join(', ')
                        : '—'}
                    </td>
                    <td>
                      <span className={`badge ${statusBadge(job.status)}`}>
                        {statusLabel(job.status)}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12.5 }}>
                      {job.department?.name ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
