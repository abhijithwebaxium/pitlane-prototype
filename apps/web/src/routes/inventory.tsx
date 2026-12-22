import { WorkspaceSelect } from '../WorkspaceSelect';
import { AppIcon } from '../AppIcon';
import { DataTable, SearchField, WorkspaceTabs } from '../workspace-ui';
import { useToastFeedback } from '../toasts';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getProducts, createProduct, addStockMovement, getInventoryAlerts, updateProduct } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/inventory')({ component: InventoryPage });

function InventoryPage() {
  const navigate = useNavigate();
  const shopId = getShopId();
  const [products, setProducts] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'products' | 'alerts'>('products');
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [showMovement, setShowMovement] = useState(false);

  // Product form
  const [pName, setPName] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCategory, setPCategory] = useState('');
  const [pUnit, setPUnit] = useState('pcs');
  const [pMin, setPMin] = useState('0');
  const [pInitStock, setPInitStock] = useState('0');

  // Movement form
  const [mvType, setMvType] = useState('IN');
  const [mvQty, setMvQty] = useState('');
  const [mvNote, setMvNote] = useState('');
  const [mvBatch, setMvBatch] = useState('');
  useToastFeedback(error, setError, notice, setNotice, showCreate || showMovement);

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, [query]);

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true); setError('');
    try {
      const [p, a] = await Promise.all([
        getProducts(shopId, query ? { query } : {}),
        getInventoryAlerts(shopId),
      ]);
      setProducts(p.data); setAlerts(a);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { if (showLoading) setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const handleCreate = () => run(async () => {
    await createProduct(shopId, { name: pName, sku: pSku || undefined, category: pCategory || undefined, unit: pUnit, minStock: Number(pMin), currentStock: Number(pInitStock) });
    setPName(''); setPSku(''); setPCategory(''); setPUnit('pcs'); setPMin('0'); setPInitStock('0'); setShowCreate(false);
  }, 'Product created');

  const handleMovement = (productId: string) => run(async () => {
    await addStockMovement(shopId, productId, { movementType: mvType, quantity: Number(mvQty), note: mvNote || undefined, batchNumber: mvBatch || undefined });
    setMvQty(''); setMvNote(''); setMvBatch(''); setShowMovement(false);
    // Refresh selected product
    const updated = products.find(p => p.id === productId);
    if (updated) setSelectedProduct({ ...updated, currentStock: Number(updated.currentStock) + (mvType === 'IN' || mvType === 'RETURN' ? Number(mvQty) : -Number(mvQty)) });
  }, 'Stock movement recorded');

  if (loading) return <section className="page"><p className="muted loading">Loading inventory…</p></section>;

  return (
    <section className="page">
      <AnimatedSurface className="pageHead">
        <div><p className="eyebrow">Inventory</p><h1>Products & Stock</h1></div>

      </AnimatedSurface>
      <WorkspaceTabs label="Inventory views" value={tab} onChange={setTab} actions={<Button className="btn-ghost btn-sm" onClick={() => void load()}>Refresh</Button>}
        items={[{ value: 'products', label: 'Products (' + products.length + ')' }, { value: 'alerts', label: alerts?.count > 0 ? 'Low stock (' + alerts.count + ')' : 'Low stock' }]}>




      {tab === 'products' && <>
        <div className="filterRow">
          <SearchField aria-label="Search products" placeholder="Search products…" value={query} onChange={e => setQuery(e.target.value)} />
          <Button className="btn-primary" onClick={() => { setError(''); setShowCreate(true); }}><AppIcon name="plus" /> Add product</Button>
        </div>

        <CreateModal open={showCreate} title="New product" error={error} onClose={() => setShowCreate(false)}>
            <div className="formGrid">
              <label>Name<input value={pName} onChange={e => setPName(e.target.value)} /></label>
              <label>SKU<input value={pSku} onChange={e => setPSku(e.target.value)} placeholder="Optional" /></label>
              <label>Category<input value={pCategory} onChange={e => setPCategory(e.target.value)} /></label>
              <label>Unit<input value={pUnit} onChange={e => setPUnit(e.target.value)} placeholder="pcs, L, kg…" /></label>
              <label>Min stock (alert level)<input type="number" value={pMin} onChange={e => setPMin(e.target.value)} /></label>
              <label>Opening stock<input type="number" value={pInitStock} onChange={e => setPInitStock(e.target.value)} /></label>
            </div>
            <div className="formActions">
              <Button className="btn-primary" onClick={handleCreate}>Create product</Button>
              <Button onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </CreateModal>

        <div className="splitLayout">
          <div className="listPane">
            {products.length === 0 && <p className="muted empty">No products found.</p>}
            {products.map(p => (
              <div key={p.id} className={`listItem ${selectedProduct?.id === p.id ? 'selected' : ''}`} onClick={() => setSelectedProduct(p)}>
                <div className="listItemHeader">
                  <strong>{p.name}</strong>
                  {Number(p.currentStock) <= Number(p.minStock) && <span className="badge badge-orange">Low stock</span>}
                </div>
                <div className="listItemMeta">
                  <span>Stock: <strong>{Number(p.currentStock)} {p.unit}</strong></span>
                  {p.sku && <span>SKU: {p.sku}</span>}
                  {p.category && <span>{p.category}</span>}
                </div>
              </div>
            ))}
          </div>

          {selectedProduct && (
            <AnimatedSurface className="detailPane">
              <h2>{selectedProduct.name}</h2>
              <div className="statsGrid compact">
                <div className="statCard"><span className="statLabel">Current stock</span><span className={`statValue ${Number(selectedProduct.currentStock) <= Number(selectedProduct.minStock) ? 'outstanding' : ''}`}>{Number(selectedProduct.currentStock)} {selectedProduct.unit}</span></div>
                <div className="statCard"><span className="statLabel">Min stock</span><span className="statValue">{Number(selectedProduct.minStock)} {selectedProduct.unit}</span></div>
              </div>
              {selectedProduct.sku && <p><strong>SKU:</strong> {selectedProduct.sku}</p>}
              {selectedProduct.category && <p><strong>Category:</strong> {selectedProduct.category}</p>}
              <div className="detailActions">
                <Button className="btn-primary" onClick={() => { setError(''); setShowMovement(true); }}>Record movement</Button>
                <Button onClick={() => updateProduct(shopId, selectedProduct.id, { isActive: false }).then(() => load())}>Deactivate</Button>
              </div>
              <CreateModal open={showMovement} title="Record stock movement" error={error} onClose={() => setShowMovement(false)}>
                  <div className="formGrid">
                    <label>Type<WorkspaceSelect value={mvType} onValueChange={value => setMvType(value)}>
                      {['IN','OUT','ADJUSTMENT','DAMAGE','RETURN'].map(t => <option key={t} value={t}>{t}</option>)}
                    </WorkspaceSelect></label>
                    <label>Quantity<input type="number" value={mvQty} onChange={e => setMvQty(e.target.value)} /></label>
                    <label>Batch #<input value={mvBatch} onChange={e => setMvBatch(e.target.value)} placeholder="Optional" /></label>
                    <label>Note<input value={mvNote} onChange={e => setMvNote(e.target.value)} /></label>
                  </div>
                  <div className="formActions">
                    <Button className="btn-primary" onClick={() => handleMovement(selectedProduct.id)} disabled={!mvQty}>Record</Button>
                    <Button onClick={() => setShowMovement(false)}>Cancel</Button>
                  </div>
                </CreateModal>
            </AnimatedSurface>
          )}
        </div>
      </>}

      {tab === 'alerts' && (
        <AnimatedSurface className="panel">
          {alerts?.count === 0 ? (
            <p className="muted empty">No low-stock alerts. All products are adequately stocked.</p>
          ) : (
            <>
              <p className="alertBanner"><AppIcon name="circle-alert" /> {alerts?.count} product(s) are at or below minimum stock level</p>
              <DataTable>
                <thead><tr><th>Product</th><th>Current stock</th><th>Min stock</th><th>Unit</th><th>Category</th></tr></thead>
                <tbody>
                  {alerts?.products.map((p: any) => (
                    <tr key={p.id} className="rowAlert">
                      <td><strong>{p.name}</strong></td>
                      <td className="outstanding">{Number(p.currentStock)}</td>
                      <td>{Number(p.minStock)}</td>
                      <td>{p.unit}</td>
                      <td>{p.category ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </>
          )}
        </AnimatedSurface>
      )}
      </WorkspaceTabs>
    </section>
  );
}
