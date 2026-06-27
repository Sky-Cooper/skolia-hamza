import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Eye, Pencil, Trash2, Send, MessageSquare, GraduationCap, Tag, UserCheck } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, FormSelect, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError, fetchCount } from '../../lib/api';
import { useAuth } from '../../store/uiStore';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import {
  fetchTickets, createTicket, updateTicket, deleteTicket,
  fetchTicketMessages, createTicketMessage, fetchUserOptions, fetchStudentOptions,
  TICKET_STATUS, TICKET_PRIORITY, TICKET_TYPE, USER_ROLE,
  type Ticket, type TicketMessage, type Option, type FilterParams,
} from './api';

const STATUS_TONE: Record<string, PillTone> = { OPEN: 'gold', IN_PROGRESS: 'navy', RESOLVED: 'teal', CLOSED: 'slate' };
const PRIO_TONE: Record<string, PillTone> = { LOW: 'slate', MEDIUM: 'gold', HIGH: 'rose', URGENT: 'rose' };
const L = (arr: { value: string; label: string }[]) => Object.fromEntries(arr.map((o) => [o.value, o.label]));
const SL = L(TICKET_STATUS), PL = L(TICKET_PRIORITY), TL = L(TICKET_TYPE), RL = L(USER_ROLE);
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const hm = (s?: string | null) => (s ? new Date(s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
const dayKey = (s?: string | null) => (s ? new Date(s).toDateString() : '');
const dayLabel = (s?: string | null) => {
  if (!s) return '';
  const d = new Date(s), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === y.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
};

export function TicketsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [users, setUsers] = useState<(Option & { role: string })[]>([]);
  const [studs, setStuds] = useState<Option[]>([]);
  const [kpis, setKpis] = useState({ open: 0, progress: 0, urgent: 0, unread: 0 });
  const [mode, setMode] = useState<'list' | 'create' | { edit: Ticket }>('list');
  const [detail, setDetail] = useState<Ticket | null>(null);
  const [confirm, setConfirm] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Ticket>(
    (p) => fetchTickets(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchUserOptions().then(setUsers).catch(() => {}); fetchStudentOptions().then(setStuds).catch(() => {}); }, []);
  useEffect(() => {
    const p = '/communication-tickets/';
    Promise.all([
      fetchCount(p, { status: 'OPEN' }), fetchCount(p, { status: 'IN_PROGRESS' }),
      fetchCount(p, { priority: 'URGENT', status: 'OPEN' }), fetchCount(p, { priority: 'URGENT', status: 'IN_PROGRESS' }),
      fetchCount(p, { is_read: 'false' }),
    ]).then(([open, progress, uOpen, uProg, unread]) => setKpis({ open, progress, urgent: uOpen + uProg, unread })).catch(() => {});
  }, [bump]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteTicket(confirm.id); fire('success', 'Ticket supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Sujet', placeholder: 'Demande de rendez-vous…', icon: MessageSquare, required: true },
      [
        { kind: 'select', name: 'ticket_type', label: 'Type', options: TICKET_TYPE, required: true },
        { kind: 'select', name: 'priority', label: 'Priorité', options: TICKET_PRIORITY, required: true },
      ],
      [
        { kind: 'select', name: 'recipient_role', label: 'Destinataire (rôle)', options: [{ value: '', label: '— Aucun —' }, ...USER_ROLE] },
        { kind: 'custom', name: 'assigned_to', render: ({ values, set }) => <RoleUserField role={String(values.recipient_role ?? '')} users={users} value={String(values.assigned_to ?? '')} onChange={(v) => set('assigned_to', v)} /> },
      ],
      [
        { kind: 'select', name: 'related_student', label: 'Élève concerné', options: [{ value: '', label: '— Aucun —' }, ...studs.map((s) => ({ value: String(s.value), label: s.label }))], searchable: true },
        { kind: 'text', name: 'category', label: 'Catégorie', placeholder: 'Scolarité, transport…', icon: Tag },
      ],
      { kind: 'textarea', name: 'message', label: 'Message', placeholder: 'Décrivez la demande…', rows: 4 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le ticket' : 'Nouveau ticket'} subtitle="Ouvrir une conversation ou envoyer une notification." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, ticket_type: editing.ticket_type, priority: editing.priority, recipient_role: editing.recipient_role, assigned_to: editing.assigned_to ? String(editing.assigned_to) : '', related_student: editing.related_student ? String(editing.related_student) : '', category: editing.category, message: editing.message }
            : { ticket_type: 'CONVERSATION', priority: 'MEDIUM' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le ticket'} successMessage={editing ? 'Ticket mis à jour.' : 'Ticket créé.'}
          validate={(v) => { if (!v.title) return 'Saisissez un sujet.'; if (!v.message) return 'Saisissez un message.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = {
              title: String(v.title), message: String(v.message), ticket_type: String(v.ticket_type), priority: String(v.priority),
              recipient_role: String(v.recipient_role || ''), category: String(v.category || ''),
              assigned_to: v.assigned_to ? Number(v.assigned_to) : null, related_student: v.related_student ? Number(v.related_student) : null,
            };
            if (editing) await updateTicket(editing.id, body); else await createTicket(body);
          }}
        />
      </FormShell>
    );
  }

  if (detail) return <TicketThread ticket={detail} users={users} onBack={() => setDetail(null)} onEdit={(t) => setMode({ edit: t })} onDelete={(t) => setConfirm(t)} onChanged={(t) => { setDetail(t); refresh(); }} fire={fire} confirmSlot={<ConfirmDialog open={!!confirm} title="Supprimer le ticket" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />} toastSlot={toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>} />;

  const columns: Column<Ticket>[] = [
    { key: 'title', header: 'Sujet', width: '2.2fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Sujet, message…' }, render: (t) => (
      <span className="flex min-w-0 items-center gap-2.5">
        {!t.is_read && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: 'var(--role)' }} title="Non lu" />}
        <span className="min-w-0">
          <span className="t-text block truncate text-[13px] font-medium">{t.title}</span>
          <span className="t-text-3 block truncate text-[11px]">{t.category || TL[t.ticket_type]} · {t.created_by_full_name || '—'}</span>
        </span>
      </span>
    ) },
    { key: 'type', header: 'Type', width: '1fr', filter: { type: 'select', key: 'ticket_type', options: TICKET_TYPE }, render: (t) => <span className="t-text-2 text-[12px]">{TL[t.ticket_type] ?? t.ticket_type}</span> },
    { key: 'student', header: 'Élève lié', width: '1.2fr', render: (t) => <span className="t-text-2 truncate text-[12px]">{t.related_student_full_name || '—'}</span> },
    { key: 'prio', header: 'Priorité', width: '0.9fr', filter: { type: 'select', key: 'priority', options: TICKET_PRIORITY }, render: (t) => <Pill tone={PRIO_TONE[t.priority] ?? 'slate'} dot>{PL[t.priority] ?? t.priority}</Pill> },
    { key: 'status', header: 'Statut', width: '0.9fr', sort: 'status', filter: { type: 'select', key: 'status', options: TICKET_STATUS }, render: (t) => <Pill tone={STATUS_TONE[t.status] ?? 'slate'} dot>{SL[t.status] ?? t.status}</Pill> },
    { key: 'msgs', header: 'Msgs', width: '0.6fr', align: 'right', render: (t) => <span className="num t-text-2 inline-flex items-center gap-1 text-[12px]"><MessageSquare size={12} />{t.messages_count}</span> },
    { key: 'assigned', header: 'Assigné à', width: '1.1fr', render: (t) => <span className="t-text-3 truncate text-[12px]">{t.assigned_to_full_name || '—'}</span> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (t) => <span className="num t-text-3 text-[12px]">{fmtDate(t.created_at)}</span> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (t) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => setDetail(t)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: t })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(t)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="comm-tickets" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Tickets &amp; messages</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les demandes, conversations et notifications de l’établissement.</p>
        </div>
        <AddButton label="Nouveau ticket" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Ouverts" value={kpis.open} tone="gold" />
        <KpiCard label="En cours" value={kpis.progress} tone="navy" />
        <KpiCard label="Urgents actifs" value={kpis.urgent} tone={kpis.urgent > 0 ? 'rose' : 'role'} />
        <KpiCard label="Non lus" value={kpis.unread} tone="teal" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(t) => setDetail(t)} filters={filters} onFiltersChange={setFilters} minWidth={1280} emptyMessage={error ?? 'Aucun ticket.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le ticket" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

/* ------------------------- Conversation / thread view ------------------------- */
function TicketThread({ ticket, users, onBack, onEdit, onDelete, onChanged, fire, confirmSlot, toastSlot }: {
  ticket: Ticket; users: (Option & { role: string })[]; onBack: () => void; onEdit: (t: Ticket) => void; onDelete: (t: Ticket) => void;
  onChanged: (t: Ticket) => void; fire: (t: ToastType, m: string) => void; confirmSlot: ReactNode; toastSlot: ReactNode;
}) {
  const me = useAuth().user?.id ?? null;
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [msgLoading, setMsgLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const load = () => { setMsgLoading(true); fetchTicketMessages(ticket.id).then((r) => setMessages(r.results)).catch(() => setMessages([])).finally(() => setMsgLoading(false)); };
  useEffect(load, [ticket.id]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);
  // Mark as read on open.
  useEffect(() => { if (!ticket.is_read) updateTicket(ticket.id, { is_read: true }).then((t) => onChanged(t)).catch(() => {}); /* eslint-disable-next-line */ }, [ticket.id]);

  const send = async () => {
    const text = reply.trim(); if (!text) return; setSending(true);
    try { await createTicketMessage(ticket.id, text); setReply(''); load(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Envoi impossible.'); }
    finally { setSending(false); }
  };
  const setStatus = async (status: string) => {
    setSavingStatus(true);
    try { const t = await updateTicket(ticket.id, { status }); onChanged(t); fire('success', 'Statut mis à jour.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Mise à jour impossible.'); }
    finally { setSavingStatus(false); }
  };
  const setAssigned = async (val: string) => {
    try { const t = await updateTicket(ticket.id, { assigned_to: val ? Number(val) : null }); onChanged(t); fire('success', 'Assignation mise à jour.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Mise à jour impossible.'); }
  };

  const thread = [
    { id: 'orig', senderId: ticket.created_by, name: ticket.created_by_full_name || 'Auteur', when: ticket.created_at, text: ticket.message, initial: true },
    ...messages.map((m) => ({ id: `m${m.id}`, senderId: m.sender, name: m.sender_full_name || 'Utilisateur', when: m.created_at, text: m.message, initial: false })),
  ];

  return (
    <FormShell title={ticket.title} subtitle={`Ouvert par ${ticket.created_by_full_name || '—'} · ${dtm(ticket.created_at)}`} onBack={onBack} wide>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <Pill tone={STATUS_TONE[ticket.status] ?? 'slate'} dot>{SL[ticket.status] ?? ticket.status}</Pill>
        <Pill tone={PRIO_TONE[ticket.priority] ?? 'slate'} dot>{PL[ticket.priority] ?? ticket.priority}</Pill>
        <Pill tone="navy">{TL[ticket.ticket_type] ?? ticket.ticket_type}</Pill>
        {ticket.recipient_role && <Pill tone="slate">→ {RL[ticket.recipient_role] ?? ticket.recipient_role}</Pill>}
        <div className="flex-1" />
        <button type="button" onClick={() => onEdit(ticket)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
        <button type="button" onClick={() => onDelete(ticket)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Meta icon={<GraduationCap size={15} />} label="Élève concerné" value={ticket.related_student_full_name || '—'} />
        <div className="t-surface rounded-2xl border t-border p-3">
          <div className="t-text-3 mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide"><UserCheck size={13} /> Assigné à</div>
          <FormSelect size="sm" value={ticket.assigned_to ? String(ticket.assigned_to) : ''} onChange={setAssigned} searchable
            options={[{ value: '', label: '— Personne —' }, ...users.map((u) => ({ value: String(u.value), label: u.label }))]} placeholder="Assigner…" />
        </div>
        <div className="t-surface rounded-2xl border t-border p-3">
          <div className="t-text-3 mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide"><Tag size={13} /> Statut</div>
          <FormSelect size="sm" value={ticket.status} onChange={setStatus} options={TICKET_STATUS} disabled={savingStatus} />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border t-border">
        <div className="t-surface flex items-center gap-2 border-b t-border px-4 py-2.5">
          <MessageSquare size={14} className="t-text-3" />
          <span className="t-text text-[13px] font-semibold">Conversation</span>
          <span className="t-text-3 text-[12px]">· {thread.length} message{thread.length > 1 ? 's' : ''}</span>
        </div>

        <div className="max-h-[460px] space-y-1 overflow-y-auto px-4 py-5" style={{ background: 'var(--bg)' }}>
          {msgLoading ? <div className="t-text-3 py-8 text-center text-[12px]">Chargement de la conversation…</div> : thread.map((item, i) => {
            const mine = me != null && item.senderId === me;
            const prev = thread[i - 1];
            const newDay = !prev || dayKey(prev.when) !== dayKey(item.when);
            const grouped = !newDay && prev && prev.senderId === item.senderId && !item.initial;
            return (
              <div key={item.id}>
                {newDay && (
                  <div className="my-4 flex items-center justify-center">
                    <span className="t-surface t-text-3 rounded-full border t-border px-3 py-0.5 text-[11px] font-medium">{dayLabel(item.when)}</span>
                  </div>
                )}
                <div className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''} ${grouped ? 'mt-0.5' : 'mt-3'}`}>
                  <div className="w-8 shrink-0">{!mine && !grouped && <Avatar name={item.name} size={32} />}</div>
                  <div className={`flex max-w-[78%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    {!grouped && (
                      <div className={`mb-1 flex items-center gap-1.5 px-1 text-[11px] ${mine ? 'flex-row-reverse' : ''}`}>
                        <span className="t-text-2 font-medium">{mine ? 'Vous' : item.name}</span>
                        {item.initial && <span className="t-text-3 rounded bg-[var(--panel)] px-1.5 py-px text-[10px]">message initial</span>}
                      </div>
                    )}
                    <div
                      className={`whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${mine ? 'rounded-br-md text-white' : 'rounded-bl-md t-text-2 border t-border'}`}
                      style={mine ? { background: 'var(--role)' } : { background: 'var(--surface)' }}
                    >
                      {item.text}
                      <span className={`mt-1 block text-[10px] ${mine ? 'text-white/70' : 't-text-3'}`}>{hm(item.when)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        <div className="t-surface flex items-end gap-2 border-t t-border p-3">
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); }}
            rows={1} placeholder="Écrire une réponse… (Ctrl+Entrée pour envoyer)" className="ring-focus max-h-[140px] min-h-[44px] flex-1 resize-y rounded-xl border t-border bg-[var(--bg)] px-3.5 py-3 text-[13px] t-text outline-none" />
          <button type="button" onClick={send} disabled={sending || !reply.trim()} className="ring-focus flex h-[44px] items-center gap-1.5 rounded-xl px-4 text-[13px] font-medium text-white transition disabled:opacity-50" style={{ background: 'var(--role)' }}><Send size={15} /> {sending ? '…' : 'Envoyer'}</button>
        </div>
      </div>
      {confirmSlot}
      {toastSlot}
    </FormShell>
  );
}

/** "Assigné à" select, limited to users of the chosen destinataire rôle. */
function RoleUserField({ role, users, value, onChange }: { role: string; users: (Option & { role: string })[]; value: string; onChange: (v: string) => void }) {
  const opts = (role ? users.filter((u) => u.role === role) : users).map((u) => ({ value: String(u.value), label: u.label }));
  // Clear a stale assignee when the rôle changes.
  useEffect(() => { if (value && !opts.some((o) => o.value === value)) onChange(''); /* eslint-disable-next-line */ }, [role]);
  return <FormSelect label="Assigné à" value={value} onChange={onChange} searchable options={[{ value: '', label: '— Personne —' }, ...opts]} placeholder={role ? 'Personne de ce rôle…' : 'Assigner…'} />;
}

function Meta({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="t-surface rounded-xl border t-border p-3">
      <div className="t-text-3 mb-1 flex items-center gap-1.5 text-[11px]">{icon} {label}</div>
      <div className="t-text text-[13px] font-medium">{value}</div>
    </div>
  );
}
