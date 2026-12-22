import { WorkspaceSelect } from '../WorkspaceSelect';
import { AppIcon } from '../AppIcon';
import { useToastFeedback } from '../toasts';
import { AnimatedSurface, Button, CreateModal } from '../animated-ui';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { getLeads, getLead, createLead, updateLead, createFollowup, completeFollowup, createQuote, updateQuote, convertLead, getMembers } from '../api';
import { getShopId, isLoggedIn } from '../auth';

export const Route = createFileRoute('/crm')({ component: CrmPage });

const STATUS_COLORS: Record<string, string> = {
  NEW: 'blue', CONTACTED: 'orange', INTERESTED: 'purple', QUOTED: 'teal', CONVERTED: 'green', LOST: 'red',
};

function CrmPage() {
  const [leadAction, setLeadAction] = useState<'followup' | 'quote' | null>(null);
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
  useToastFeedback(error, setError, notice, setNotice, showCreate || leadAction !== null);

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
      const [l, m] = await Promise.all([getLeads(shopId, params), getMembers(shopId)]);
      setLeads(l.data);
      setMembers(Array.isArray(m) ? m : []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load'); }
    finally { if (showLoading) setLoading(false); }
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    try { setError(''); await action(); setNotice(message); await load(false); }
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
    setFollowupNote(''); setFollowupDate(''); setLeadAction(null);
    const lead = await getLead(shopId, leadId); setSelectedLead(lead);
  }, 'Follow-up scheduled');

  const handleQuote = (leadId: string) => run(async () => {
    await createQuote(shopId, leadId, { amount: Number(quoteAmount), note: quoteNote || undefined });
    setQuoteAmount(''); setQuoteNote(''); setLeadAction(null);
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
      <AnimatedSurface className="pageHead">
        <div><p className="eyebrow">CRM</p><h1>Leads</h1></div>
        <div className="pageHeadRight">
          <WorkspaceSelect value={statusFilter} onValueChange={value => setStatusFilter(value)}>
            <option value="">All statuses</option>
            {['NEW','CONTACTED','INTERESTED','QUOTED','CONVERTED','LOST'].map(s => <option key={s} value={s}>{s}</option>)}
          </WorkspaceSelect>
          <Button className="btn-primary" onClick={() => { setError(''); setShowCreate(true); }}><AppIcon name="plus" /> New lead</Button>
          <Button onClick={() => void load()} aria-label="Refresh"><AppIcon name="refresh-cw" /></Button>
        </div>
      </AnimatedSurface>



      <CreateModal open={showCreate} title="New lead" error={error} onClose={() => setShowCreate(false)}>
          <div className="formGrid">
            <label>Name<input value={name} onChange={e => setName(e.target.value)} /></label>
            <label>Phone<input value={phone} onChange={e => setPhone(e.target.value)} /></label>
            <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label>Source<WorkspaceSelect value={source} onValueChange={value => setSource(value)}>
              {['WALK_IN','REFERRAL','SOCIAL_MEDIA','GOOGLE','PHONE','OTHER'].map(s => <option key={s} value={s}>{s}</option>)}
            </WorkspaceSelect></label>
            <label>Assign to<WorkspaceSelect value={assignedMembershipId} onValueChange={value => setAssignedMembershipId(value)}>
              <option value="">Unassigned</option>
              {members.map((m: any) => <option key={m.id} value={m.id}>{m.user.displayName} ({m.role})</option>)}
            </WorkspaceSelect></label>
          </div>
          <label>Notes<textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} /></label>
          <div className="formActions">
            <Button className="btn-primary" onClick={handleCreate}>Create lead</Button>
            <Button onClick={() => setShowCreate(false)}>Cancel</Button>
          </div>
        </CreateModal>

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
          <AnimatedSurface className="detailPane">
            <div className="detailHeader">
              <h2>{selectedLead.name}</h2>
              <span className={`badge badge-${STATUS_COLORS[selectedLead.status] ?? 'gray'}`}>{selectedLead.status}</span>
            </div>
            <div className="detailMeta">
              <span><AppIcon name="phone" /> {selectedLead.phone}</span>
              {selectedLead.email && <span><AppIcon name="mail" /> {selectedLead.email}</span>}
              <span><AppIcon name="map-pin" /> {selectedLead.source}</span>
            </div>
            {selectedLead.notes && <p className="detailNote">{selectedLead.notes}</p>}
            <div className="statusActions">
              {['CONTACTED','INTERESTED','QUOTED','LOST'].filter(s => s !== selectedLead.status).map(s => (
                <Button key={s} onClick={() => handleStatus(selectedLead.id, s)}>{s}</Button>
              ))}
              {selectedLead.status !== 'CONVERTED' && selectedLead.status !== 'LOST' && (
                <Button className="btn-primary" onClick={() => handleConvert(selectedLead.id)}>Convert to customer</Button>
              )}
            </div>

            <h3>Follow-ups ({selectedLead.followups?.length ?? 0})</h3>
            {selectedLead.followups?.map((f: any) => (
                <div key={f.id} className="timelineItem">
                <div className="timelineDate">{new Date(f.followUpAt).toLocaleDateString()}</div>
                <p>{f.note}</p>
                {f.doneAt ? <span className="badge badge-green">Done</span> : <><span className={`badge ${new Date(f.followUpAt) < new Date() ? 'badge-red' : 'badge-orange'}`}>{new Date(f.followUpAt) < new Date() ? 'Overdue' : 'Pending'}</span><Button className="btn-ghost btn-sm" onClick={() => run(async () => { await completeFollowup(shopId, selectedLead.id, f.id); setSelectedLead(await getLead(shopId, selectedLead.id)); }, 'Follow-up completed')}>Mark done</Button></>}
              </div>
            ))}
            <Button className="btn-primary" onClick={() => { setError(''); setLeadAction('followup'); }}>Schedule follow-up</Button>
            <CreateModal open={leadAction === 'followup'} title="Schedule follow-up" error={error} onClose={() => setLeadAction(null)}>
                <div className="formGrid">
                  <label>Note<input value={followupNote} onChange={e => setFollowupNote(e.target.value)} placeholder="Follow-up note" /></label>
                  <label>Date<input type="datetime-local" value={followupDate} onChange={e => setFollowupDate(e.target.value)} /></label>
                </div>
                <Button className="btn-primary" onClick={() => handleFollowup(selectedLead.id)} disabled={!followupNote || !followupDate}>Schedule follow-up</Button>
              </CreateModal>

            <h3>Quotes ({selectedLead.quotes?.length ?? 0})</h3>
            {selectedLead.quotes?.map((q: any) => (
              <div key={q.id} className="timelineItem">
                <strong>₹{Number(q.amount).toLocaleString()}</strong>
                <span className={`badge badge-${q.status.toLowerCase()}`}>{q.status}</span>
                {q.status === 'DRAFT' && <>
                  <Button onClick={() => updateQuote(shopId, selectedLead.id, q.id, { status: 'SENT' }).then(() => openLead(selectedLead.id))}>Send</Button>
                  <Button className="btn-primary" onClick={() => updateQuote(shopId, selectedLead.id, q.id, { status: 'ACCEPTED' }).then(() => openLead(selectedLead.id))}>Accept</Button>
                  <Button onClick={() => updateQuote(shopId, selectedLead.id, q.id, { status: 'REJECTED' }).then(() => openLead(selectedLead.id))}>Reject</Button>
                </>}
              </div>
            ))}
            <Button className="btn-primary" onClick={() => { setError(''); setLeadAction('quote'); }}>Create quote</Button>
            <CreateModal open={leadAction === 'quote'} title="Create quote" error={error} onClose={() => setLeadAction(null)}>
                <div className="formGrid">
                  <label>Amount<input type="number" value={quoteAmount} onChange={e => setQuoteAmount(e.target.value)} placeholder="₹ amount" /></label>
                  <label>Note<input value={quoteNote} onChange={e => setQuoteNote(e.target.value)} placeholder="Optional note" /></label>
                </div>
                <Button className="btn-primary" onClick={() => handleQuote(selectedLead.id)} disabled={!quoteAmount}>Create quote</Button>
              </CreateModal>
          </AnimatedSurface>
        )}
      </div>
    </section>
  );
}
