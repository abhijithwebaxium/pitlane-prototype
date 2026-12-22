import { AppIcon } from '../AppIcon';
import { DataTable } from '../workspace-ui';
import { useToastFeedback } from '../toasts';
import { AnimatedSurface, Button } from '../animated-ui';
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getDashboard, getJobs } from '../api';
import type { Job } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/dashboard')({ component: DashboardPage });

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
  useToastFeedback(error, setError);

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
  const unassignedJobs = jobs.filter(job => job.status === 'CHECKED_IN');
  const qualityJobs = jobs.filter(job => job.status === 'QUALITY_CHECK');
  const overdueJobs = jobs.filter(job => job.status === 'IN_PROGRESS' && (job as any).eta && new Date((job as any).eta) < new Date());

  if (loading && !data) {
    return (
      <div>
        <AnimatedSurface className="pageHead">
          <div className="pageHeadLeft">
            <span className="eyebrow">Shop pulse</span>
            <h1>Dashboard</h1>
          </div>
        </AnimatedSurface>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '40px 0', color: 'var(--text-muted)' }}>
          <AppIcon name="loader-circle" size={18} loading />
          <span>Loading dashboard…</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Page header */}
      <AnimatedSurface className="pageHead">
        <div className="pageHeadLeft">
          <span className="eyebrow">Shop pulse</span>
          <h1>Dashboard</h1>
          <p className="dashDate">{today}</p>
        </div>
        <div className="pageHeadRight">
          <Button className="btn-ghost btn-sm" onClick={handleRefresh} disabled={refreshing}>
            {refreshing
              ? <AppIcon name="loader-circle" size={12} loading />
              : <AppIcon name="refresh-cw" />}
            Refresh
          </Button>
        </div>
      </AnimatedSurface>



      {/* Metric cards */}
      {data && (
        <div className="metricsGrid">
          <AnimatedSurface className="metricCard metric-accent">
            <div className="metricIcon"><AppIcon name="chart-column" /></div>
            <span className="metricValue">{data.jobsToday}</span>
            <span className="metricLabel">Jobs Today</span>
          </AnimatedSurface>

          <AnimatedSurface className="metricCard metric-blue">
            <div className="metricIcon"><AppIcon name="hammer" /></div>
            <span className="metricValue">{data.activeJobs}</span>
            <span className="metricLabel">Active Jobs</span>
          </AnimatedSurface>

          <AnimatedSurface className="metricCard metric-green">
            <div className="metricIcon"><AppIcon name="shield-check" /></div>
            <span className="metricValue">{data.completedToday}</span>
            <span className="metricLabel">Completed</span>
          </AnimatedSurface>

          <AnimatedSurface className="metricCard metric-orange">
            <div className="metricIcon"><AppIcon name="credit-card" /></div>
            <span className="metricValue">₹{data.revenueToday.toLocaleString('en-IN')}</span>
            <span className="metricLabel">Invoiced Today</span>
          </AnimatedSurface>

          <AnimatedSurface className="metricCard metric-purple">
            <div className="metricIcon"><AppIcon name="repeat" /></div>
            <span className="metricValue">₹{data.collectedToday.toLocaleString('en-IN')}</span>
            <span className="metricLabel">Collected</span>
          </AnimatedSurface>

          <AnimatedSurface className="metricCard metric-red">
            <div className="metricIcon"><AppIcon name="bell" /></div>
            <span className="metricValue">{data.unpaidInvoices}</span>
            <span className="metricLabel">Unpaid Invoices</span>
          </AnimatedSurface>
        </div>
      )}

      {/* Quick actions */}
      <div className="quickActions">
        <Link to="/operations" className="quickAction">
          <div className="quickActionIcon metric-blue"><AppIcon name="hammer" /></div>
          <strong>New Job</strong>
          <span>Open the job board and check in a vehicle</span>
        </Link>
        <Link to="/crm" className="quickAction">
          <div className="quickActionIcon metric-accent"><AppIcon name="users" /></div>
          <strong>Add Customer</strong>
          <span>Register a new customer and their vehicle</span>
        </Link>
        <Link to="/bookings" className="quickAction">
          <div className="quickActionIcon metric-purple"><AppIcon name="calendar" /></div>
          <strong>New Booking</strong>
          <span>Schedule an appointment for a customer</span>
        </Link>
        <Link to="/finance" className="quickAction">
          <div className="quickActionIcon metric-orange"><AppIcon name="credit-card" /></div>
          <strong>Finance</strong>
          <span>View invoices, collect payments, run reports</span>
        </Link>
      </div>

      <AnimatedSurface className="panel">
        <div className="panelHead"><div className="panelTitle">Manager floor attention</div><Button className="btn-ghost btn-sm" onClick={handleRefresh}>Refresh</Button></div>
        <div className="metricsGrid" data-columns="3">
          <div className="metricCard metric-orange"><span className="metricValue">{unassignedJobs.length}</span><span className="metricLabel">Unassigned jobs</span></div>
          <div className="metricCard metric-purple"><span className="metricValue">{qualityJobs.length}</span><span className="metricLabel">Quality checks</span></div>
          <div className="metricCard metric-red"><span className="metricValue">{overdueJobs.length}</span><span className="metricLabel">Overdue jobs</span></div>
        </div>
        {unassignedJobs.length === 0 && qualityJobs.length === 0 && overdueJobs.length === 0
          ? <p className="muted">No floor exceptions require attention.</p>
          : <div className="jobList">{[...unassignedJobs, ...qualityJobs, ...overdueJobs].map(job => <div className="jobRow" key={`attention-${job.id}`}><div><strong>{job.vehicle?.registrationNumber ?? 'Vehicle'}</strong><span>{job.customer?.name} · {job.status === 'CHECKED_IN' ? 'Needs technician assignment' : job.status === 'QUALITY_CHECK' ? 'Waiting for quality sign-off' : 'Past estimated completion'}</span></div><Link to="/operations" className="btn btn-primary btn-sm">Open operations</Link></div>)}</div>}
      </AnimatedSurface>

      {/* Live jobs panel */}
      <AnimatedSurface className="panel">
        <div className="panelHead">
          <div className="panelTitle">
            Live Jobs
            {jobs.length > 0 && (
              <span className="badge badge-gray" style={{ fontSize: 11 }}>{jobs.length}</span>
            )}
          </div>
          <Button className="btn-ghost btn-sm" onClick={handleRefresh} disabled={refreshing}>
            {refreshing
              ? <AppIcon name="loader-circle" size={12} loading />
              : <AppIcon name="refresh-cw" />}
            Refresh
          </Button>
        </div>

        {jobs.length === 0 ? (
          <AnimatedSurface className="emptyState">
            <span className="emptyIcon"><AppIcon name="hammer" /></span>
            <p className="emptyTitle">No active jobs</p>
            <p className="emptyDesc">Jobs checked in today will appear here in real time.</p>
          </AnimatedSurface>
        ) : (
          <DataTable>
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
            </DataTable>
        )}
      </AnimatedSurface>
    </div>
  );
}
