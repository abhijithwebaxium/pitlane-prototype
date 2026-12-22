import { ShopDirectoryTable, ShopStatusBadge } from '../ShopDirectoryTable';
import { AppIcon } from '../AppIcon';
import { DataTable, Metric, MetricStrip, SearchField, WorkspaceTabs } from '../workspace-ui';
import '../platform.css';
import { useToastFeedback } from '../toasts';
import { ActionMenu, ActionMenuItem } from '../ActionMenu';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
import { WorkspaceSelect } from '../WorkspaceSelect';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  listShops, getShop, createShop, updatePlatformShop as patchShop,
  getPlatformFinance, getPlatformTickets,
  getPlatformOverview, getPlatformHealth, searchPlatform, getPlatformAuditLogs, exportPlatformData, getPlatformUsers, updatePlatformUser,
  type Shop,
} from '../api';
import { isLoggedIn, isPlatformAdmin } from '../auth';

export const Route = createFileRoute('/platform')({ component: PlatformPage });

// ── Inline SVG helper ──────────────────────────────────────────────────────────

function shopHealth(s: any): 'green' | 'orange' | 'gray' {
  if ((s._count?.jobs ?? 0) > 0 || (s._count?.memberships ?? 0) > 1) return 'green';
  if ((s._count?.memberships ?? 0) === 1) return 'orange';
  return 'gray';
}

// ── Badge helpers ──────────────────────────────────────────────────────────────
function ticketStatusVariant(s: string) {
  if (s === 'OPEN')        return 'badge-blue';
  if (s === 'IN_PROGRESS') return 'badge-orange';
  if (s === 'RESOLVED')    return 'badge-green';
  return 'badge-gray';
}
function priorityVariant(p: string) {
  if (p === 'HIGH')   return 'badge-red';
  if (p === 'MEDIUM') return 'badge-orange';
  return 'badge-blue';
}

function ShopHealthSummary({ shop }: { shop: any }) {
  if (!shop) return null;
  return <AnimatedSurface className="panel" style={{ marginBottom: 16 }}><div className="panelHead"><span className="panelTitle">Shop health · {shop.name}</span><span className="muted">{shop.status}</span></div><div className="statsGrid"><div className="statCard"><span className="statLabel">Customers</span><span className="statValue">{shop._count?.customers ?? 0}</span></div><div className="statCard"><span className="statLabel">Jobs</span><span className="statValue">{shop._count?.jobs ?? 0}</span></div><div className="statCard"><span className="statLabel">Invoices</span><span className="statValue">{shop._count?.invoices ?? 0}</span></div><div className="statCard"><span className="statLabel">Staff</span><span className="statValue">{shop.memberships?.length ?? shop._count?.memberships ?? 0}</span></div></div></AnimatedSurface>;
}

// ── Dismissible alert banner ───────────────────────────────────────────────────


// ── Main page ──────────────────────────────────────────────────────────────────
function PlatformPage() {
  const navigate = useNavigate();
  const [tab, setTab]       = useState<'shops' | 'finance' | 'tickets' | 'users'>('shops');
  const [shops, setShops]   = useState<Shop[]>([]);
  const [finance, setFinance] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');
  const [notice, setNotice] = useState('');
  const [platformSearch, setPlatformSearch] = useState('');
  const [searchResults, setSearchResults] = useState<{ shops: any[]; users: any[]; tickets: any[] } | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [platformUsers, setPlatformUsers] = useState<any[]>([]);

  // Create-shop form state
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating]     = useState(false);
  const [shopName, setShopName]         = useState('');
  const [slug, setSlug]                 = useState('');
  const [ownerUsername, setOwnerUsername]       = useState('');
  const [ownerPassword, setOwnerPassword]       = useState('');
  const [ownerDisplayName, setOwnerDisplayName] = useState('');
  const [category, setCategory]         = useState('');
  const [profileShop, setProfileShop] = useState<any>(null);
  const [profileForm, setProfileForm] = useState<any>({});
  useToastFeedback(error, setError, notice, setNotice, showCreate);

  useEffect(() => {
    if (!isLoggedIn() || !isPlatformAdmin()) { navigate({ to: '/login' }); return; }
    loadAll();
  }, []);
  const attentionShops = shops.filter(shop => shopHealth(shop) !== 'green');

  const loadAll = async (showLoading = true) => {
    if (showLoading) setLoading(true); setError('');
    try {
      const [s, f, t, o, u] = await Promise.all([listShops(), getPlatformFinance(), getPlatformTickets(), getPlatformOverview(), getPlatformUsers()]);
      setShops(s); setFinance(f); setTickets(t); setOverview(o); setPlatformUsers(u);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally { if (showLoading) setLoading(false); }
  };

  const handleCreate = async () => {
    if (!shopName || !slug || !ownerUsername || !ownerPassword || !ownerDisplayName) {
      setError('All fields except Category are required.'); return;
    }
    setCreating(true); setError('');
    try {
      await createShop({ name: shopName, slug, ownerUsername, ownerPassword, ownerDisplayName, category });
      setShopName(''); setSlug(''); setOwnerUsername(''); setOwnerPassword('');
      setOwnerDisplayName(''); setCategory('');
      setShowCreate(false);
      setNotice('Shop created successfully.');
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create shop');
    } finally { setCreating(false); }
  };

  const toggleStatus = async (shop: any) => {
    setError('');
    try {
      const next = shop.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
      await patchShop(shop.id, { status: next });
      setNotice(`${shop.name} ${next === 'ACTIVE' ? 'activated' : 'suspended'}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  };
  const openProfile = async (shop: Shop) => {
    try { const detail = await getShop(shop.id); const owner = detail.memberships?.find((m: any) => m.role === 'SHOP_OWNER')?.user ?? detail.memberships?.[0]?.user; setProfileShop(detail); setProfileForm({ name: detail.name, slug: detail.slug, category: detail.category ?? '', phone: detail.phone ?? '', email: detail.email ?? '', address: detail.address ?? '', ownerUsername: owner?.username ?? '', ownerDisplayName: owner?.displayName ?? '', ownerEmail: owner?.email ?? '', ownerPassword: '' }); } catch (err) { setError(err instanceof Error ? err.message : 'Could not load shop profile'); }
  };
  const saveProfile = async () => { try {
    const { ownerPassword, ...rest } = profileForm;
    const payload = Object.fromEntries(Object.entries(rest).filter(([key, value]) => ['name', 'slug', 'ownerUsername', 'ownerDisplayName'].includes(key) || String(value).trim() !== ''));
    await patchShop(profileShop.id, { ...payload, ...(ownerPassword?.trim() ? { ownerPassword: ownerPassword.trim() } : {}) });
    setProfileShop(null); setNotice('Shop profile updated.'); await loadAll(false);
  } catch (err) { setError(err instanceof Error ? err.message : 'Could not update shop profile'); } };
  const runPlatformSearch = async () => { if (platformSearch.trim().length < 2) return; try { setSearchResults(await searchPlatform(platformSearch.trim())); } catch (err) { setError(err instanceof Error ? err.message : 'Search failed'); } };
  const showHealth = async () => { try { setHealth(await getPlatformHealth()); } catch (err) { setError(err instanceof Error ? err.message : 'Could not load health'); } };
  const showAudit = async () => { try { setAuditLogs(await getPlatformAuditLogs()); } catch (err) { setError(err instanceof Error ? err.message : 'Could not load audit log'); } };
  const downloadExport = async () => { try { const data = await exportPlatformData(); const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'pitlane-platform-export.json'; a.click(); URL.revokeObjectURL(url); setNotice('Platform export downloaded.'); } catch (err) { setError(err instanceof Error ? err.message : 'Export failed'); } };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 80 }}>
      <AppIcon name="loader-circle" size={18} loading />
      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading platform data…</span>
    </div>
  );

  return (
    <div className="platformPage">
      <ShopHealthSummary shop={profileShop} />
      {/* ── Page header ── */}
      <AnimatedSurface className="pageHead">
        <div className="pageHeadLeft">
          <span className="eyebrow">Platform Admin</span>
          <h1>Administration</h1>
        </div>
        <div className="pageHeadRight">
          <Button className="platformToolButton" onClick={() => void loadAll()}>
            <AppIcon name="refresh-cw" /> Refresh
          </Button>
          {tab === 'shops' && (
            <Button className="btn-primary platformNewShop" onClick={() => { setError(''); setShowCreate(true); }}>
              <AppIcon name="plus" /> New shop
            </Button>
          )}
        </div>
      </AnimatedSurface>

      {/* ── Tabs ── */}
      <AnimatedSurface className="platformTools" role="group" aria-label="Platform tools">
        <form className="platformSearchForm" onSubmit={event => { event.preventDefault(); void runPlatformSearch(); }}>
          <SearchField aria-label="Search shops, users, tickets" value={platformSearch} onChange={event => setPlatformSearch(event.target.value)} placeholder="Search shops, users, tickets" />
          <Button className="platformToolButton platformSearchButton" type="submit">Search</Button>
        </form>
        <div className="platformToolActions">
          <Button className="platformToolButton" onClick={showHealth}><AppIcon name="activity" /> Health</Button>
          <Button className="platformToolButton" onClick={showAudit}><AppIcon name="clipboard-list" /> Audit log</Button>
          <Button className="platformToolButton" onClick={downloadExport}><AppIcon name="download" /> Export JSON</Button>
        </div>
      </AnimatedSurface>
      {health && <AnimatedSurface className="panel" style={{ marginBottom: 20 }}><strong>Platform health: {health.status}</strong><span className="muted"> · {health.activeUsers} active users · {health.openTickets} open tickets · checked {new Date(health.checkedAt).toLocaleString()}</span></AnimatedSurface>}
      {auditLogs.length > 0 && <AnimatedSurface className="panel" style={{ marginBottom: 20 }}><div className="panelHead"><span className="panelTitle">Recent admin actions</span></div>{auditLogs.slice(0, 8).map(log => <div key={log.id} className="muted">{new Date(log.createdAt).toLocaleString()} · {log.action} · {log.user.displayName}</div>)}</AnimatedSurface>}
      {searchResults && <AnimatedSurface className="panel" style={{ marginBottom: 20 }}><div className="panelHead"><span className="panelTitle">Search results</span><Button className="btn-ghost btn-sm" onClick={() => setSearchResults(null)}>Close</Button></div><p className="muted">{searchResults.shops.length} shops · {searchResults.users.length} users · {searchResults.tickets.length} tickets</p>{searchResults.shops.map(shop => <div key={shop.id}>{shop.name} <span className="muted">({shop.slug})</span></div>)}{searchResults.users.map(user => <div key={user.id}>{user.displayName} <span className="muted">({user.username})</span></div>)}</AnimatedSurface>}
      {profileShop && <CreateModal open title="Shop profile" error={error} onClose={() => setProfileShop(null)}><div className="formSection cols-3">{[['name','Shop name'],['slug','URL slug'],['category','Category'],['phone','Phone'],['email','Shop email'],['address','Address'],['ownerUsername','Owner username'],['ownerDisplayName','Owner display name'],['ownerEmail','Owner email'],['ownerPassword','New owner password']].map(([key,label]) => <div className="field" key={key}><label>{label}</label><input type={key === 'ownerPassword' ? 'password' : 'text'} value={profileForm[key] ?? ''} onChange={e => setProfileForm({ ...profileForm, [key]: e.target.value })} /></div>)}</div><div className="formActions"><Button className="btn-primary" onClick={saveProfile}>Save changes</Button><Button className="btn-ghost" onClick={() => setProfileShop(null)}>Cancel</Button></div></CreateModal>}

      <div className="platformBento" data-activity={Boolean(overview)}>
        <MetricStrip className="platformSummary platformBentoCard" label="Shop summary">
          <Metric icon={<AppIcon name="shopping-bag" size={24} />} label="Total shops" value={shops.length} />
          <Metric label="Active shops" value={shops.filter(shop => shop.status === 'ACTIVE').length} active />
          <Metric icon={<AppIcon name="tag" size={24} />} label="Open tickets" value={tickets.filter(ticket => ticket.status === 'OPEN').length} />
        </MetricStrip>
        {overview && (
          <AnimatedSurface className="platformBentoCard platformActivity">
            <h2>Platform activity</h2>
            <MetricStrip className="platformKpis" label="Platform activity">
              <Metric icon={<AppIcon name="users" size={24} />} label="Employees" value={overview.employees} />
              <Metric icon={<AppIcon name="user" size={24} />} label="Customers" value={overview.customers} />
              <Metric icon={<AppIcon name="hammer" size={24} />} label="Jobs" value={overview.jobs} />
              <Metric icon={<AppIcon name="calendar" size={24} />} label="Bookings" value={overview.bookings} />
              <Metric icon={<AppIcon name="blocks" size={24} />} label="Products" value={overview.products} />
              <Metric icon={<AppIcon name="layers" size={24} />} label="Active subscriptions" value={overview.activeSubscriptions} />
            </MetricStrip>
          </AnimatedSurface>
        )}
        <AnimatedSurface className="platformBentoCard platformHealth">
          <div className="platformAttention">
            <div className="platformBentoHead">
              <h2>Needs attention</h2>
              <span className="badge badge-orange">{attentionShops.length}</span>
            </div>
            {attentionShops.length === 0 ? (
              <p className="muted">All shops are healthy.</p>
            ) : attentionShops.slice(0, 4).map(shop => (
              <div className="attentionRow" key={shop.id}>
                <span className={`healthDot healthDot-${shopHealth(shop)}`} aria-hidden="true" />
                <div><strong>{shop.name}</strong><span>{shop._count?.memberships === 1 ? 'Single staff member' : 'No activity yet'}</span></div>
              </div>
            ))}
          </div>
          <div className="platformHealthGuide">
            <h3>Health guide</h3>
            <ul>
              <li><span className="healthDot healthDot-green" aria-hidden="true" />Healthy activity</li>
              <li><span className="healthDot healthDot-orange" aria-hidden="true" />Needs attention</li>
              <li><span className="healthDot healthDot-gray" aria-hidden="true" />Not onboarded</li>
            </ul>
          </div>
        </AnimatedSurface>
      </div>

      <section className="platformWorkspace" aria-label="Administration workspace">
        <WorkspaceTabs label="Administration sections" value={tab} onChange={setTab}
          items={[{ value: 'shops', label: shops.length ? 'Shops (' + shops.length + ')' : 'Shops' }, { value: 'finance', label: 'Finance' }, { value: 'tickets', label: tickets.length ? 'Support (' + tickets.length + ')' : 'Support' }, { value: 'users', label: 'Users (' + platformUsers.length + ')' }]}>

        {tab === 'users' && <AnimatedSurface className="panel"><div className="panelHead"><span className="panelTitle">Platform users</span><span className="muted">Suspending a user revokes active sessions.</span></div>{platformUsers.map(user => <div key={user.id} className="jobRow"><div><strong>{user.displayName}</strong><span>{user.username} · {user.email ?? 'No email'}</span></div><Button className={user.status === 'ACTIVE' ? 'btn-danger btn-sm' : 'btn-primary btn-sm'} onClick={async () => { try { await updatePlatformUser(user.id, { status: user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }); await loadAll(); setNotice(`${user.username} updated.`); } catch (err) { setError(err instanceof Error ? err.message : 'Could not update user'); } }}>{user.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</Button></div>)}</AnimatedSurface>}
        {tab === 'shops' && (
          <>
            {/* Create shop modal */}
            <CreateModal open={showCreate} title="Create new shop" error={error} onClose={() => setShowCreate(false)} busy={creating}>

                <div className="formSection cols-3">
                  <div className="field">
                    <label htmlFor="platform-create-field-1">Shop name *</label>
                    <input id="platform-create-field-1" value={shopName} onChange={e => setShopName(e.target.value)}
                      placeholder="e.g. AutoTech Workshop" />
                  </div>
                  <div className="field">
                    <label htmlFor="platform-create-field-2">URL slug *</label>
                    <input id="platform-create-field-2" value={slug}
                      onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                      placeholder="e.g. autotech-workshop" />
                  </div>
                  <div className="field">
                    <label htmlFor="platform-create-field-3">Category</label>
                    <WorkspaceSelect id="platform-create-field-3" value={category} onValueChange={setCategory}>
                      <option value="">Select category</option>
                      <option value="Detailing">Detailing</option>
                      <option value="Mechanical">Mechanical</option>
                      <option value="Body Shop">Body Shop</option>
                      <option value="Electrical">Electrical</option>
                      <option value="Tyres & Alignment">Tyres &amp; Alignment</option>
                      <option value="Other">Other</option>
                    </WorkspaceSelect>
                  </div>
                </div>

                <div className="formSection cols-3">
                  <div className="field">
                    <label htmlFor="platform-create-field-4">Owner username *</label>
                    <input id="platform-create-field-4" value={ownerUsername} onChange={e => setOwnerUsername(e.target.value)}
                      placeholder="shopowner" autoComplete="off" />
                  </div>
                  <div className="field">
                    <label htmlFor="platform-create-field-5">Owner display name *</label>
                    <input id="platform-create-field-5" value={ownerDisplayName} onChange={e => setOwnerDisplayName(e.target.value)}
                      placeholder="Full Name" />
                  </div>
                  <div className="field">
                    <label htmlFor="platform-create-field-6">Owner password *</label>
                    <input id="platform-create-field-6" type="password" value={ownerPassword}
                      onChange={e => setOwnerPassword(e.target.value)}
                      placeholder="••••••••" autoComplete="new-password" />
                  </div>
                </div>

                <div className="formActions">
                  <Button className="btn-primary" onClick={handleCreate} disabled={creating}>
                    {creating
                      ? <><AppIcon name="loader-circle" size={14} loading /> Creating…</>
                      : <><AppIcon name="check" /> Create shop</>}
                  </Button>
                  <Button className="btn-ghost" onClick={() => setShowCreate(false)} disabled={creating}>Cancel</Button>
                </div>
              </CreateModal>


            {/* Shops table */}
            <section className="platformDirectory">
              <ShopDirectoryTable title="All shops" shops={shops}>{visibleShops => <>
                <thead>
                  <tr>
                    <th>Shop</th>
                    <th>Slug</th>
                    <th>Status</th>
                    <th>Members</th>
                    <th>Customers</th>
                    <th>Jobs</th>
                    <th className="actionCell">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {!visibleShops.length && (
                    <tr><td colSpan={7} className="shopTableEmpty">
                      {shops.length ? 'No shops match your filters.' : 'No shops yet. Create a shop to get started.'}
                    </td></tr>
                  )}
                  {visibleShops.map(s => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className={`healthDot healthDot-${shopHealth(s)}`} /><div><strong style={{ color: 'var(--text)', fontWeight: 600 }}>{s.name}</strong>
                        {s.category && (
                          <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            {s.category}
                          </span>
                        )}</div></div>
                      </td>
                      <td><code className="platformSlug">{s.slug}</code></td>
                      <td><ShopStatusBadge status={s.status} /></td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{s._count?.memberships ?? '—'}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{s._count?.customers  ?? '—'}</td>
                      <td style={{ fontVariantNumeric: 'tabular-nums' }}>{s._count?.jobs       ?? '—'}</td>
                      <td className="actionCell"><ActionMenu label={`Actions for ${s.name}`} className="btn-icon" trigger={<AppIcon name="ellipsis" />}>
                  <ActionMenuItem onSelect={() => void openProfile(s)}><AppIcon name="user" size={13} /> Edit shop profile</ActionMenuItem>
                  {s.status === 'ACTIVE'
                    ? <ActionMenuItem danger onSelect={() => toggleStatus(s)}><AppIcon name="circle-x" size={13} /> Suspend shop</ActionMenuItem>
                    : <ActionMenuItem onSelect={() => toggleStatus(s)}><AppIcon name="check" size={13} /> Activate shop</ActionMenuItem>}
                </ActionMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>}</ShopDirectoryTable>
            </section>
          </>
        )}

        {/* ══ Finance tab ════════════════════════════════════════════════════════ */}
        {tab === 'finance' && (
          finance ? (
            <>
              <div className="metricsGrid" data-columns="5">
                <AnimatedSurface className="metricCard metric-accent">
                  <div className="metricIcon"><AppIcon name="shopping-bag" size={16} /></div>
                  <span className="metricValue">{finance.shopCount}</span>
                  <span className="metricLabel">Total shops</span>
                </AnimatedSurface>
                <AnimatedSurface className="metricCard metric-green">
                  <div className="metricIcon"><AppIcon name="shield-check" size={16} /></div>
                  <span className="metricValue">{finance.activeShops}</span>
                  <span className="metricLabel">Active shops</span>
                </AnimatedSurface>
                <AnimatedSurface className="metricCard metric-blue">
                  <div className="metricIcon"><AppIcon name="wallet" size={16} /></div>
                  <span className="metricValue">
                    ₹{finance.totalRevenue >= 1000
                      ? `${(finance.totalRevenue / 1000).toFixed(1)}k`
                      : finance.totalRevenue.toLocaleString('en-IN')}
                  </span>
                  <span className="metricLabel">Platform revenue</span>
                </AnimatedSurface>
                <AnimatedSurface className="metricCard metric-orange">
                  <div className="metricIcon"><AppIcon name="credit-card" size={16} /></div>
                  <span className="metricValue">
                    ₹{finance.totalCollected >= 1000
                      ? `${(finance.totalCollected / 1000).toFixed(1)}k`
                      : finance.totalCollected.toLocaleString('en-IN')}
                  </span>
                  <span className="metricLabel">Total collected</span>
                </AnimatedSurface>
                {(() => { const outstanding = (finance.totalRevenue ?? 0) - (finance.totalCollected ?? 0); return <AnimatedSurface className={`metricCard ${outstanding > 0 ? 'metric-red' : 'metric-green'}`}><div className="metricIcon"><AppIcon name={outstanding > 0 ? 'wallet' : 'check'} size={16} /></div><span className="metricValue">₹{outstanding >= 1000 ? `${(outstanding / 1000).toFixed(1)}k` : outstanding.toLocaleString('en-IN')}</span><span className="metricLabel">Outstanding</span></AnimatedSurface>; })()}
              </div>

              <AnimatedSurface className="panel">
                <div className="panelHead">
                  <span className="panelTitle">Detailed breakdown</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--s8)' }}>
                  <div>
                    <span style={{ display: 'block', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>
                      Total Revenue
                    </span>
                    <span style={{ display: 'block', fontSize: 32, fontWeight: 800, color: 'var(--blue)', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
                      ₹{finance.totalRevenue.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span style={{ display: 'block', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>
                      Total Collected
                    </span>
                    <span style={{ display: 'block', fontSize: 32, fontWeight: 800, color: 'var(--orange)', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
                      ₹{finance.totalCollected.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </AnimatedSurface>
            </>
          ) : (
            <AnimatedSurface className="emptyState">
              <span className="emptyIcon"><AppIcon name="chart-column" /></span>
              <p className="emptyTitle">Finance data unavailable</p>
              <p className="emptyDesc">Could not load platform finance summary. Try refreshing.</p>
            </AnimatedSurface>
          )
        )}

        {/* ══ Support tickets tab ════════════════════════════════════════════════ */}
        {tab === 'tickets' && (
          <AnimatedSurface className="panel">
            <div className="panelHead">
              <span className="panelTitle"><AppIcon name="message-circle" size={14} /> Support tickets</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{tickets.length} total</span>
            </div>

            {tickets.length === 0 ? (
              <AnimatedSurface className="emptyState">
                <span className="emptyIcon"><AppIcon name="tag" /></span>
                <p className="emptyTitle">No support tickets</p>
                <p className="emptyDesc">Support requests raised by shops will appear here.</p>
              </AnimatedSurface>
            ) : (
              <DataTable>
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Shop</th>
                      <th>Status</th>
                      <th>Priority</th>
                      <th>Raised by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((t: any) => (
                      <tr key={t.id}>
                        <td><span style={{ color: 'var(--text)', fontWeight: 500 }}>{t.subject}</span></td>
                        <td>{t.shop?.name ?? '—'}</td>
                        <td><span className={`badge ${ticketStatusVariant(t.status)}`}>{t.status}</span></td>
                        <td><span className={`badge ${priorityVariant(t.priority)}`}>{t.priority}</span></td>
                        <td>{t.createdBy?.displayName ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
            )}
          </AnimatedSurface>
        )}
        </WorkspaceTabs>
      </section>
    </div>
  );
}
