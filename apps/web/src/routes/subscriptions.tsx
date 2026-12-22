import { WorkspaceSelect } from '../WorkspaceSelect';
import { AppIcon } from '../AppIcon';
import { DataTable, WorkspaceTabs } from '../workspace-ui';
import { useToastFeedback } from '../toasts';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getSubscriptionPlans, createSubscriptionPlan, getSubscriptions, createSubscription, updateSubscription, getCustomers, getVehicles, getServices } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/subscriptions')({ component: SubscriptionsPage });

function SubscriptionsPage() {
  const navigate = useNavigate();
  const shopId = getShopId();
  const [tab, setTab] = useState<'subscriptions' | 'plans'>('subscriptions');
  const [plans, setPlans] = useState<any[]>([]);
  const [subs, setSubs] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Plan form
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('');
  const [planDays, setPlanDays] = useState('30');
  const [planDesc, setPlanDesc] = useState('');
  const [planServices, setPlanServices] = useState<string[]>([]);

  // Subscription form
  const [showSubForm, setShowSubForm] = useState(false);
  const [subCustomer, setSubCustomer] = useState('');
  const [subVehicle, setSubVehicle] = useState('');
  const [subPlan, setSubPlan] = useState('');
  const [subStart, setSubStart] = useState('');
  const [subNotes, setSubNotes] = useState('');
  useToastFeedback(error, setError, notice, setNotice, showPlanForm || showSubForm);

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, []);

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true); setError('');
    try {
      const [p, s, c, v, sv] = await Promise.all([
        getSubscriptionPlans(shopId),
        getSubscriptions(shopId),
        getCustomers(shopId),
        getVehicles(shopId),
        getServices(shopId),
      ]);
      setPlans(Array.isArray(p) ? p : []);
      setSubs(s.data);
      setCustomers(Array.isArray(c) ? c : (c as any).data ?? []);
      setVehicles(Array.isArray(v) ? v : []);
      setServices(Array.isArray(sv) ? sv : []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { if (showLoading) setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const handleCreatePlan = () => run(async () => {
    await createSubscriptionPlan(shopId, { name: planName, description: planDesc || undefined, price: Number(planPrice), durationDays: Number(planDays), serviceIds: planServices });
    setPlanName(''); setPlanPrice(''); setPlanDays('30'); setPlanDesc(''); setPlanServices([]); setShowPlanForm(false);
  }, 'Plan created');

  const handleCreateSub = () => run(async () => {
    await createSubscription(shopId, { customerId: subCustomer, vehicleId: subVehicle || undefined, planId: subPlan, startDate: new Date(subStart).toISOString(), notes: subNotes || undefined });
    setSubCustomer(''); setSubVehicle(''); setSubPlan(''); setSubStart(''); setSubNotes(''); setShowSubForm(false);
  }, 'Subscription created');

  if (loading) return <section className="page"><p className="muted loading">Loading subscriptions…</p></section>;

  return (
    <section className="page">
      <AnimatedSurface className="pageHead">
        <div><p className="eyebrow">Subscriptions</p><h1>Customer Subscriptions</h1></div>

      </AnimatedSurface>
      <WorkspaceTabs label="Subscription views" value={tab} onChange={setTab}
        items={[{ value: 'subscriptions', label: 'Subscriptions (' + subs.length + ')' }, { value: 'plans', label: 'Plans (' + plans.length + ')' }]}>




      {tab === 'plans' && <>
        <div className="filterRow"><Button className="btn-primary" onClick={() => { setError(''); setShowPlanForm(true); }}><AppIcon name="plus" /> New plan</Button></div>
        <CreateModal open={showPlanForm} title="New subscription plan" error={error} onClose={() => setShowPlanForm(false)}>
            <div className="formGrid">
              <label>Name<input value={planName} onChange={e => setPlanName(e.target.value)} /></label>
              <label>Price (₹)<input type="number" value={planPrice} onChange={e => setPlanPrice(e.target.value)} /></label>
              <label>Duration (days)<input type="number" value={planDays} onChange={e => setPlanDays(e.target.value)} /></label>
            </div>
            <label>Description<textarea value={planDesc} onChange={e => setPlanDesc(e.target.value)} rows={2} /></label>
            <label>Included services
              <select multiple value={planServices} onChange={e => setPlanServices(Array.from(e.target.selectedOptions, o => o.value))} size={4}>
                {services.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <div className="formActions">
              <Button className="btn-primary" onClick={handleCreatePlan}>Create plan</Button>
              <Button onClick={() => setShowPlanForm(false)}>Cancel</Button>
            </div>
          </CreateModal>
        {plans.length === 0 && <AnimatedSurface className="panel"><p className="muted empty">No subscription plans yet.</p></AnimatedSurface>}
        <div className="cardList">
          {plans.map(p => (
            <div key={p.id} className="card">
              <div className="cardHeader"><strong>{p.name}</strong><span className="badge badge-blue">₹{Number(p.price).toLocaleString()}</span></div>
              <p className="muted">{p.durationDays} days</p>
              {p.description && <p>{p.description}</p>}
              {p.services?.length > 0 && <div className="cardTags">{p.services.map((s: any) => <span key={s.id} className="tag">{s.service?.name}</span>)}</div>}
            </div>
          ))}
        </div>
      </>}

      {tab === 'subscriptions' && <>
        <div className="filterRow"><Button className="btn-primary" onClick={() => { setError(''); setShowSubForm(true); }}><AppIcon name="plus" /> New subscription</Button></div>
        <CreateModal open={showSubForm} title="New customer subscription" error={error} onClose={() => setShowSubForm(false)}>
            <div className="formGrid">
              <label>Customer<WorkspaceSelect value={subCustomer} onValueChange={value => setSubCustomer(value)}>
                <option value="">Select customer</option>
                {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
              </WorkspaceSelect></label>
              <label>Vehicle (optional)<WorkspaceSelect value={subVehicle} onValueChange={value => setSubVehicle(value)}>
                <option value="">No vehicle</option>
                {vehicles.filter((v: any) => !subCustomer || v.customer?.id === subCustomer || (v as any).customerId === subCustomer).map((v: any) => <option key={v.id} value={v.id}>{v.registrationNumber}</option>)}
              </WorkspaceSelect></label>
              <label>Plan<WorkspaceSelect value={subPlan} onValueChange={value => setSubPlan(value)}>
                <option value="">Select plan</option>
                {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name} · ₹{Number(p.price).toLocaleString()}</option>)}
              </WorkspaceSelect></label>
              <label>Start date<input type="date" value={subStart} onChange={e => setSubStart(e.target.value)} /></label>
            </div>
            <label>Notes<textarea value={subNotes} onChange={e => setSubNotes(e.target.value)} rows={2} /></label>
            <div className="formActions">
              <Button className="btn-primary" onClick={handleCreateSub}>Create subscription</Button>
              <Button onClick={() => setShowSubForm(false)}>Cancel</Button>
            </div>
          </CreateModal>
        {subs.length === 0 && <AnimatedSurface className="panel"><p className="muted empty">No customer subscriptions yet.</p></AnimatedSurface>}
        <DataTable>
          <thead><tr><th>Customer</th><th>Vehicle</th><th>Plan</th><th>Status</th><th>Start</th><th>End</th><th></th></tr></thead>
          <tbody>
            {subs.map((s: any) => (
              <tr key={s.id}>
                <td>{s.customer?.name}</td>
                <td>{s.vehicle?.registrationNumber ?? '—'}</td>
                <td>{s.plan?.name}</td>
                <td><span className={`badge badge-${s.status === 'ACTIVE' ? 'green' : s.status === 'EXPIRED' ? 'red' : 'gray'}`}>{s.status}</span></td>
                <td>{new Date(s.startDate).toLocaleDateString()}</td>
                <td>{new Date(s.endDate).toLocaleDateString()}</td>
                <td>
                  {s.status === 'ACTIVE' && <Button onClick={() => run(() => updateSubscription(shopId, s.id, { status: 'CANCELLED' }), 'Cancelled')}>Cancel</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </>}
      </WorkspaceTabs>
    </section>
  );
}
