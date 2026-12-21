import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import {
  listShops, createShop, updatePlatformShop as patchShop,
  getPlatformFinance, getPlatformTickets,
  getPlatformOverview, getPlatformHealth, searchPlatform, getPlatformAuditLogs, exportPlatformData, getPlatformUsers, updatePlatformUser,
} from '../api';
import { isLoggedIn, isPlatformAdmin } from '../auth';

export const Route = createFileRoute('/platform')({ component: PlatformPage });

// ── Inline SVG helper ──────────────────────────────────────────────────────────
function Ico({ d, size = 15 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" style={{ width: size, height: size, flexShrink: 0 }}>
      <path d={d} />
    </svg>
  );
}

const P = {
  shop:     "M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349m-16.5 11.65V9.35m0 0a3.001 3.001 0 003.75-.615A2.993 2.993 0 009.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 002.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 003.75.614m-16.5 0a3.004 3.004 0 01-.621-4.72L4.318 3.44A1.5 1.5 0 015.378 3h13.243a1.5 1.5 0 011.06.44l1.19 1.189a3 3 0 01-.621 4.72m-13.5 8.65h3.75a.75.75 0 00.75-.75V13.5a.75.75 0 00-.75-.75H6.75a.75.75 0 00-.75.75v3.75c0 .415.336.75.75.75z",
  plus:     "M12 4.5v15m7.5-7.5h-15",
  refresh:  "M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99",
  check:    "M4.5 12.75l6 6 9-13.5",
  ban:      "M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636",
  currency: "M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  card:     "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z",
  shield:   "M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z",
  chat:     "M2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 011.037-.443 48.282 48.282 0 005.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z",
  dots:     "M6.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0zM12.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0zM18.75 12a.75.75 0 11-1.5 0 .75.75 0 011.5 0z",
};
function shopHealth(s: any): 'green' | 'orange' | 'gray' {
  if ((s._count?.jobs ?? 0) > 0 || (s._count?.memberships ?? 0) > 1) return 'green';
  if ((s._count?.memberships ?? 0) === 1) return 'orange';
  return 'gray';
}

// ── Badge helpers ──────────────────────────────────────────────────────────────
function shopStatusVariant(s: string) {
  if (s === 'ACTIVE')    return 'badge-active';
  if (s === 'SUSPENDED') return 'badge-suspended';
  if (s === 'DRAFT')     return 'badge-draft';
  return 'badge-gray';
}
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

// ── Dismissible alert banner ───────────────────────────────────────────────────
function Alert({ type, msg, onDismiss }: { type: 'err' | 'ok'; msg: string; onDismiss: () => void }) {
  const isErr = type === 'err';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: 'var(--s4)', padding: '10px 16px', borderRadius: 'var(--r)',
      marginBottom: 20,
      background: isErr ? 'var(--red-bg)' : 'var(--green-bg)',
      border: `1px solid ${isErr ? 'rgba(248,113,113,0.2)' : 'rgba(74,222,128,0.2)'}`,
      color: isErr ? 'var(--red)' : 'var(--green)',
      fontSize: 13, fontWeight: 600,
    }}>
      <span>{msg}</span>
      <button onClick={onDismiss} style={{
        background: 'transparent', border: 'none', color: 'inherit',
        fontSize: 18, lineHeight: 1, cursor: 'pointer', padding: '0 4px', opacity: 0.7,
      }}>×</button>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
function PlatformPage() {
  const navigate = useNavigate();
  const [tab, setTab]       = useState<'shops' | 'finance' | 'tickets' | 'users'>('shops');
  const [shops, setShops]   = useState<any[]>([]);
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [shopSearch, setShopSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [sortKey, setSortKey] = useState<'name' | 'jobs' | 'members'>('name');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    if (!isLoggedIn() || !isPlatformAdmin()) { navigate({ to: '/login' }); return; }
    loadAll();
  }, []);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (!(e.target as Element).closest('.rowMenu')) setOpenMenuId(null); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  const filteredShops = useMemo(() => shops.filter(s => {
    const q = shopSearch.toLowerCase();
    return (!q || s.name.toLowerCase().includes(q) || s.slug.includes(q)) && (statusFilter === 'ALL' || s.status === statusFilter);
  }).sort((a, b) => sortKey === 'name' ? a.name.localeCompare(b.name) : (b._count?.[sortKey] ?? 0) - (a._count?.[sortKey] ?? 0)), [shops, shopSearch, statusFilter, sortKey]);
  const visibleShops = filteredShops.slice((page - 1) * pageSize, page * pageSize);
  const pageCount = Math.max(1, Math.ceil(filteredShops.length / pageSize));

  const loadAll = async () => {
    setLoading(true); setError('');
    try {
      const [s, f, t, o, u] = await Promise.all([listShops(), getPlatformFinance(), getPlatformTickets(), getPlatformOverview(), getPlatformUsers()]);
      setShops(s); setFinance(f); setTickets(t); setOverview(o); setPlatformUsers(u);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally { setLoading(false); }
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
      await loadAll();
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
  const runPlatformSearch = async () => { if (platformSearch.trim().length < 2) return; try { setSearchResults(await searchPlatform(platformSearch.trim())); } catch (err) { setError(err instanceof Error ? err.message : 'Search failed'); } };
  const showHealth = async () => { try { setHealth(await getPlatformHealth()); } catch (err) { setError(err instanceof Error ? err.message : 'Could not load health'); } };
  const showAudit = async () => { try { setAuditLogs(await getPlatformAuditLogs()); } catch (err) { setError(err instanceof Error ? err.message : 'Could not load audit log'); } };
  const downloadExport = async () => { try { const data = await exportPlatformData(); const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'pitlane-platform-export.json'; a.click(); URL.revokeObjectURL(url); setNotice('Platform export downloaded.'); } catch (err) { setError(err instanceof Error ? err.message : 'Export failed'); } };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 80 }}>
      <span className="spinner" />
      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading platform data…</span>
    </div>
  );

  return (
    <div className="platformPage">
      {/* ── Page header ── */}
      <div className="pageHead">
        <div className="pageHeadLeft">
          <span className="eyebrow">Platform Admin</span>
          <h1>Administration</h1>
        </div>
        <div className="pageHeadRight">
          <button className="btn-ghost btn-sm" onClick={loadAll}>
            <Ico d={P.refresh} /> Refresh
          </button>
          {tab === 'shops' && (
            <button className="btn-primary btn-sm" onClick={() => setShowCreate(v => !v)}>
              <Ico d={P.plus} /> New shop
            </button>
          )}
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="statStrip"><div className="statStripItem"><span className="statStripNum">{shops.length}</span><span className="statStripLabel">total shops</span></div><span className="statStripDivider" /><div className="statStripItem"><span className="statStripNum">{shops.filter(s => s.status === 'ACTIVE').length}</span><span className="statStripLabel">active</span></div><span className="statStripDivider" /><div className="statStripItem"><span className="statStripNum" style={{ color: 'var(--red)' }}>{tickets.filter((t: any) => t.status === 'OPEN').length}</span><span className="statStripLabel">open tickets</span></div></div>
      {overview && <div className="platformKpis"><div><strong>{overview.employees}</strong><span>employees</span></div><div><strong>{overview.customers}</strong><span>customers</span></div><div><strong>{overview.jobs}</strong><span>jobs</span></div><div><strong>{overview.bookings}</strong><span>bookings</span></div><div><strong>{overview.products}</strong><span>products</span></div><div><strong>{overview.activeSubscriptions}</strong><span>active subscriptions</span></div></div>}
      <div className="tabs">
        <button className={`tab${tab === 'shops'   ? ' active' : ''}`} onClick={() => setTab('shops')}>
          Shops{shops.length   > 0 ? ` (${shops.length})`   : ''}
        </button>
        <button className={`tab${tab === 'finance' ? ' active' : ''}`} onClick={() => setTab('finance')}>
          Finance
        </button>
        <button className={`tab${tab === 'tickets' ? ' active' : ''}`} onClick={() => setTab('tickets')}>
          Support{tickets.length > 0 ? ` (${tickets.length})` : ''}
        </button>
        <button className={`tab${tab === 'users' ? ' active' : ''}`} onClick={() => setTab('users')}>Users ({platformUsers.length})</button>
      </div>
      <div className="panel" style={{ marginBottom: 20, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="panelTitle" style={{ width: '100%' }}>Platform tools</span>
        <input value={platformSearch} onChange={e => setPlatformSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && runPlatformSearch()} placeholder="Search shops, users, tickets" style={{ flex: 1, minWidth: 220 }} />
        <button className="btn-ghost btn-sm" onClick={runPlatformSearch}>Search</button>
        <button className="btn-ghost btn-sm" onClick={showHealth}>Health</button>
        <button className="btn-ghost btn-sm" onClick={showAudit}>Audit log</button>
        <button className="btn-ghost btn-sm" onClick={downloadExport}>Export JSON</button>
      </div>
      {health && <div className="panel" style={{ marginBottom: 20 }}><strong>Platform health: {health.status}</strong><span className="muted"> · {health.activeUsers} active users · {health.openTickets} open tickets · checked {new Date(health.checkedAt).toLocaleString()}</span></div>}
      {auditLogs.length > 0 && <div className="panel" style={{ marginBottom: 20 }}><div className="panelHead"><span className="panelTitle">Recent admin actions</span></div>{auditLogs.slice(0, 8).map(log => <div key={log.id} className="muted">{new Date(log.createdAt).toLocaleString()} · {log.action} · {log.user.displayName}</div>)}</div>}
      {searchResults && <div className="panel" style={{ marginBottom: 20 }}><div className="panelHead"><span className="panelTitle">Search results</span><button className="btn-ghost btn-sm" onClick={() => setSearchResults(null)}>Close</button></div><p className="muted">{searchResults.shops.length} shops · {searchResults.users.length} users · {searchResults.tickets.length} tickets</p>{searchResults.shops.map(shop => <div key={shop.id}>{shop.name} <span className="muted">({shop.slug})</span></div>)}{searchResults.users.map(user => <div key={user.id}>{user.displayName} <span className="muted">({user.username})</span></div>)}</div>}

      {/* ── Alert banners ── */}
      {error  && <Alert type="err" msg={error}  onDismiss={() => setError('')}  />}
      {notice && <Alert type="ok"  msg={notice} onDismiss={() => setNotice('')} />}

      {/* ══ Shops tab ══════════════════════════════════════════════════════════ */}
      {tab === 'users' && <div className="panel"><div className="panelHead"><span className="panelTitle">Platform users</span><span className="muted">Suspending a user revokes active sessions.</span></div>{platformUsers.map(user => <div key={user.id} className="jobRow"><div><strong>{user.displayName}</strong><span>{user.username} · {user.email ?? 'No email'}</span></div><button className={user.status === 'ACTIVE' ? 'btn-danger btn-sm' : 'btn-primary btn-sm'} onClick={async () => { try { await updatePlatformUser(user.id, { status: user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }); await loadAll(); setNotice(`${user.username} updated.`); } catch (err) { setError(err instanceof Error ? err.message : 'Could not update user'); } }}>{user.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</button></div>)}</div>}
      {tab === 'shops' && (
        <>
          {/* Create shop panel */}
          {showCreate && (
            <div className="panel" style={{ marginBottom: 20 }}>
              <div className="panelHead">
                <span className="panelTitle"><Ico d={P.plus} size={14} /> Create new shop</span>
                <button className="btn-ghost btn-sm" onClick={() => setShowCreate(false)}>Cancel</button>
              </div>

              <div className="formSection cols-3">
                <div className="field">
                  <label>Shop name *</label>
                  <input value={shopName} onChange={e => setShopName(e.target.value)}
                    placeholder="e.g. AutoTech Workshop" />
                </div>
                <div className="field">
                  <label>URL slug *</label>
                  <input value={slug}
                    onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                    placeholder="e.g. autotech-workshop" />
                </div>
                <div className="field">
                  <label>Category</label>
                  <input value={category} onChange={e => setCategory(e.target.value)}
                    placeholder="e.g. Detailing, Mechanical" />
                </div>
              </div>

              <div className="formSection cols-3">
                <div className="field">
                  <label>Owner username *</label>
                  <input value={ownerUsername} onChange={e => setOwnerUsername(e.target.value)}
                    placeholder="shopowner" autoComplete="off" />
                </div>
                <div className="field">
                  <label>Owner display name *</label>
                  <input value={ownerDisplayName} onChange={e => setOwnerDisplayName(e.target.value)}
                    placeholder="Full Name" />
                </div>
                <div className="field">
                  <label>Owner password *</label>
                  <input type="password" value={ownerPassword}
                    onChange={e => setOwnerPassword(e.target.value)}
                    placeholder="••••••••" autoComplete="new-password" />
                </div>
              </div>

              <div className="formActions">
                <button className="btn-primary" onClick={handleCreate} disabled={creating}>
                  {creating
                    ? <><span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Creating…</>
                    : <><Ico d={P.check} /> Create shop</>}
                </button>
                <button className="btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button>
              </div>
            </div>
          )}

          <div className="platformOverview"><div className="panel attentionPanel"><div className="panelHead"><span className="panelTitle">Needs attention</span><span className="badge badge-orange">{shops.filter(s => shopHealth(s) !== 'green').length}</span></div>{shops.filter(s => shopHealth(s) !== 'green').slice(0, 4).map(s => <div className="attentionRow" key={s.id}><span className={`healthDot healthDot-${shopHealth(s)}`} /><div><strong>{s.name}</strong><span>{s._count?.memberships === 1 ? 'Single staff member' : 'No activity yet'}</span></div></div>)}{!shops.some(s => shopHealth(s) !== 'green') && <div className="muted">All shops are healthy.</div>}</div><div className="panel healthLegend"><div className="panelHead"><span className="panelTitle">Health guide</span></div><div><span className="healthDot healthDot-green" /> Healthy activity</div><div><span className="healthDot healthDot-orange" /> Needs attention</div><div><span className="healthDot healthDot-gray" /> Not onboarded</div></div></div>

          {/* Shops table panel */}
          <div className="panel">
            <div className="panelHead">
              <span className="panelTitle"><Ico d={P.shop} size={14} /> All shops</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{shops.length} total</span>
            </div>

            <div className="platformFilterBar"><input value={shopSearch} onChange={e => { setShopSearch(e.target.value); setPage(1); }} placeholder="Search by name or slug..." style={{ flex: 1, maxWidth: 320, margin: 0 }} /><div className="filterPills">{(['ALL','ACTIVE','SUSPENDED'] as const).map(v => <button key={v} className={`filterPill${statusFilter === v ? ' active' : ''}`} onClick={() => { setStatusFilter(v); setPage(1); }}>{v === 'ALL' ? 'All' : v[0] + v.slice(1).toLowerCase()}</button>)}</div><select value={sortKey} onChange={e => { setSortKey(e.target.value as 'name' | 'jobs' | 'members'); setPage(1); }} className="sortSelect"><option value="name">Sort: Name</option><option value="jobs">Sort: Jobs</option><option value="members">Sort: Members</option></select><span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>{filteredShops.length ? (page - 1) * pageSize + 1 : 0}-{Math.min(page * pageSize, filteredShops.length)} of {filteredShops.length}</span></div>

            {shops.length === 0 ? (
              <div className="emptyState">
                <span className="emptyIcon">🏪</span>
                <p className="emptyTitle">No shops yet</p>
                <p className="emptyDesc">Create your first shop to onboard a business onto Pitlane.</p>
              </div>
            ) : (
              <div className="tableWrap">
                <table className="dt">
                  <thead>
                    <tr>
                      <th>Shop</th>
                      <th>Slug</th>
                      <th>Status</th>
                      <th>Members</th>
                      <th>Customers</th>
                      <th>Jobs</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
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
                        <td><code>{s.slug}</code></td>
                        <td><span className={`badge ${shopStatusVariant(s.status)}`}>{s.status}</span></td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>{s._count?.memberships ?? '—'}</td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>{s._count?.customers  ?? '—'}</td>
                        <td style={{ fontVariantNumeric: 'tabular-nums' }}>{s._count?.jobs       ?? '—'}</td>
                        <td className="actionCell"><div className="rowMenu"><button className="btn-icon rowMenuTrigger" onClick={e => { e.stopPropagation(); setOpenMenuId(openMenuId === s.id ? null : s.id); }} aria-label="Actions"><Ico d={P.dots} /></button>{openMenuId === s.id && <div className="rowMenuDropdown">{s.status === 'ACTIVE' ? <button className="rowMenuItem danger" onClick={() => { setOpenMenuId(null); toggleStatus(s); }}><Ico d={P.ban} size={13} /> Suspend shop</button> : <button className="rowMenuItem" onClick={() => { setOpenMenuId(null); toggleStatus(s); }}><Ico d={P.check} size={13} /> Activate shop</button>}</div>}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {filteredShops.length > pageSize && <div className="pagination"><button className="btn-ghost btn-sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pageCount}</span><button className="btn-ghost btn-sm" disabled={page === pageCount} onClick={() => setPage(page + 1)}>Next</button></div>}
          </div>
        </>
      )}

      {/* ══ Finance tab ════════════════════════════════════════════════════════ */}
      {tab === 'finance' && (
        finance ? (
          <>
            <div className="metricsGrid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
              <div className="metricCard metric-accent">
                <div className="metricIcon"><Ico d={P.shop} size={16} /></div>
                <span className="metricValue">{finance.shopCount}</span>
                <span className="metricLabel">Total shops</span>
              </div>
              <div className="metricCard metric-green">
                <div className="metricIcon"><Ico d={P.shield} size={16} /></div>
                <span className="metricValue">{finance.activeShops}</span>
                <span className="metricLabel">Active shops</span>
              </div>
              <div className="metricCard metric-blue">
                <div className="metricIcon"><Ico d={P.currency} size={16} /></div>
                <span className="metricValue">
                  ₹{finance.totalRevenue >= 1000
                    ? `${(finance.totalRevenue / 1000).toFixed(1)}k`
                    : finance.totalRevenue.toLocaleString('en-IN')}
                </span>
                <span className="metricLabel">Platform revenue</span>
              </div>
              <div className="metricCard metric-orange">
                <div className="metricIcon"><Ico d={P.card} size={16} /></div>
                <span className="metricValue">
                  ₹{finance.totalCollected >= 1000
                    ? `${(finance.totalCollected / 1000).toFixed(1)}k`
                    : finance.totalCollected.toLocaleString('en-IN')}
                </span>
                <span className="metricLabel">Total collected</span>
              </div>
              {(() => { const outstanding = (finance.totalRevenue ?? 0) - (finance.totalCollected ?? 0); return <div className={`metricCard ${outstanding > 0 ? 'metric-red' : 'metric-green'}`}><div className="metricIcon"><Ico d={outstanding > 0 ? P.currency : P.check} size={16} /></div><span className="metricValue">₹{outstanding >= 1000 ? `${(outstanding / 1000).toFixed(1)}k` : outstanding.toLocaleString('en-IN')}</span><span className="metricLabel">Outstanding</span></div>; })()}
            </div>

            <div className="panel">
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
            </div>
          </>
        ) : (
          <div className="emptyState">
            <span className="emptyIcon">📊</span>
            <p className="emptyTitle">Finance data unavailable</p>
            <p className="emptyDesc">Could not load platform finance summary. Try refreshing.</p>
          </div>
        )
      )}

      {/* ══ Support tickets tab ════════════════════════════════════════════════ */}
      {tab === 'tickets' && (
        <div className="panel">
          <div className="panelHead">
            <span className="panelTitle"><Ico d={P.chat} size={14} /> Support tickets</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{tickets.length} total</span>
          </div>

          {tickets.length === 0 ? (
            <div className="emptyState">
              <span className="emptyIcon">🎫</span>
              <p className="emptyTitle">No support tickets</p>
              <p className="emptyDesc">Support requests raised by shops will appear here.</p>
            </div>
          ) : (
            <div className="tableWrap">
              <table className="dt">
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
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
