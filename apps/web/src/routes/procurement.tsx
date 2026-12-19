import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getVendors, createVendor, getPurchaseOrders, createPurchaseOrder, receivePurchaseOrder, updatePurchaseOrder, getProducts } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/procurement')({ component: ProcurementPage });

function ProcurementPage() {
  const navigate = useNavigate();
  const shopId = getShopId();
  const [tab, setTab] = useState<'orders' | 'vendors'>('orders');
  const [pos, setPos] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedPO, setSelectedPO] = useState<any>(null);

  // Vendor form
  const [showVendorForm, setShowVendorForm] = useState(false);
  const [vName, setVName] = useState('');
  const [vContact, setVContact] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vEmail, setVEmail] = useState('');

  // PO form
  const [showPOForm, setShowPOForm] = useState(false);
  const [poVendorId, setPoVendorId] = useState('');
  const [poDelivery, setPoDelivery] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<{ productId: string; quantity: string; unitPrice: string }[]>([{ productId: '', quantity: '', unitPrice: '' }]);

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, []);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [v, p, o] = await Promise.all([getVendors(shopId), getProducts(shopId), getPurchaseOrders(shopId)]);
      setVendors(Array.isArray(v) ? v : []);
      setProducts(p.data);
      setPos(o.data);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const handleCreateVendor = () => run(async () => {
    await createVendor(shopId, { name: vName, contactName: vContact || undefined, phone: vPhone || undefined, email: vEmail || undefined });
    setVName(''); setVContact(''); setVPhone(''); setVEmail(''); setShowVendorForm(false);
  }, 'Vendor added');

  const handleCreatePO = () => run(async () => {
    const items = poItems.filter(i => i.productId && i.quantity && i.unitPrice).map(i => ({
      productId: i.productId,
      quantity: Number(i.quantity),
      unitPrice: Number(i.unitPrice),
    }));
    if (items.length === 0) throw new Error('Add at least one item');
    await createPurchaseOrder(shopId, {
      vendorId: poVendorId,
      expectedDeliveryDate: poDelivery ? new Date(poDelivery).toISOString() : undefined,
      notes: poNotes || undefined,
      items,
    });
    setPoVendorId(''); setPoDelivery(''); setPoNotes(''); setPoItems([{ productId: '', quantity: '', unitPrice: '' }]); setShowPOForm(false);
  }, 'Purchase order created');

  const markOrdered = (poId: string) => run(() => updatePurchaseOrder(shopId, poId, { status: 'ORDERED' }), 'PO marked as ordered');
  const receive = (po: any) => {
    // Quick receive all items in full
    const items = po.items?.map((item: any) => ({
      poItemId: item.id,
      receivedQuantity: Number(item.quantity) - Number(item.receivedQuantity),
    })).filter((item: any) => item.receivedQuantity > 0);
    if (items?.length > 0) {
      run(() => receivePurchaseOrder(shopId, po.id, items), 'PO received');
    }
  };

  if (loading) return <section className="page"><p className="muted loading">Loading procurement…</p></section>;

  return (
    <section className="page">
      <div className="pageHeader">
        <div><p className="eyebrow">Procurement</p><h1>Purchase Orders & Vendors</h1></div>
        <div className="tabs">
          <button className={tab === 'orders' ? 'tabActive' : ''} onClick={() => setTab('orders')}>Orders ({pos.length})</button>
          <button className={tab === 'vendors' ? 'tabActive' : ''} onClick={() => setTab('vendors')}>Vendors ({vendors.length})</button>
          <button onClick={load}>↺</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="success">{notice}</p>}

      {tab === 'vendors' && <>
        <div className="filterRow">
          <button className="primary" onClick={() => setShowVendorForm(v => !v)}>+ Add vendor</button>
        </div>
        {showVendorForm && (
          <div className="panel formCard">
            <div className="formGrid">
              <label>Vendor name<input value={vName} onChange={e => setVName(e.target.value)} /></label>
              <label>Contact person<input value={vContact} onChange={e => setVContact(e.target.value)} /></label>
              <label>Phone<input value={vPhone} onChange={e => setVPhone(e.target.value)} /></label>
              <label>Email<input value={vEmail} onChange={e => setVEmail(e.target.value)} /></label>
            </div>
            <div className="formActions">
              <button className="primary" onClick={handleCreateVendor}>Add vendor</button>
              <button onClick={() => setShowVendorForm(false)}>Cancel</button>
            </div>
          </div>
        )}
        {vendors.length === 0 && <div className="panel"><p className="muted empty">No vendors yet.</p></div>}
        <table className="dataTable">
          <thead><tr><th>Name</th><th>Contact</th><th>Phone</th><th>Email</th></tr></thead>
          <tbody>
            {vendors.map((v: any) => (
              <tr key={v.id}><td><strong>{v.name}</strong></td><td>{v.contactName ?? '—'}</td><td>{v.phone ?? '—'}</td><td>{v.email ?? '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </>}

      {tab === 'orders' && <>
        <div className="filterRow">
          <button className="primary" onClick={() => setShowPOForm(v => !v)}>+ New purchase order</button>
        </div>
        {showPOForm && (
          <div className="panel formCard">
            <h3>New Purchase Order</h3>
            <div className="formGrid">
              <label>Vendor<select value={poVendorId} onChange={e => setPoVendorId(e.target.value)}>
                <option value="">Select vendor</option>
                {vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select></label>
              <label>Expected delivery<input type="date" value={poDelivery} onChange={e => setPoDelivery(e.target.value)} /></label>
            </div>
            <label>Notes<textarea value={poNotes} onChange={e => setPoNotes(e.target.value)} rows={2} /></label>
            <h4>Items</h4>
            {poItems.map((item, i) => (
              <div key={i} className="formGrid poItemRow">
                <select value={item.productId} onChange={e => { const copy = [...poItems]; copy[i].productId = e.target.value; setPoItems(copy); }}>
                  <option value="">Select product</option>
                  {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input type="number" placeholder="Qty" value={item.quantity} onChange={e => { const copy = [...poItems]; copy[i].quantity = e.target.value; setPoItems(copy); }} />
                <input type="number" placeholder="Unit price" value={item.unitPrice} onChange={e => { const copy = [...poItems]; copy[i].unitPrice = e.target.value; setPoItems(copy); }} />
                <button onClick={() => setPoItems(poItems.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <button onClick={() => setPoItems([...poItems, { productId: '', quantity: '', unitPrice: '' }])}>+ Add item</button>
            <div className="formActions">
              <button className="primary" onClick={handleCreatePO}>Create PO</button>
              <button onClick={() => setShowPOForm(false)}>Cancel</button>
            </div>
          </div>
        )}
        <div className="splitLayout">
          <div className="listPane">
            {pos.length === 0 && <p className="muted empty">No purchase orders.</p>}
            {pos.map(po => (
              <div key={po.id} className={`listItem ${selectedPO?.id === po.id ? 'selected' : ''}`} onClick={() => setSelectedPO(po)}>
                <div className="listItemHeader">
                  <strong>{po.poNumber}</strong>
                  <span className={`badge badge-${po.status.toLowerCase().replace('_','-')}`}>{po.status}</span>
                </div>
                <div className="listItemMeta">
                  <span>{po.vendor?.name}</span>
                  <span>₹{Number(po.totalAmount).toLocaleString()}</span>
                  {po.expectedDeliveryDate && <span>Due: {new Date(po.expectedDeliveryDate).toLocaleDateString()}</span>}
                </div>
              </div>
            ))}
          </div>
          {selectedPO && (
            <div className="detailPane">
              <h2>{selectedPO.poNumber}</h2>
              <p><strong>Vendor:</strong> {selectedPO.vendor?.name}</p>
              <p><strong>Status:</strong> <span className={`badge badge-${selectedPO.status.toLowerCase().replace('_','-')}`}>{selectedPO.status}</span></p>
              <p><strong>Total:</strong> ₹{Number(selectedPO.totalAmount).toLocaleString()}</p>
              {selectedPO.expectedDeliveryDate && <p><strong>Expected:</strong> {new Date(selectedPO.expectedDeliveryDate).toLocaleDateString()}</p>}
              <h3>Items</h3>
              <table className="dataTable">
                <thead><tr><th>Product</th><th>Ordered</th><th>Received</th><th>Unit price</th></tr></thead>
                <tbody>
                  {selectedPO.items?.map((item: any) => (
                    <tr key={item.id}>
                      <td>{item.product?.name ?? item.productId}</td>
                      <td>{Number(item.quantity)}</td>
                      <td>{Number(item.receivedQuantity)}</td>
                      <td>₹{Number(item.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="detailActions">
                {selectedPO.status === 'DRAFT' && <button className="primary" onClick={() => markOrdered(selectedPO.id)}>Mark as ordered</button>}
                {['ORDERED','PARTIALLY_RECEIVED'].includes(selectedPO.status) && <button className="primary" onClick={() => receive(selectedPO)}>Receive all</button>}
              </div>
            </div>
          )}
        </div>
      </>}
    </section>
  );
}
