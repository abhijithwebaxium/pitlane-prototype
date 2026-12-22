import { WorkspaceSelect } from '../WorkspaceSelect';
import { AppIcon } from '../AppIcon';
import { useToastFeedback } from '../toasts';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getBookings, createBooking, updateBooking, getCustomers, getVehicles, getServices } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/bookings')({ component: BookingsPage });

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'orange', CONFIRMED: 'green', REJECTED: 'red', CANCELLED: 'gray', COMPLETED: 'blue',
};

function BookingsPage() {
  const navigate = useNavigate();
  const shopId = getShopId();
  const [bookings, setBookings] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [customers, setCustomers] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Form state
  const [scheduledAt, setScheduledAt] = useState('');
  const [source, setSource] = useState('WALK_IN');
  const [customerId, setCustomerId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  useToastFeedback(error, setError, notice, setNotice, showCreate);

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, [statusFilter]);

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true); setError('');
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      const [b, c, v, s] = await Promise.all([
        getBookings(shopId, params),
        getCustomers(shopId),
        getVehicles(shopId),
        getServices(shopId),
      ]);
      setBookings(b.data); setTotal(b.total);
      setCustomers(Array.isArray(c) ? c : (c as any).data ?? []);
      setVehicles(Array.isArray(v) ? v : (v as any).data ?? []);
      setServices(Array.isArray(s) ? s : []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { if (showLoading) setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const handleCreate = () => run(async () => {
    await createBooking(shopId, {
      scheduledAt: new Date(scheduledAt).toISOString(),
      source,
      customerId: customerId || undefined,
      vehicleId: vehicleId || undefined,
      customerName: !customerId ? customerName : undefined,
      customerPhone: !customerId ? customerPhone : undefined,
      notes,
      serviceIds: selectedServices,
    });
    setScheduledAt(''); setCustomerName(''); setCustomerPhone(''); setNotes('');
    setCustomerId(''); setVehicleId(''); setSelectedServices([]); setShowCreate(false);
  }, 'Booking created');

  const confirm = (id: string) => run(() => updateBooking(shopId, id, { status: 'CONFIRMED' }), 'Booking confirmed');
  const reject = (id: string) => {
    const reason = window.prompt('Rejection reason');
    if (reason !== null) run(() => updateBooking(shopId, id, { status: 'REJECTED', rejectionReason: reason }), 'Booking rejected');
  };
  const cancel = (id: string) => run(() => updateBooking(shopId, id, { status: 'CANCELLED' }), 'Booking cancelled');

  if (loading) return <section className="page"><p className="muted loading">Loading bookings…</p></section>;

  return (
    <section className="page">
      <AnimatedSurface className="pageHead">
        <div><p className="eyebrow">Shop operations</p><h1>Bookings</h1><p>{total} total bookings</p></div>
        <div className="pageHeadRight">
          <WorkspaceSelect value={statusFilter} onValueChange={value => setStatusFilter(value)}>
            <option value="">All statuses</option>
            {['PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED'].map(s => <option key={s} value={s}>{s}</option>)}
          </WorkspaceSelect>
          <Button className="btn-primary" onClick={() => { setError(''); setShowCreate(true); }}><AppIcon name="plus" /> New booking</Button>
          <Button onClick={() => void load()} aria-label="Refresh"><AppIcon name="refresh-cw" /></Button>
        </div>
      </AnimatedSurface>



      <CreateModal open={showCreate} title="New booking" error={error} onClose={() => setShowCreate(false)}>
          <div className="formGrid">
            <label>Scheduled date/time<input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} /></label>
            <label>Source<WorkspaceSelect value={source} onValueChange={value => setSource(value)}>
              {['WALK_IN','PHONE','WHATSAPP','WEB','APP'].map(s => <option key={s} value={s}>{s}</option>)}
            </WorkspaceSelect></label>
          </div>
          <div className="formGrid">
            <label>Existing customer (optional)<WorkspaceSelect value={customerId} onValueChange={value => { setCustomerId(value); setVehicleId(''); }}>
              <option value="">Walk-in / new</option>
              {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
            </WorkspaceSelect></label>
            {customerId && <label>Vehicle<WorkspaceSelect value={vehicleId} onValueChange={value => setVehicleId(value)}>
              <option value="">Select vehicle</option>
              {vehicles.filter((v: any) => v.customer?.id === customerId || (v as any).customerId === customerId).map((v: any) => <option key={v.id} value={v.id}>{v.registrationNumber} · {v.make} {v.model}</option>)}
            </WorkspaceSelect></label>}
          </div>
          {!customerId && <div className="formGrid">
            <label>Customer name<input value={customerName} onChange={e => setCustomerName(e.target.value)} /></label>
            <label>Customer phone<input value={customerPhone} onChange={e => setCustomerPhone(e.target.value)} /></label>
          </div>}
          <label>Services (multi-select)
            <select multiple value={selectedServices} onChange={e => setSelectedServices(Array.from(e.target.selectedOptions, o => o.value))} size={4}>
              {services.map((s: any) => <option key={s.id} value={s.id}>{s.name} · ₹{s.unitPrice}</option>)}
            </select>
          </label>
          <label>Notes<textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} /></label>
          <div className="formActions">
            <Button className="btn-primary" onClick={handleCreate}>Create booking</Button>
            <Button onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </CreateModal>

      {bookings.length === 0 && <AnimatedSurface className="panel"><p className="muted empty">No bookings match the current filter.</p></AnimatedSurface>}
      <div className="cardList">
        {bookings.map(b => (
          <div className="card" key={b.id}>
            <div className="cardHeader">
              <strong>{b.customer?.name ?? b.customerName ?? 'Walk-in'}</strong>
              <span className={`badge badge-${STATUS_COLORS[b.status] ?? 'gray'}`}>{b.status}</span>
            </div>
            <div className="cardMeta">
              <span><AppIcon name="calendar" /> {new Date(b.scheduledAt).toLocaleString()}</span>
              <span><AppIcon name="map-pin" /> {b.source}</span>
              {b.vehicle && <span><AppIcon name="forklift" /> {b.vehicle.registrationNumber}</span>}
            </div>
            {b.services?.length > 0 && <div className="cardTags">{b.services.map((s: any) => <span key={s.id} className="tag">{s.service?.name ?? s.serviceId}</span>)}</div>}
            {b.notes && <p className="cardNote">{b.notes}</p>}
            <div className="cardActions">
              {b.status === 'PENDING' && <>
                <Button className="btn-primary" onClick={() => confirm(b.id)}>Confirm</Button>
                <Button onClick={() => reject(b.id)}>Reject</Button>
              </>}
              {b.status === 'CONFIRMED' && <Button onClick={() => cancel(b.id)}>Cancel</Button>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
