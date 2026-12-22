import { WorkspaceSelect } from '../WorkspaceSelect';
import { AppIcon } from '../AppIcon';
import { DataTable, Metric, MetricStrip, WorkspaceTabs } from '../workspace-ui';
import { ShopDirectoryTable, ShopStatusBadge } from '../ShopDirectoryTable';
import { useToastFeedback } from '../toasts';
import { ActionMenu, ActionMenuItem } from '../ActionMenu';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import {
  listShops, getDepartments, getServices, getMembers,
  createDepartment, createService, createMember, updateMember, updatePlatformShop, getShifts, createShift, updateShift, deleteShift, clockInShift, clockOutShift, type Shop,
} from '../api';
import { isLoggedIn, isPlatformAdmin } from '../auth';

export const Route = createFileRoute('/shops')({ component: ShopsPage });





function ShopsPage() {
  const [createAction, setCreateAction] = useState<'department' | 'service' | 'staff' | null>(null);
  const navigate = useNavigate();
  const [shops, setShops]       = useState<Shop[]>([]);
  const [shopId, setShopId]     = useState('');
  const [loading, setLoading]   = useState(true);
  const [shopLoading, setShopLoading] = useState(false);
  const [error, setError]       = useState('');
  const [notice, setNotice]     = useState('');
  const [tab, setTab]           = useState<'departments' | 'services' | 'staff'>('departments');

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
  const [editingMember, setEditingMember] = useState<any>(null);
  const [editMemberForm, setEditMemberForm] = useState({ displayName: '', email: '', phone: '', password: '' });
  const [shifts, setShifts] = useState<any[]>([]), [shiftDate, setShiftDate] = useState(new Date().toISOString().slice(0, 10)), [shiftStart, setShiftStart] = useState('09:00'), [shiftEnd, setShiftEnd] = useState('17:00'), [shiftMember, setShiftMember] = useState(''), [shiftNotes, setShiftNotes] = useState(''), [repeatShifts, setRepeatShifts] = useState(false);
  useToastFeedback(error, setError, notice, setNotice, createAction !== null);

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
      .then(async ([d, s, m]) => { setDepartments(d); setServices(s); setMembers(m); setShiftMember(m.find((member: any) => member.role === 'TECHNICIAN')?.id ?? ''); setShifts(await getShifts(shopId)); })
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to load shop data'))
      .finally(() => setShopLoading(false));
  }, [shopId]);

  const run = async (action: () => Promise<void>, ok: string) => {
    setError('');
    try { await action(); setNotice(ok); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingTop: 80 }}>
      <span className="skeleton skeleton-lg" />
      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loading shops…</span>
    </div>
  );

  return (
    <div>
      {/* ── Page header ── */}
      <AnimatedSurface className="pageHead">
        <div className="pageHeadLeft">
          <span className="eyebrow">Platform Admin</span>
          <h1>Shop Setup</h1>
        </div>
        {shops.length > 0 && (
          <div className="pageHeadRight">
            <WorkspaceSelect value={shopId} onValueChange={value => setShopId(value)}
              style={{ width: 'auto', margin: 0, minWidth: 220 }}>
              {shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </WorkspaceSelect>
          </div>
        )}
      </AnimatedSurface>

      <MetricStrip className="platformSummary" label="Shop summary">
        <Metric value={shops.length} label="Total shops" />
        <Metric value={shops.filter(shop => shop.status === 'ACTIVE').length} label="Active" active />
        <Metric value={shops.filter(shop => shop.status === 'SUSPENDED').length} label="Suspended" />
      </MetricStrip>



      {shops.length > 0 && <AnimatedSurface className="panel shopDirectory">
        <ShopDirectoryTable title="Shop directory" shops={shops}>{visibleShops => <>
        <thead><tr><th>Shop</th><th>Slug</th><th>Status</th><th>Health</th><th className="actionCell">Actions</th></tr></thead><tbody>
          {visibleShops.map(shop => <tr key={shop.id}>
            <td><div className="shopNameCell"><span className="healthDot" data-status={shop.status} /><strong>{shop.name}</strong></div></td>
            <td><code>{shop.slug}</code></td>
            <td><ShopStatusBadge status={shop.status} /></td>
            <td><span className="healthLabel"><span className="healthDot" data-status={shop.status} />{shop.status === 'ACTIVE' ? 'Operational' : 'Needs attention'}</span></td>
            <td className="actionCell"><ActionMenu label={`Actions for ${shop.name}`} className="btn-icon" trigger={<AppIcon name="ellipsis" />}>
              <ActionMenuItem onSelect={() => { setShopId(shop.id); }}>Configure shop</ActionMenuItem>
              <ActionMenuItem danger onSelect={() => run(async () => { const next = shop.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'; await updatePlatformShop(shop.id, { status: next }); setShops(await listShops()); }, shop.status === 'ACTIVE' ? 'Shop suspended.' : 'Shop activated.')}>{shop.status === 'ACTIVE' ? 'Suspend shop' : 'Activate shop'}</ActionMenuItem>
            </ActionMenu></td>
          </tr>)}
          {visibleShops.length === 0 && <tr><td colSpan={5}>No shops match your filters.</td></tr>}
        </tbody></>}</ShopDirectoryTable>
      </AnimatedSurface>}

      {shops.length === 0 ? (
        <AnimatedSurface className="emptyState">
          <span className="emptyIcon"><AppIcon name="shopping-bag" /></span>
          <p className="emptyTitle">No shops found</p>
          <p className="emptyDesc">Create a shop from the Platform page first, then configure it here.</p>
        </AnimatedSurface>
      ) : (
        <>
          {/* ── Tabs ── */}
          <WorkspaceTabs label="Shop configuration" value={tab} onChange={setTab}
            items={[{ value: 'departments', label: departments.length ? 'Departments (' + departments.length + ')' : 'Departments' }, { value: 'services', label: services.length ? 'Services (' + services.length + ')' : 'Services' }, { value: 'staff', label: members.length ? 'Staff (' + members.length + ')' : 'Staff' }]}>


          {shopLoading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0 16px', color: 'var(--text-muted)', fontSize: 13 }}>
              <AppIcon name="loader-circle" size={16} loading /> Loading shop data…
            </div>
          )}

          {/* ══ Departments ══════════════════════════════════════════════════ */}
          {tab === 'departments' && !shopLoading && (
            <div>
              <CreateModal open={createAction === 'department'} title="Add department" error={error} onClose={() => setCreateAction(null)}>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label htmlFor="shops-create-field-1">Name *</label>
                  <input id="shops-create-field-1" value={deptName} onChange={e => setDeptName(e.target.value)} placeholder="e.g. Body Shop" />
                </div>
                <div className="field" style={{ marginBottom: 16 }}>
                  <label htmlFor="shops-create-field-2">Code *</label>
                  <input id="shops-create-field-2" value={deptCode} onChange={e => setDeptCode(e.target.value.toUpperCase())} placeholder="e.g. BODY" maxLength={8} />
                </div>
                <Button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => run(async () => {
                    await createDepartment(shopId, { name: deptName, code: deptCode }); setCreateAction(null);
                    setDeptName(''); setDeptCode('');
                    setDepartments(await getDepartments(shopId));
                  }, 'Department added.')}>
                  <AppIcon name="plus" /> Add department
                </Button>
              </CreateModal>

              <AnimatedSurface className="panel">
                <div className="panelHead">
                  <span className="panelTitle">Departments</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{departments.length} total</span>
                <Button type="button" className="btn-primary btn-sm" onClick={() => { setError(''); setCreateAction('department'); }}>Add department</Button>
                </div>
                {departments.length === 0 ? (
                  <AnimatedSurface className="emptyState">
                    <span className="emptyIcon"><AppIcon name="hammer" /></span>
                    <p className="emptyTitle">No departments yet</p>
                    <p className="emptyDesc">Add work areas like Mechanical, Detailing, or Electrical.</p>
                  </AnimatedSurface>
                ) : (
                  <DataTable>
                      <thead><tr><th>Name</th><th>Code</th></tr></thead>
                      <tbody>
                        {departments.map(d => (
                          <tr key={d.id}>
                            <td style={{ color: 'var(--text)', fontWeight: 500 }}>{d.name}</td>
                            <td><code>{d.code}</code></td>
                          </tr>
                        ))}
                      </tbody>
                    </DataTable>
                )}
              </AnimatedSurface>
              <AnimatedSurface className="panel">
                <div className="panelHead"><span className="panelTitle">Technician shifts</span></div>
                <div className="formGrid"><label>Date<input type="date" value={shiftDate} onChange={e => setShiftDate(e.target.value)} /></label><label>Technician<WorkspaceSelect value={shiftMember} onValueChange={setShiftMember}>{members.filter((m: any) => m.role === 'TECHNICIAN').map((m: any) => <option key={m.id} value={m.id}>{m.user.displayName}</option>)}</WorkspaceSelect></label><label>Start<input type="time" value={shiftStart} onChange={e => setShiftStart(e.target.value)} /></label><label>End<input type="time" value={shiftEnd} onChange={e => setShiftEnd(e.target.value)} /></label></div><label>Shift notes<textarea rows={2} value={shiftNotes} onChange={e => setShiftNotes(e.target.value)} placeholder="Training, leave cover, special duties" /></label>
                <label><input type="checkbox" checked={repeatShifts} onChange={e => setRepeatShifts(e.target.checked)} /> Repeat weekly for 4 weeks</label><Button className="btn-primary btn-sm" disabled={!shiftMember} onClick={() => run(async () => { for (let week = 0; week < (repeatShifts ? 4 : 1); week++) { const date = new Date(`${shiftDate}T00:00:00`); date.setDate(date.getDate() + week * 7); await createShift(shopId, { membershipId: shiftMember, shiftDate: date.toISOString().slice(0, 10), startTime: shiftStart, endTime: shiftEnd, notes: shiftNotes || undefined }); } setRepeatShifts(false); setShiftNotes(''); setShifts(await getShifts(shopId)); }, repeatShifts ? 'Recurring shifts created' : 'Shift created')}>Add shift</Button>
                {shifts.map(shift => <div className="jobRow" key={shift.id}><div><strong>{shift.membership?.user?.displayName ?? 'Technician'}</strong><span>{new Date(shift.shiftDate).toLocaleDateString()} · {shift.startTime}–{shift.endTime}{shift.notes ? ` · ${shift.notes}` : ''} · {shift.checkedInAt ? (shift.checkedOutAt ? 'Completed' : 'Clocked in') : 'Not started'}</span></div><Button className="btn-ghost btn-sm" onClick={() => run(async () => { await (shift.checkedInAt && !shift.checkedOutAt ? clockOutShift(shopId, shift.id) : clockInShift(shopId, shift.id)); setShifts(await getShifts(shopId)); }, shift.checkedInAt && !shift.checkedOutAt ? 'Clocked out' : 'Clocked in')}>{shift.checkedInAt && !shift.checkedOutAt ? 'Clock out' : 'Clock in'}</Button><Button className="btn-ghost btn-sm" onClick={() => { const start = window.prompt('Start time', shift.startTime); const end = window.prompt('End time', shift.endTime); if (start && end) void run(async () => { await updateShift(shopId, shift.id, { startTime: start, endTime: end }); setShifts(await getShifts(shopId)); }, 'Shift updated'); }}>Edit</Button><Button className="btn-danger btn-sm" onClick={() => { if (window.confirm('Delete this shift?')) void run(async () => { await deleteShift(shopId, shift.id); setShifts(await getShifts(shopId)); }, 'Shift deleted'); }}>Delete</Button></div>)}
              </AnimatedSurface>
            </div>
          )}

          {/* ══ Services ══════════════════════════════════════════════════════ */}
          {tab === 'services' && !shopLoading && (
            <div>
              <CreateModal open={createAction === 'service'} title="Add service" error={error} onClose={() => setCreateAction(null)}>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label htmlFor="shops-create-field-3">Service name *</label>
                  <input id="shops-create-field-3" value={svcName} onChange={e => setSvcName(e.target.value)} placeholder="e.g. Full Wash & Detail" />
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label htmlFor="shops-create-field-4">Price (₹) *</label>
                  <input id="shops-create-field-4" type="number" value={svcPrice} onChange={e => setSvcPrice(e.target.value)} placeholder="e.g. 1500" min="0" />
                </div>
                <div className="field" style={{ marginBottom: 16 }}>
                  <label htmlFor="shops-create-field-5">Department *</label>
                  <WorkspaceSelect id="shops-create-field-5" value={svcDept} onValueChange={value => setSvcDept(value)}>
                    <option value="">Select department…</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </WorkspaceSelect>
                </div>
                <Button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => run(async () => {
                    await createService(shopId, { departmentId: svcDept, name: svcName, unitPrice: Number(svcPrice), pricingType: 'FIXED' }); setCreateAction(null);
                    setSvcName(''); setSvcPrice(''); setSvcDept('');
                    setServices(await getServices(shopId));
                  }, 'Service added.')}>
                  <AppIcon name="plus" /> Add service
                </Button>
              </CreateModal>

              <AnimatedSurface className="panel">
                <div className="panelHead">
                  <span className="panelTitle">Services</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{services.length} total</span>
                <Button type="button" className="btn-primary btn-sm" onClick={() => { setError(''); setCreateAction('service'); }}>Add service</Button>
                </div>
                {services.length === 0 ? (
                  <AnimatedSurface className="emptyState">
                    <span className="emptyIcon"><AppIcon name="archive" /></span>
                    <p className="emptyTitle">No services yet</p>
                    <p className="emptyDesc">Add services this shop offers so they can be added to jobs.</p>
                  </AnimatedSurface>
                ) : (
                  <DataTable>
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
                    </DataTable>
                )}
              </AnimatedSurface>
            </div>
          )}

          {/* ══ Staff ═════════════════════════════════════════════════════════ */}
          {tab === 'staff' && !shopLoading && (
            <div>
              <CreateModal open={createAction === 'staff'} title="Add staff member" error={error} onClose={() => setCreateAction(null)}>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label htmlFor="shops-create-field-6">Display name *</label>
                  <input id="shops-create-field-6" value={memName} onChange={e => setMemName(e.target.value)} placeholder="Full Name" />
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label htmlFor="shops-create-field-7">Username *</label>
                  <input id="shops-create-field-7" value={memUsername} onChange={e => setMemUsername(e.target.value)} placeholder="staff.name" autoComplete="off" />
                </div>
                <div className="field" style={{ marginBottom: 12 }}>
                  <label htmlFor="shops-create-field-8">Password *</label>
                  <input id="shops-create-field-8" type="password" value={memPassword} onChange={e => setMemPassword(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
                </div>
                <div className="field" style={{ marginBottom: 16 }}>
                  <label htmlFor="shops-create-field-9">Role *</label>
                  <WorkspaceSelect id="shops-create-field-9" value={memRole} onValueChange={value => setMemRole(value)}>
                    <option value="TECHNICIAN">Technician</option>
                    <option value="MANAGER">Manager</option>
                    <option value="RECEPTIONIST">Receptionist</option>
                  </WorkspaceSelect>
                </div>
                <Button className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => run(async () => {
                    await createMember(shopId, { displayName: memName, username: memUsername, password: memPassword, role: memRole }); setCreateAction(null);
                    setMemName(''); setMemUsername(''); setMemPassword(''); setMemRole('TECHNICIAN');
                    setMembers(await getMembers(shopId));
                  }, 'Staff member added.')}>
                  <AppIcon name="plus" /> Add member
                </Button>
              </CreateModal>
              <CreateModal open={Boolean(editingMember)} title="Edit staff profile" error={error} onClose={() => setEditingMember(null)}>
                <label>Display name<input value={editMemberForm.displayName} onChange={e => setEditMemberForm({ ...editMemberForm, displayName: e.target.value })} /></label>
                <label>Email<input type="email" value={editMemberForm.email} onChange={e => setEditMemberForm({ ...editMemberForm, email: e.target.value })} /></label>
                <label>Phone<input value={editMemberForm.phone} onChange={e => setEditMemberForm({ ...editMemberForm, phone: e.target.value })} /></label>
                <label>New password<input type="password" value={editMemberForm.password} onChange={e => setEditMemberForm({ ...editMemberForm, password: e.target.value })} placeholder="Leave blank to keep current" /></label>
                <Button className="btn-primary" onClick={() => run(async () => { await updateMember(shopId, editingMember.id, { displayName: editMemberForm.displayName, email: editMemberForm.email || undefined, phone: editMemberForm.phone || undefined, password: editMemberForm.password || undefined }); setMembers(await getMembers(shopId)); setEditingMember(null); }, 'Staff profile updated')}>Save profile</Button>
              </CreateModal>

              <AnimatedSurface className="panel">
                <div className="panelHead">
                  <span className="panelTitle">Staff members</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{members.length} total</span>
                <Button type="button" className="btn-primary btn-sm" onClick={() => { setError(''); setCreateAction('staff'); }}>Add staff member</Button>
                </div>
                {members.length === 0 ? (
                  <AnimatedSurface className="emptyState">
                    <span className="emptyIcon"><AppIcon name="users" /></span>
                    <p className="emptyTitle">No staff members</p>
                    <p className="emptyDesc">Add team members who will log in and work in this shop.</p>
                  </AnimatedSurface>
                ) : (
                  <DataTable>
                      <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th></tr></thead>
                      <tbody>
                        {members.map(m => (
                          <tr key={m.id}>
                            <td style={{ color: 'var(--text)', fontWeight: 500 }}>{m.user.displayName}</td>
                            <td><code>{m.user.username}</code></td>
                            <td><WorkspaceSelect value={m.role} onValueChange={role => run(async () => { await updateMember(shopId, m.id, { role }); setMembers(await getMembers(shopId)); }, 'Staff role updated')}><option value="MANAGER">Manager</option><option value="TECHNICIAN">Technician</option><option value="FRONT_DESK">Front desk</option><option value="FINANCE">Finance</option></WorkspaceSelect></td>
                            <td><Button className={m.status === 'ACTIVE' ? 'btn-danger btn-sm' : 'btn-primary btn-sm'} onClick={() => run(async () => { await updateMember(shopId, m.id, { status: m.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }); setMembers(await getMembers(shopId)); }, m.status === 'ACTIVE' ? 'Staff member suspended' : 'Staff member activated')}>{m.status === 'ACTIVE' ? 'Suspend' : 'Activate'}</Button></td>
                            <td><Button className="btn-ghost btn-sm" onClick={() => { setEditingMember(m); setEditMemberForm({ displayName: m.user.displayName ?? '', email: m.user.email ?? '', phone: m.user.phone ?? '', password: '' }); }}>Edit profile</Button></td>
                          </tr>
                        ))}
                      </tbody>
                    </DataTable>
                )}
              </AnimatedSurface>
            </div>
          )}
          </WorkspaceTabs>
        </>
      )}
    </div>
  );
}
