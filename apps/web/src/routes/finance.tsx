import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getInvoices, getPayments, getExpenses, createExpense, getFinanceReport } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/finance')({ component: FinancePage });

function FinancePage() {
  const navigate = useNavigate();
  const shopId = getShopId();
  const [tab, setTab] = useState<'report' | 'invoices' | 'payments' | 'expenses'>('report');
  const [report, setReport] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Expense form
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expCategory, setExpCategory] = useState('');
  const [expDescription, setExpDescription] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expPaidAt, setExpPaidAt] = useState('');
  const [expReference, setExpReference] = useState('');

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, [tab, from, to, statusFilter]);

  const load = async () => {
    setLoading(true); setError('');
    try {
      if (tab === 'report') {
        setReport(await getFinanceReport(shopId, from || undefined, to || undefined));
      } else if (tab === 'invoices') {
        const params: Record<string, string> = {};
        if (statusFilter) params.status = statusFilter;
        const r = await getInvoices(shopId, params);
        setInvoices(r.data);
      } else if (tab === 'payments') {
        const params: Record<string, string> = {};
        if (from) params.from = new Date(from).toISOString();
        if (to) params.to = new Date(to).toISOString();
        const r = await getPayments(shopId, params);
        setPayments(r.data);
      } else if (tab === 'expenses') {
        const params: Record<string, string> = {};
        if (from) params.from = new Date(from).toISOString();
        if (to) params.to = new Date(to).toISOString();
        const r = await getExpenses(shopId, params);
        setExpenses(r.data);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const handleAddExpense = () => run(async () => {
    await createExpense(shopId, {
      category: expCategory,
      description: expDescription,
      amount: Number(expAmount),
      paidAt: new Date(expPaidAt).toISOString(),
      reference: expReference || undefined,
    });
    setExpCategory(''); setExpDescription(''); setExpAmount(''); setExpPaidAt(''); setExpReference('');
    setShowExpenseForm(false);
  }, 'Expense recorded');

  if (loading) return <section className="page"><p className="muted loading">Loading finance data…</p></section>;

  return (
    <section className="page">
      <div className="pageHeader">
        <div><p className="eyebrow">Shop finance</p><h1>Finance</h1></div>
        <div className="tabs">
          {(['report','invoices','payments','expenses'] as const).map(t => (
            <button key={t} className={tab === t ? 'tabActive' : ''} onClick={() => setTab(t)}>{t.charAt(0).toUpperCase() + t.slice(1)}</button>
          ))}
          <button onClick={load}>↺</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="success">{notice}</p>}

      <div className="filterRow">
        <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
        {tab === 'invoices' && <label>Status<select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All</option>
          {['OPEN','PARTIALLY_PAID','PAID','VOID'].map(s => <option key={s} value={s}>{s}</option>)}
        </select></label>}
      </div>

      {tab === 'report' && report && (
        <div>
          <div className="statsGrid">
            <div className="statCard"><span className="statLabel">Revenue (invoiced)</span><span className="statValue">₹{Number(report.revenue).toLocaleString()}</span></div>
            <div className="statCard"><span className="statLabel">Collected</span><span className="statValue">₹{Number(report.collected).toLocaleString()}</span></div>
            <div className="statCard"><span className="statLabel">Outstanding</span><span className="statValue outstanding">₹{Number(report.outstanding).toLocaleString()}</span></div>
            <div className="statCard"><span className="statLabel">GST collected</span><span className="statValue">₹{Number(report.gstCollected).toLocaleString()}</span></div>
            <div className="statCard"><span className="statLabel">Expenses</span><span className="statValue expense">₹{Number(report.expenses).toLocaleString()}</span></div>
            <div className="statCard"><span className="statLabel">Net profit</span><span className={`statValue ${Number(report.netProfit) >= 0 ? 'profit' : 'loss'}`}>₹{Number(report.netProfit).toLocaleString()}</span></div>
            <div className="statCard"><span className="statLabel">Jobs completed</span><span className="statValue">{report.jobsCompleted}</span></div>
            <div className="statCard"><span className="statLabel">Unpaid invoices</span><span className="statValue outstanding">{report.unpaidInvoices}</span></div>
          </div>
          <p className="muted">Period: {new Date(report.period.from).toLocaleDateString()} — {new Date(report.period.to).toLocaleDateString()}</p>
        </div>
      )}

      {tab === 'invoices' && (
        <div className="panel">
          {invoices.length === 0 && <p className="muted empty">No invoices.</p>}
          <table className="dataTable">
            <thead><tr><th>Invoice #</th><th>Customer</th><th>Vehicle</th><th>Total</th><th>Paid</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>
              {invoices.map((inv: any) => (
                <tr key={inv.id}>
                  <td><code>{inv.invoiceNumber ?? inv.id.slice(-8)}</code></td>
                  <td>{inv.job?.customer?.name ?? '—'}</td>
                  <td>{inv.job?.vehicle?.registrationNumber ?? '—'}</td>
                  <td>₹{Number(inv.total).toLocaleString()}</td>
                  <td>₹{Number(inv.paidAmount).toLocaleString()}</td>
                  <td><span className={`badge badge-${inv.status.toLowerCase().replace('_','-')}`}>{inv.status}</span></td>
                  <td>{new Date(inv.issuedAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && (
        <div className="panel">
          {payments.length === 0 && <p className="muted empty">No payments.</p>}
          <table className="dataTable">
            <thead><tr><th>Customer</th><th>Amount</th><th>Method</th><th>Reference</th><th>Date</th></tr></thead>
            <tbody>
              {payments.map((p: any) => (
                <tr key={p.id}>
                  <td>{p.invoice?.job?.customer?.name ?? '—'}</td>
                  <td>₹{Number(p.amount).toLocaleString()}</td>
                  <td>{p.method}</td>
                  <td>{p.reference ?? '—'}</td>
                  <td>{new Date(p.paidAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="panel">
          <div className="sectionTitle">
            <h2>Expenses</h2>
            <button className="primary" onClick={() => setShowExpenseForm(v => !v)}>+ Add expense</button>
          </div>
          {showExpenseForm && (
            <div className="formCard">
              <div className="formGrid">
                <label>Category<input value={expCategory} onChange={e => setExpCategory(e.target.value)} placeholder="e.g. Supplies" /></label>
                <label>Description<input value={expDescription} onChange={e => setExpDescription(e.target.value)} /></label>
                <label>Amount<input type="number" value={expAmount} onChange={e => setExpAmount(e.target.value)} /></label>
                <label>Paid on<input type="date" value={expPaidAt} onChange={e => setExpPaidAt(e.target.value)} /></label>
                <label>Reference<input value={expReference} onChange={e => setExpReference(e.target.value)} placeholder="Receipt #, etc." /></label>
              </div>
              <div className="formActions">
                <button className="primary" onClick={handleAddExpense}>Add expense</button>
                <button onClick={() => setShowExpenseForm(false)}>Cancel</button>
              </div>
            </div>
          )}
          {expenses.length === 0 && <p className="muted empty">No expenses recorded.</p>}
          <table className="dataTable">
            <thead><tr><th>Category</th><th>Description</th><th>Amount</th><th>Reference</th><th>Date</th><th>By</th></tr></thead>
            <tbody>
              {expenses.map((e: any) => (
                <tr key={e.id}>
                  <td>{e.category}</td>
                  <td>{e.description}</td>
                  <td>₹{Number(e.amount).toLocaleString()}</td>
                  <td>{e.reference ?? '—'}</td>
                  <td>{new Date(e.paidAt).toLocaleDateString()}</td>
                  <td>{e.recordedBy?.displayName ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
