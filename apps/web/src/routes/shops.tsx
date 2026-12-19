import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  listShops, getDepartments, getServices, getMembers,
  createDepartment, createService, createMember, updatePlatformShop,
} from '../api';
import { isLoggedIn, isPlatformAdmin } from '../auth';

export const Route = createFileRoute('/shops')({ component: ShopsPage });

function Ico({ d, size = 15 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" style={{ width: size, height: size, flexShrink: 0 }}>
      <path d={d} />
    </svg>
  );
}

const P = {
  plus:   "M12 4.5v15m7.5-7.5h-15",
  wrench: "M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z",
  users:  "M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z",
  cube:   "M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9",
};

function Alert({ type, msg, onDismiss }: { type: 'err' | 'ok'; msg: string; onDismiss: () => void }) {
  const isErr = type === 'err';
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: 'var(--s4)', padding: '10px 16px', borderRadius: 'var(--r)', marginBottom: 20,
      background: isErr ? 'var(--red-bg)' : 'var(--green-bg)',
      border: `1px solid ${isErr ? 'rgba(248,113,113,0.2)' : 'rgba(74,222,128,0.2)'}`,
      color: isErr ? 'var(--red)' : 'var(--green)',
      fontSize: 13, fontWeight: 600,
    }}>
      <span>{msg}</span>
      <button onClick={onDismiss} style={{ background: 'transparent', border: 'none', color: 'inherit', fontSize: 18, lineHeight: 1, cursor: 'pointer', padding: '0 4px', opacity: 0.7 }}>×</button>
    </div>
  );
}

function ShopsPage() {
  const navigate = useNavigate();
  const [shops, setShops]       = useState<any[]>([]);
  const [shopId, setShopId]     = useState('');
  const [loading, setLoading]   = useState(true);
  const [shopLoading, setShopLoading] = useState(false);
  const [error, setError]       = useState('');
  const [notice, setNotice]     = useState('');
  const [tab, setTab]           = useState<'departments' | 'services' | 'staff'>('departments');
  const [shopSearch, setShopSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [departments, setDepartments] = useState<any[]>([]);
  const [services, setServices]       = useState<any[]>([]);
  const [members, setMembers]         = useState<any[]>([]);

  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');

  const [svcName, setSvcName]   = useState('');
  const [svcPrice, setSvcPrice] = useState('');
  const [svcDept, setSvcDept]   = useState('');

  const [memName, setMemName]         = useState('');
  const [memUsername, setMemUsername] = useState('');
  const [memPassword, setMemPassword] = useState('');
  const [memRole, setMemRole]         = useState('TECHNICIAN');

  useEffect(() => {
    if (!isLoggedIn() || !isPlatformAdmin()) { navigate({ to: '/login' }); return; }
    listShops()
      .then(s => { setShops(s); if (s[0]) setShopId(s[0].id); })
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to load shops'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!shopId) return;
    setShopLoading(true);
    Promise.all([getDepartments(shopId), getServices(shopId), getMembers(shopId)])
      .then(([d, s, m]) => { setDepartments(d); setServices(s); setMembers(m); })
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to load shop data'))
      .finally(() => setShopLoading(false));
  }, [shopId]);

  const run = async (action: () => Promise<void>, ok: string) => {
    setError('');
    try { await action(); setNotice(ok); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const visibleShops = shops.filter(shop => {
    const matchesSearch = !shopSearch || `${shop.name} ${shop.slug}`.toLowerCase().includes(shopSearch.toLowerCase());
    return matchesSearch && (statusFilter === 'ALL' || shop.status === statusFilter);
  });

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 80 }}>
      <span className="skeleton skeleton-lg" />
      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading shops…</span>
    </div>
  );

  return (
    <div>
      {/* ── Page header ── */}
      <div className="pageHead">
        <div className="pageHeadLeft">
          <span className="eyebrow">Platform Admin</span>
          <h1>Shop Setup</h1>
        </div>
        {shops.length > 0 && (
          <div className="pageHeadRight">
            <select value={shopId} onChange={e => setShopId(e.target.value)}
              style={{ width: 'auto', margin: 0, minWidth: 220 }}>
              {shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="statStrip"><div className="statStripItem"><span className="statStripNum">{shops.length}</span><span className="statStripLabel">Total shops</span></div><span className="statStripDivider" /><div className="statStripItem"><span className="statStripNum">{shops.filter(s => s.status === 'ACTIVE').length}</span><span className="statStripLabel">Active</span></div><span className="statStripDivider" /><div className="statStripItem"><span className="statStripNum">{shops.filter(s => s.status === 'SUSPENDED').length}</span><span className="statStripLabel">Suspended</span></div></div>
      {error  && <Alert type="err" msg={error}  onDismiss={() => setError('')}  />}
      {notice && <Alert type="ok"  msg={notice} onDismiss={() => setNotice('')} />}

      {shops.length > 0 && <div className="panel shopDirectory">
        <div className="panelHead"><span className="panelTitle">Shop directory</span><span className="mutedText">{visibleShops.length} shown</span></div>
        <div className="filterBar">
          <input className="searchInput" value={shopSearch} onChange={e => setShopSearch(e.target.value)} placeholder="Search shops..." aria-label="Search shops" />
          <div className="filterPills" role="group" aria-label="Filter shops by status">
            {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map(status => <button key={status} className={`filterPill${statusFilter === status ? ' active' : ''}`} onClick={() => setStatusFilter(status)}>{status === 'ALL' ? 'All' : status[0] + status.slice(1).toLowerCase()}</button>)}
          </div>
        </div>
        <div className="tableWrap"><table className="dt"><thead><tr><th>Shop</th><th>Status</th><th>Health</th><th>Actions</th></tr></thead><tbody>
          {visibleShops.map(shop => <tr key={shop.id}>
            <td><div className="shopNameCell"><span className="healthDot" data-status={shop.status} /><div><div style={{ fontWeight: 600 }}>{shop.name}</div><code>{shop.slug}</code></div></div></td>
            <td><span className={`statusBadge ${String(shop.status).toLowerCase()}`}>{shop.status}</span></td>
            <td><span className="healthLabel"><span className="healthDot" data-status={shop.status} />{shop.status === 'ACTIVE' ? 'Operational' : 'Needs attention'}</span></td>
            <td><div className="rowMenu"><button className="iconButton" aria-label={`Actions for ${shop.name}`} onClick={() => setOpenMenuId(openMenuId === shop.id ? null : shop.id)}>...</button>{openMenuId === shop.id && <div className="rowMenuDropdown">
              <button className="rowMenuItem" onClick={() => { setShopId(shop.id); setOpenMenuId(null); }}>Configure shop</button>
              <button className="rowMenuItem danger" onClick={() => run(async () => { const next = shop.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'; await updatePlatformShop(shop.id, { status: next }); setShops(await listShops()); setOpenMenuId(null); }, shop.status === 'ACTIVE' ? 'Shop suspended.' : 'Shop activated.')}>{shop.status === 'ACTIVE' ? 'Suspend shop' : 'Activate shop'}</button>
            </div>}</div></td>
          </tr>)}
          {visibleShops.length === 0 && <tr><td colSpan={4}><div className="emptyState"><p className="emptyTitle">No matching shops</p><p className="emptyDesc">Try a different search or status filter.</p></div></td></tr>}
        </tbody></table></div>
      </div>}

      {shops.length === 0 ? (
        <div className="emptyState">
          <span className="emptyIcon">🏪</span>
          <p className="emptyTitle">No shops found</p>
          <p className="emptyDesc">Create a shop from the Platform page first, then configure it here.</p>
        </div>
      ) : (
        <>
          {/* ── Tabs ── */}
          <div className="tabs">
            <button className={`tab${tab === 'departments' ? ' active' : ''}`} onClick={() => setTab('departments')}>
              Departments{departments.length > 0 ? ` (${departments.length})` : ''}
            </button>
            <button className={`tab${tab === 'services' ? ' active' : ''}`} onClick={() => setTab('services')}>
              Services{services.length > 0 ? ` (${services.length})` : ''}
            </button>
            <button className={`tab${tab === 'staff' ? ' active' : ''}`} onClick={() => setTab('staff')}>
              Staff{members.length > 0 ? ` (${members.length})` : ''}
            </button>
          </div>

          {shopLoading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0 16px', color: 'var(--text-muted)', fontSize: 13 }}>
              <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Loading shop data…
            </div>
          )}

          {/* ══ Departments ══════════════════════════════════════════════════ */}
          {tab === 'departments' && !shopLoading && (
            <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>
              <div className="panel">
                <div className="panelHead">
                  <span className="panelTitle"><Ico d={P.wrench} size={14} /> Add department</span>
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Name *</label>
                  <input value={deptName} onChange={e => setDeptName(e.target.value)} placeholder="e.g. Body Shop" />
                </div>
                <div className="field" style={{ marginBottom: 16 }}>
                  <label>Code *</label>
                  <input value={deptCode} onChange={e => setDeptCode(e.target.value.toUpperCase())} placeholder="e.g. BODY" maxLength={8} />
                </div>
                <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => run(async () => {
                    await createDepartment(shopId, { name: deptName, code: deptCode });
                    setDeptName(''); setDeptCode('');
                    setDepartments(await getDepartments(shopId));
                  }, 'Department added.')}>
                  <Ico d={P.plus} /> Add department
                </button>
              </div>

              <div className="panel">
                <div className="panelHead">
                  <span className="panelTitle">Departments</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{departments.length} total</span>
                </div>
                {departments.length === 0 ? (
                  <div className="emptyState">
                    <span className="emptyIcon">🔧</span>
                    <p className="emptyTitle">No departments yet</p>
                    <p className="emptyDesc">Add work areas like Mechanical, Detailing, or Electrical.</p>
                  </div>
                ) : (
                  <div className="tableWrap">
                    <table className="dt">
                      <thead><tr><th>Name</th><th>Code</th></tr></thead>
                      <tbody>
                        {departments.map(d => (
                          <tr key={d.id}>
                            <td style={{ color: 'var(--text)', fontWeight: 500 }}>{d.name}</td>
                            <td><code>{d.code}</code></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══ Services ══════════════════════════════════════════════════════ */}
          {tab === 'services' && !shopLoading && (
            <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>
              <div className="panel">
                <div className="panelHead">
                  <span className="panelTitle"><Ico d={P.cube} size={14} /> Add service</span>
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Service name *</label>
                  <input value={svcName} onChange={e => setSvcName(e.target.value)} placeholder="e.g. Full Wash & Detail" />
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Price (₹) *</label>
                  <input type="number" value={svcPrice} onChange={e => setSvcPrice(e.target.value)} placeholder="e.g. 1500" min="0" />
                </div>
                <div className="field" style={{ marginBottom: 16 }}>
                  <label>Department *</label>
                  <select value={svcDept} onChange={e => setSvcDept(e.target.value)}>
                    <option value="">Select department…</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => run(async () => {
                    await createService(shopId, { departmentId: svcDept, name: svcName, unitPrice: Number(svcPrice), pricingType: 'FIXED' });
                    setSvcName(''); setSvcPrice(''); setSvcDept('');
                    setServices(await getServices(shopId));
                  }, 'Service added.')}>
                  <Ico d={P.plus} /> Add service
                </button>
              </div>

              <div className="panel">
                <div className="panelHead">
                  <span className="panelTitle">Services</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{services.length} total</span>
                </div>
                {services.length === 0 ? (
                  <div className="emptyState">
                    <span className="emptyIcon">📦</span>
                    <p className="emptyTitle">No services yet</p>
                    <p className="emptyDesc">Add services this shop offers so they can be added to jobs.</p>
                  </div>
                ) : (
                  <div className="tableWrap">
                    <table className="dt">
                      <thead><tr><th>Name</th><th>Department</th><th style={{ textAlign: 'right' }}>Price</th></tr></thead>
                      <tbody>
                        {services.map(s => (
                          <tr key={s.id}>
                            <td style={{ color: 'var(--text)', fontWeight: 500 }}>{s.name}</td>
                            <td><span className="badge badge-gray">{s.department.name}</span></td>
                            <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--accent)', fontWeight: 700 }}>
                              ₹{Number(s.unitPrice).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ══ Staff ═════════════════════════════════════════════════════════ */}
          {tab === 'staff' && !shopLoading && (
            <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, alignItems: 'start' }}>
              <div className="panel">
                <div className="panelHead">
                  <span className="panelTitle"><Ico d={P.users} size={14} /> Add staff member</span>
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Display name *</label>
                  <input value={memName} onChange={e => setMemName(e.target.value)} placeholder="Full Name" />
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Username *</label>
                  <input value={memUsername} onChange={e => setMemUsername(e.target.value)} placeholder="staff.name" autoComplete="off" />
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label>Password *</label>
                  <input type="password" value={memPassword} onChange={e => setMemPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
                </div>
                <div className="field" style={{ marginBottom: 16 }}>
                  <label>Role *</label>
                  <select value={memRole} onChange={e => setMemRole(e.target.value)}>
                    <option value="TECHNICIAN">Technician</option>
                    <option value="MANAGER">Manager</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                  </select>
                </div>
                <button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => run(async () => {
                    await createMember(shopId, { displayName: memName, username: memUsername, password: memPassword, role: memRole });
                    setMemName(''); setMemUsername(''); setMemPassword(''); setMemRole('TECHNICIAN');
                    setMembers(await getMembers(shopId));
                  }, 'Staff member added.')}>
                  <Ico d={P.plus} /> Add member
                </button>
              </div>

              <div className="panel">
                <div className="panelHead">
                  <span className="panelTitle">Staff members</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{members.length} total</span>
                </div>
                {members.length === 0 ? (
                  <div className="emptyState">
                    <span className="emptyIcon">👥</span>
                    <p className="emptyTitle">No staff members</p>
                    <p className="emptyDesc">Add team members who will log in and work in this shop.</p>
                  </div>
                ) : (
                  <div className="tableWrap">
                    <table className="dt">
                      <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th></tr></thead>
                      <tbody>
                        {members.map(m => (
                          <tr key={m.id}>
                            <td style={{ color: 'var(--text)', fontWeight: 500 }}>{m.user.displayName}</td>
                            <td><code>{m.user.username}</code></td>
                            <td><span className="badge badge-blue">{m.role}</span></td>
                            <td><span className={`badge ${m.status === 'ACTIVE' ? 'badge-active' : 'badge-gray'}`}>{m.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
