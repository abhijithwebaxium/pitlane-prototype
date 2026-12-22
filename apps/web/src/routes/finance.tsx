import { WorkspaceSelect } from '../WorkspaceSelect';
import { AppIcon } from '../AppIcon';
import { DataTable, WorkspaceTabs } from '../workspace-ui';
import { useToastFeedback } from '../toasts';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getInvoices, getPayments, getExpenses, createExpense, getFinanceReport, getJobs } from '../api';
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
  const [analyticsJobs, setAnalyticsJobs] = useState<any[]>([]);

  // Expense form
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [expCategory, setExpCategory] = useState('');
  const [expDescription, setExpDescription] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expPaidAt, setExpPaidAt] = useState('');
  const [expReference, setExpReference] = useState('');
  useToastFeedback(error, setError, notice, setNotice, showExpenseForm);

  useEffect(() => {
    if (!isLoggedIn()) { navigate({ to: '/login' }); return; }
    if (!shopId) { navigate({ to: '/shops' }); return; }
    load();
  }, [tab, from, to, statusFilter]);

  const load = async (showLoading = true) => {
    if (showLoading) setLoading(true); setError('');
    try {
      if (tab === 'report') {
        const [financeReport, jobResult] = await Promise.all([getFinanceReport(shopId, from || undefined, to || undefined), getJobs(shopId, { page: '1' })]);
        setReport(financeReport); setAnalyticsJobs(jobResult.data);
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
    finally { if (showLoading) setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };
  const completedJobs = analyticsJobs.filter(j => j.status === 'COMPLETED' && j.createdAt && j.completedAt);
  const averageCompletionHours = completedJobs.length ? completedJobs.reduce((sum, j) => sum + (new Date(j.completedAt).getTime() - new Date(j.createdAt).getTime()) / 3600000, 0) / completedJobs.length : 0;
  const technicianPerformance = Object.entries(analyticsJobs.reduce((counts: Record<string, number>, job: any) => { const name = job.assignedTo?.user?.displayName ?? 'Unassigned'; counts[name] = (counts[name] ?? 0) + 1; return counts; }, {}));
  const serviceRevenue = Object.entries(analyticsJobs.flatMap((job: any) => job.services ?? []).reduce((totals: Record<string, number>, service: any) => { totals[service.serviceNameSnapshot] = (totals[service.serviceNameSnapshot] ?? 0) + Number(service.lineTotal ?? 0); return totals; }, {}));
  const dailyThroughput = Object.entries(analyticsJobs.reduce((totals: Record<string, number>, job: any) => { const day = job.createdAt ? new Date(job.createdAt).toLocaleDateString('en-IN') : 'Unknown'; totals[day] = (totals[day] ?? 0) + 1; return totals; }, {}));
  const customerCounts = Object.values(analyticsJobs.reduce((counts: Record<string, number>, job: any) => { if (job.customer?.id) counts[job.customer.id] = (counts[job.customer.id] ?? 0) + 1; return counts; }, {})) as number[];
  const retentionRate = customerCounts.length ? (customerCounts.filter(count => count > 1).length / customerCounts.length) * 100 : 0;
  const exportReport = () => { const blob = new Blob([JSON.stringify({ report, jobs: analyticsJobs, technicianPerformance, serviceRevenue }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'pitlane-report.json'; link.click(); URL.revokeObjectURL(url); };
  const exportCsv = () => { const rows = [['Registration', 'Customer', 'Status', 'Technician', 'Services'], ...analyticsJobs.map(job => [job.vehicle?.registrationNumber ?? '', job.customer?.name ?? '', job.status ?? '', job.assignedTo?.user?.displayName ?? 'Unassigned', (job.services ?? []).map((s: any) => s.serviceNameSnapshot).join('; ')] )]; const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n'); const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'pitlane-jobs-report.csv'; link.click(); URL.revokeObjectURL(url); };
  const setPreset = (days: number) => { const end = new Date(); const start = new Date(); start.setDate(end.getDate() - (days - 1)); setFrom(start.toISOString().slice(0, 10)); setTo(end.toISOString().slice(0, 10)); };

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
  const downloadReceipt = (invoice: any) => { const receipt = { receiptNumber: `R-${invoice.invoiceNumber ?? invoice.id.slice(-8)}`, invoiceNumber: invoice.invoiceNumber, customer: invoice.job?.customer?.name, vehicle: invoice.job?.vehicle?.registrationNumber, total: Number(invoice.total), paid: Number(invoice.paidAmount), balance: Math.max(0, Number(invoice.total) - Number(invoice.paidAmount)), payments: invoice.payments ?? [], issuedAt: invoice.issuedAt }; const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${receipt.receiptNumber}.json`; link.click(); URL.revokeObjectURL(url); };
  const printReceipt = (invoice: any) => { const popup = window.open('', '_blank', 'width=720,height=720'); if (!popup) return; popup.document.write(`<html><head><title>Receipt ${invoice.invoiceNumber ?? invoice.id.slice(-8)}</title><style>body{font-family:Arial;padding:32px;color:#172018}h1{margin-bottom:4px}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:8px;border-bottom:1px solid #ddd}.total{font-size:20px;font-weight:bold}</style></head><body><h1>Pitlane Receipt</h1><p>Receipt: R-${invoice.invoiceNumber ?? invoice.id.slice(-8)}</p><p>Customer: ${invoice.job?.customer?.name ?? ''}<br>Vehicle: ${invoice.job?.vehicle?.registrationNumber ?? ''}</p><table><tr><td>Total</td><td class="total">₹${Number(invoice.total).toLocaleString('en-IN')}</td></tr><tr><td>Paid</td><td>₹${Number(invoice.paidAmount).toLocaleString('en-IN')}</td></tr><tr><td>Balance</td><td>₹${Math.max(0, Number(invoice.total) - Number(invoice.paidAmount)).toLocaleString('en-IN')}</td></tr></table><p>Issued ${new Date(invoice.issuedAt).toLocaleString('en-IN')}</p><script>window.print()</script></body></html>`); popup.document.close(); };

  return (
    <section className="page">
      <AnimatedSurface className="pageHead">
        <div><p className="eyebrow">Shop finance</p><h1>Finance</h1></div>

      </AnimatedSurface>
      <WorkspaceTabs label="Finance views" value={tab} onChange={setTab} actions={<Button className="btn-ghost btn-sm" onClick={() => void load()}>Refresh</Button>}
        items={[{ value: 'report', label: 'Report' }, { value: 'invoices', label: 'Invoices' }, { value: 'payments', label: 'Payments' }, { value: 'expenses', label: 'Expenses' }]}>




      <div className="filterRow">
        <Button className="btn-ghost btn-sm" onClick={() => setPreset(1)}>Today</Button><Button className="btn-ghost btn-sm" onClick={() => setPreset(7)}>7 days</Button><Button className="btn-ghost btn-sm" onClick={() => setPreset(30)}>30 days</Button>
        <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
        {tab === 'invoices' && <label>Status<WorkspaceSelect value={statusFilter} onValueChange={value => setStatusFilter(value)}>
          <option value="">All</option>
          {['OPEN','PARTIALLY_PAID','PAID','VOID'].map(s => <option key={s} value={s}>{s}</option>)}
        </WorkspaceSelect></label>}
      </div>

      {loading && <p className="muted loading" role="status">Loading finance data…</p>}

      {!loading && tab === 'report' && report && (
        <div>
          <div className="pageHeadRight"><Button className="btn-ghost btn-sm" onClick={exportReport}>Export JSON</Button><Button className="btn-ghost btn-sm" onClick={exportCsv}>Export CSV</Button></div>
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
          <div className="statsGrid">
            <div className="statCard"><span className="statLabel">Jobs in period</span><span className="statValue">{analyticsJobs.length}</span></div>
            <div className="statCard"><span className="statLabel">Active jobs</span><span className="statValue">{analyticsJobs.filter(j => !['COMPLETED','CANCELLED'].includes(j.status)).length}</span></div>
            <div className="statCard"><span className="statLabel">Technicians active</span><span className="statValue">{new Set(analyticsJobs.map(j => j.assignedTo?.id).filter(Boolean)).size}</span></div>
            <div className="statCard"><span className="statLabel">Repeat customers</span><span className="statValue">{Object.values(analyticsJobs.reduce((counts: Record<string, number>, job: any) => { const id = job.customer?.id; if (id) counts[id] = (counts[id] ?? 0) + 1; return counts; }, {})).filter((count: any) => count > 1).length}</span></div>
            <div className="statCard"><span className="statLabel">Average completion</span><span className="statValue">{averageCompletionHours.toFixed(1)}h</span></div>
            <div className="statCard"><span className="statLabel">Customer retention</span><span className="statValue">{retentionRate.toFixed(1)}%</span></div>
          </div>
          <div className="splitLayout"><AnimatedSurface className="panel"><div className="panelHead"><span className="panelTitle">Technician performance</span></div>{technicianPerformance.map(([name, count]) => <div className="jobRow" key={name}><strong>{name}</strong><span>{count} jobs</span></div>)}</AnimatedSurface><AnimatedSurface className="panel"><div className="panelHead"><span className="panelTitle">Service revenue</span></div>{serviceRevenue.map(([name, total]) => <div className="jobRow" key={name}><strong>{name}</strong><span>₹{Number(total).toLocaleString('en-IN')}</span></div>)}</AnimatedSurface></div><AnimatedSurface className="panel"><div className="panelHead"><span className="panelTitle">Daily throughput</span></div>{dailyThroughput.map(([day, count]) => <div className="jobRow" key={day}><strong>{day}</strong><span>{count} jobs</span></div>)}</AnimatedSurface>
        </div>
      )}

      {!loading && tab === 'invoices' && (
        <AnimatedSurface className="panel">
          {invoices.length === 0 && <p className="muted empty">No invoices.</p>}
          <DataTable>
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
                  <td>{new Date(inv.issuedAt).toLocaleDateString()}</td><td><Button className="btn-ghost btn-sm" onClick={() => downloadReceipt(inv)}>JSON</Button><Button className="btn-ghost btn-sm" onClick={() => printReceipt(inv)}>Print/PDF</Button></td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        </AnimatedSurface>
      )}

      {!loading && tab === 'payments' && (
        <AnimatedSurface className="panel">
          {payments.length === 0 && <p className="muted empty">No payments.</p>}
          <DataTable>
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
          </DataTable>
        </AnimatedSurface>
      )}

      {!loading && tab === 'expenses' && (
        <AnimatedSurface className="panel">
          <div className="sectionTitle">
            <h2>Expenses</h2>
            <Button className="btn-primary" onClick={() => { setError(''); setShowExpenseForm(true); }}><AppIcon name="plus" /> Add expense</Button>
          </div>
          <CreateModal open={showExpenseForm} title="Record expense" error={error} onClose={() => setShowExpenseForm(false)}>
              <div className="formGrid">
                <label>Category<input value={expCategory} onChange={e => setExpCategory(e.target.value)} placeholder="e.g. Supplies" /></label>
                <label>Description<input value={expDescription} onChange={e => setExpDescription(e.target.value)} /></label>
                <label>Amount<input type="number" value={expAmount} onChange={e => setExpAmount(e.target.value)} /></label>
                <label>Paid on<input type="date" value={expPaidAt} onChange={e => setExpPaidAt(e.target.value)} /></label>
                <label>Reference<input value={expReference} onChange={e => setExpReference(e.target.value)} placeholder="Receipt #, etc." /></label>
              </div>
              <div className="formActions">
                <Button className="btn-primary" onClick={handleAddExpense}>Add expense</Button>
                <Button onClick={() => setShowExpenseForm(false)}>Cancel</Button>
              </div>
            </CreateModal>
          {expenses.length === 0 && <p className="muted empty">No expenses recorded.</p>}
          <DataTable>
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
          </DataTable>
        </AnimatedSurface>
      )}
      </WorkspaceTabs>
    </section>
  );
}
