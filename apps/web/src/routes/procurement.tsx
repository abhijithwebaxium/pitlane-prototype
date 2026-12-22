import { WorkspaceSelect } from '../WorkspaceSelect';
import { AppIcon } from '../AppIcon';
import { DataTable, WorkspaceTabs } from '../workspace-ui';
import { useToastFeedback } from '../toasts';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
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
  useToastFeedback(error, setError, notice, setNotice, showVendorForm || showPOForm);

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, []);

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true); setError('');
    try {
      const [v, p, o] = await Promise.all([getVendors(shopId), getProducts(shopId), getPurchaseOrders(shopId)]);
      setVendors(Array.isArray(v) ? v : []);
      setProducts(p.data);
      setPos(o.data);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { if (showLoading) setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(false); }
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
      <AnimatedSurface className="pageHead">
        <div><p className="eyebrow">Procurement</p><h1>Purchase Orders & Vendors</h1></div>

      </AnimatedSurface>
      <WorkspaceTabs label="Procurement views" value={tab} onChange={setTab}
        items={[{ value: 'orders', label: 'Orders (' + pos.length + ')' }, { value: 'vendors', label: 'Vendors (' + vendors.length + ')' }]}>




      {tab === 'vendors' && <>
        <div className="filterRow">
          <Button className="btn-primary" onClick={() => { setError(''); setShowVendorForm(true); }}><AppIcon name="plus" /> Add vendor</Button>
        </div>
        <CreateModal open={showVendorForm} title="New vendor" error={error} onClose={() => setShowVendorForm(false)}>
            <div className="formGrid">
              <label>Vendor name<input value={vName} onChange={e => setVName(e.target.value)} /></label>
              <label>Contact person<input value={vContact} onChange={e => setVContact(e.target.value)} /></label>
              <label>Phone<input value={vPhone} onChange={e => setVPhone(e.target.value)} /></label>
              <label>Email<input value={vEmail} onChange={e => setVEmail(e.target.value)} /></label>
            </div>
            <div className="formActions">
              <Button className="btn-primary" onClick={handleCreateVendor}>Add vendor</Button>
              <Button onClick={() => setShowVendorForm(false)}>Cancel</Button>
            </div>
          </CreateModal>
        {vendors.length === 0 && <AnimatedSurface className="panel"><p className="muted empty">No vendors yet.</p></AnimatedSurface>}
        <DataTable>
          <thead><tr><th>Name</th><th>Contact</th><th>Phone</th><th>Email</th></tr></thead>
          <tbody>
            {vendors.map((v: any) => (
              <tr key={v.id}><td><strong>{v.name}</strong></td><td>{v.contactName ?? '—'}</td><td>{v.phone ?? '—'}</td><td>{v.email ?? '—'}</td></tr>
            ))}
          </tbody>
        </DataTable>
      </>}

      {tab === 'orders' && <>
        <div className="filterRow">
          <Button className="btn-primary" onClick={() => { setError(''); setShowPOForm(true); }}><AppIcon name="plus" /> New purchase order</Button>
        </div>
        <CreateModal open={showPOForm} title="New purchase order" error={error} onClose={() => setShowPOForm(false)}>
            <div className="formGrid">
              <label>Vendor<WorkspaceSelect value={poVendorId} onValueChange={value => setPoVendorId(value)}>
                <option value="">Select vendor</option>
                {vendors.map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </WorkspaceSelect></label>
              <label>Expected delivery<input type="date" value={poDelivery} onChange={e => setPoDelivery(e.target.value)} /></label>
            </div>
            <label>Notes<textarea value={poNotes} onChange={e => setPoNotes(e.target.value)} rows={2} /></label>
            <h4>Items</h4>
            {poItems.map((item, i) => (
              <div key={i} className="formGrid poItemRow">
                <WorkspaceSelect value={item.productId} onValueChange={value => { const copy = [...poItems]; copy[i].productId = value; setPoItems(copy); }}>
                  <option value="">Select product</option>
                  {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </WorkspaceSelect>
                <input type="number" placeholder="Qty" value={item.quantity} onChange={e => { const copy = [...poItems]; copy[i].quantity = e.target.value; setPoItems(copy); }} />
                <input type="number" placeholder="Unit price" value={item.unitPrice} onChange={e => { const copy = [...poItems]; copy[i].unitPrice = e.target.value; setPoItems(copy); }} />
                <Button onClick={() => setPoItems(poItems.filter((_, j) => j !== i))}><AppIcon name="x" /></Button>
              </div>
            ))}
            <Button onClick={() => setPoItems([...poItems, { productId: '', quantity: '', unitPrice: '' }])}><AppIcon name="plus" /> Add item</Button>
            <div className="formActions">
              <Button className="btn-primary" onClick={handleCreatePO}>Create PO</Button>
              <Button onClick={() => setShowPOForm(false)}>Cancel</Button>
            </div>
          </CreateModal>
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
            <AnimatedSurface className="detailPane">
              <h2>{selectedPO.poNumber}</h2>
              <p><strong>Vendor:</strong> {selectedPO.vendor?.name}</p>
              <p><strong>Status:</strong> <span className={`badge badge-${selectedPO.status.toLowerCase().replace('_','-')}`}>{selectedPO.status}</span></p>
              <p><strong>Total:</strong> ₹{Number(selectedPO.totalAmount).toLocaleString()}</p>
              {selectedPO.expectedDeliveryDate && <p><strong>Expected:</strong> {new Date(selectedPO.expectedDeliveryDate).toLocaleDateString()}</p>}
              <h3>Items</h3>
              <DataTable>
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
              </DataTable>
              <div className="detailActions">
                {selectedPO.status === 'DRAFT' && <Button className="btn-primary" onClick={() => markOrdered(selectedPO.id)}>Mark as ordered</Button>}
                {['ORDERED','PARTIALLY_RECEIVED'].includes(selectedPO.status) && <Button className="btn-primary" onClick={() => receive(selectedPO)}>Receive all</Button>}
              </div>
            </AnimatedSurface>
          )}
        </div>
      </>}
      </WorkspaceTabs>
    </section>
  );
}
