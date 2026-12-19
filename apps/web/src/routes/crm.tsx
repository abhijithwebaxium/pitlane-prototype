import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getLeads, getLead, createLead, updateLead, createFollowup, createQuote, updateQuote, convertLead, getMembers } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/crm')({ component: CrmPage });

const STATUS_COLORS: Record<string, string> = {
  NEW: 'blue', CONTACTED: 'orange', INTERESTED: 'purple', QUOTED: 'teal', CONVERTED: 'green', LOST: 'red',
};

function CrmPage() {
  const navigate = useNavigate();
  const shopId = getShopId();
  const [leads, setLeads] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Create lead
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState('OTHER');
  const [notes, setNotes] = useState('');
  const [assignedMembershipId, setAssignedMembershipId] = useState('');

  // Follow-up
  const [followupNote, setFollowupNote] = useState('');
  const [followupDate, setFollowupDate] = useState('');

  // Quote
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteNote, setQuoteNote] = useState('');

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
      const [l, m] = await Promise.all([getLeads(shopId, params), getMembers(shopId)]);
      setLeads(l.data);
      setMembers(Array.isArray(m) ? m : []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Action failed'); }
  };

  const openLead = async (id: string) => {
    try { const lead = await getLead(shopId, id); setSelectedLead(lead); }
    catch (err) { setError(err instanceof Error ? err.message : 'Failed to load lead'); }
  };

  const handleCreate = () => run(async () => {
    await createLead(shopId, { name, phone, email: email || undefined, source, notes: notes || undefined, assignedMembershipId: assignedMembershipId || undefined });
    setName(''); setPhone(''); setEmail(''); setNotes(''); setAssignedMembershipId(''); setShowCreate(false);
  }, 'Lead created');

  const handleStatus = (leadId: string, status: string) => run(async () => {
    await updateLead(shopId, leadId, { status });
    if (selectedLead?.id === leadId) setSelectedLead((p: any) => ({ ...p, status }));
  }, `Lead marked ${status}`);

  const handleFollowup = (leadId: string) => run(async () => {
    await createFollowup(shopId, leadId, { note: followupNote, followUpAt: new Date(followupDate).toISOString() });
    setFollowupNote(''); setFollowupDate('');
    const lead = await getLead(shopId, leadId); setSelectedLead(lead);
  }, 'Follow-up scheduled');

  const handleQuote = (leadId: string) => run(async () => {
    await createQuote(shopId, leadId, { amount: Number(quoteAmount), note: quoteNote || undefined });
    setQuoteAmount(''); setQuoteNote('');
    const lead = await getLead(shopId, leadId); setSelectedLead(lead);
  }, 'Quote created');

  const handleConvert = (leadId: string) => run(async () => {
    if (!selectedLead) return;
    await convertLead(shopId, leadId, { customerName: selectedLead.name, customerPhone: selectedLead.phone });
    const lead = await getLead(shopId, leadId); setSelectedLead(lead);
  }, 'Lead converted to customer');

  if (loading) return <section className="page"><p className="muted loading">Loading CRM…</p></section>;

  return (
    <section className="page">
      <div className="pageHeader">
        <div><p className="eyebrow">CRM</p><h1>Leads</h1></div>
        <div className="headerActions">
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {['NEW','CONTACTED','INTERESTED','QUOTED','CONVERTED','LOST'].map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="primary" onClick={() => setShowCreate(v => !v)}>+ New lead</button>
          <button onClick={load}>↺</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {notice && <p className="success">{notice}</p>}

      {showCreate && (
        <div className="panel formCard">
          <h3>New lead</h3>
          <div className="formGrid">
            <label>Name<input value={name} onChange={e => setName(e.target.value)} /></label>
            <label>Phone<input value={phone} onChange={e => setPhone(e.target.value)} /></label>
            <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label>Source<select value={source} onChange={e => setSource(e.target.value)}>
              {['WALK_IN','REFERRAL','SOCIAL_MEDIA','GOOGLE','PHONE','OTHER'].map(s => <option key={s} value={s}>{s}</option>)}
            </select></label>
            <label>Assign to<select value={assignedMembershipId} onChange={e => setAssignedMembershipId(e.target.value)}>
              <option value="">Unassigned</option>
              {members.map((m: any) => <option key={m.id} value={m.id}>{m.user.displayName} ({m.role})</option>)}
            </select></label>
          </div>
          <label>Notes<textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} /></label>
          <div className="formActions">
            <button className="primary" onClick={handleCreate}>Create lead</button>
            <button onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="splitLayout">
        <div className="listPane">
          {leads.length === 0 && <p className="muted empty">No leads found.</p>}
          {leads.map(l => (
            <div className={`listItem ${selectedLead?.id === l.id ? 'selected' : ''}`} key={l.id} onClick={() => openLead(l.id)}>
              <div className="listItemHeader">
                <strong>{l.name}</strong>
                <span className={`badge badge-${STATUS_COLORS[l.status] ?? 'gray'}`}>{l.status}</span>
              </div>
              <div className="listItemMeta">
                <span>{l.phone}</span>
                <span>{l.source}</span>
                {l.assignedMembership && <span>→ {l.assignedMembership.user.displayName}</span>}
              </div>
            </div>
          ))}
        </div>

        {selectedLead && (
          <div className="detailPane">
            <div className="detailHeader">
              <h2>{selectedLead.name}</h2>
              <span className={`badge badge-${STATUS_COLORS[selectedLead.status] ?? 'gray'}`}>{selectedLead.status}</span>
            </div>
            <div className="detailMeta">
              <span>📞 {selectedLead.phone}</span>
              {selectedLead.email && <span>✉ {selectedLead.email}</span>}
              <span>📌 {selectedLead.source}</span>
            </div>
            {selectedLead.notes && <p className="detailNote">{selectedLead.notes}</p>}
            <div className="statusActions">
              {['CONTACTED','INTERESTED','QUOTED','LOST'].filter(s => s !== selectedLead.status).map(s => (
                <button key={s} onClick={() => handleStatus(selectedLead.id, s)}>{s}</button>
              ))}
              {selectedLead.status !== 'CONVERTED' && selectedLead.status !== 'LOST' && (
                <button className="primary" onClick={() => handleConvert(selectedLead.id)}>Convert to customer</button>
              )}
            </div>

            <h3>Follow-ups ({selectedLead.followups?.length ?? 0})</h3>
            {selectedLead.followups?.map((f: any) => (
              <div key={f.id} className="timelineItem">
                <div className="timelineDate">{new Date(f.followUpAt).toLocaleDateString()}</div>
                <p>{f.note}</p>
                {f.doneAt && <span className="badge badge-green">Done</span>}
              </div>
            ))}
            <div className="formGrid">
              <label>Note<input value={followupNote} onChange={e => setFollowupNote(e.target.value)} placeholder="Follow-up note" /></label>
              <label>Date<input type="datetime-local" value={followupDate} onChange={e => setFollowupDate(e.target.value)} /></label>
            </div>
            <button className="primary" onClick={() => handleFollowup(selectedLead.id)} disabled={!followupNote || !followupDate}>Schedule follow-up</button>

            <h3>Quotes ({selectedLead.quotes?.length ?? 0})</h3>
            {selectedLead.quotes?.map((q: any) => (
              <div key={q.id} className="timelineItem">
                <strong>₹{Number(q.amount).toLocaleString()}</strong>
                <span className={`badge badge-${q.status.toLowerCase()}`}>{q.status}</span>
                {q.status === 'DRAFT' && <>
                  <button onClick={() => updateQuote(shopId, selectedLead.id, q.id, { status: 'SENT' }).then(() => openLead(selectedLead.id))}>Send</button>
                  <button className="primary" onClick={() => updateQuote(shopId, selectedLead.id, q.id, { status: 'ACCEPTED' }).then(() => openLead(selectedLead.id))}>Accept</button>
                  <button onClick={() => updateQuote(shopId, selectedLead.id, q.id, { status: 'REJECTED' }).then(() => openLead(selectedLead.id))}>Reject</button>
                </>}
              </div>
            ))}
            <div className="formGrid">
              <label>Amount<input type="number" value={quoteAmount} onChange={e => setQuoteAmount(e.target.value)} placeholder="₹ amount" /></label>
              <label>Note<input value={quoteNote} onChange={e => setQuoteNote(e.target.value)} placeholder="Optional note" /></label>
            </div>
            <button className="primary" onClick={() => handleQuote(selectedLead.id)} disabled={!quoteAmount}>Create quote</button>
          </div>
        )}
      </div>
    </section>
  );
}
