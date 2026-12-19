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

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, [statusFilter]);

  const load = async () => {
    setLoading(true); setError('');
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
    finally { setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(); }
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
      <div className="pageHeader">
        <div><p className="eyebrow">Shop operations</p><h1>Bookings</h1><p>{total} total bookings</p></div>
        <div className="headerActions">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {['PENDING','CONFIRMED','REJECTED','CANCELLED','COMPLETED'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="primary" onClick={() => setShowCreate(v => !v)}>+ New booking</button>
          <button onClick={load}>↺</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="success">{notice}</p>}

      {showCreate && (
        <div className="panel formCard">
          <h3>New booking</h3>
          <div className="formGrid">
            <label>Scheduled date/time<input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)} /></label>
            <label>Source<select value={source} onChange={e => setSource(e.target.value)}>
              {['WALK_IN','PHONE','WHATSAPP','WEB','APP'].map(s => <option key={s} value={s}>{s}</option>)}
            </select></label>
          </div>
          <div className="formGrid">
            <label>Existing customer (optional)<select value={customerId} onChange={e => { setCustomerId(e.target.value); setVehicleId(''); }}>
              <option value="">Walk-in / new</option>
              {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>)}
            </select></label>
            {customerId && <label>Vehicle<select value={vehicleId} onChange={e => setVehicleId(e.target.value)}>
              <option value="">Select vehicle</option>
              {vehicles.filter((v: any) => v.customer?.id === customerId || (v as any).customerId === customerId).map((v: any) => <option key={v.id} value={v.id}>{v.registrationNumber} · {v.make} {v.model}</option>)}
            </select></label>}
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
            <button className="primary" onClick={handleCreate}>Create booking</button>
            <button onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </div>
      )}

      {bookings.length === 0 && <div className="panel"><p className="muted empty">No bookings match the current filter.</p></div>}
      <div className="cardList">
        {bookings.map(b => (
          <div className="card" key={b.id}>
            <div className="cardHeader">
              <strong>{b.customer?.name ?? b.customerName ?? 'Walk-in'}</strong>
              <span className={`badge badge-${STATUS_COLORS[b.status] ?? 'gray'}`}>{b.status}</span>
            </div>
            <div className="cardMeta">
              <span>📅 {new Date(b.scheduledAt).toLocaleString()}</span>
              <span>📌 {b.source}</span>
              {b.vehicle && <span>🚗 {b.vehicle.registrationNumber}</span>}
            </div>
            {b.services?.length > 0 && <div className="cardTags">{b.services.map((s: any) => <span key={s.id} className="tag">{s.service?.name ?? s.serviceId}</span>)}</div>}
            {b.notes && <p className="cardNote">{b.notes}</p>}
            <div className="cardActions">
              {b.status === 'PENDING' && <>
                <button className="primary" onClick={() => confirm(b.id)}>Confirm</button>
                <button onClick={() => reject(b.id)}>Reject</button>
              </>}
              {b.status === 'CONFIRMED' && <button onClick={() => cancel(b.id)}>Cancel</button>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
