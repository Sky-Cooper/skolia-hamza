import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, Plus, CalendarDays, MapPin, Users, Wallet, Tag, GraduationCap, ShieldCheck, Clock } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, FormSelect,
  type Column, type FilterValues, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { Money, FormShell, IconBtn } from '../finance/shared';
import { Breadcrumb, BackBtn, InfoCard, useToast } from './shared';
import {
  fetchEvents, fetchAllEvents, createEvent, updateEvent, deleteEvent, fetchAllParticipations,
  fetchParticipations, createParticipation, updateParticipation, deleteParticipation,
  fetchYearOptions, fetchClassroomOptions, fetchStudentOptions, fetchParentsForStudent,
  EVENT_TYPES, CONSENT_STATUS, PAY_STATUS, type SchoolEvent, type EventParticipation, type ParentRelation, type Option, type FilterParams,
} from './api';

const TL = Object.fromEntries(EVENT_TYPES.map((t) => [t.value, t.label]));
const TYPE_TONE: Record<string, PillTone> = { SCHOOL_EVENT: 'navy', FIELD_TRIP: 'teal', MEETING: 'gold', CAMPAIGN: 'role', EXAM: 'rose', CLUB_ACTIVITY: 'navy' };
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const dOf = (s?: string | null) => (s ? s.slice(0, 10) : '');
const tOf = (s?: string | null) => (s ? new Date(s).toTimeString().slice(0, 5) : '');
const combine = (date: unknown, time: unknown, end = false) => (date ? `${String(date)}T${time ? String(time) : (end ? '23:59' : '00:00')}:00` : null);

const REL_LABEL: Record<string, string> = { FATHER: 'Père', MOTHER: 'Mère', GUARDIAN: 'Tuteur', OTHER: 'Autre' };

export function EventsPage() {
  const [open, setOpen] = useState<SchoolEvent | null>(null);
  if (open) return <EventDetailView event={open} onBack={() => setOpen(null)} onChanged={setOpen} />;
  return <EventsList onOpen={setOpen} />;
}

/** Parent picker limited to the chosen student's parents; the paying parent (reçoit la facturation) is flagged green. */
function ParentForStudent({ studentId, value, onChange }: { studentId: string; value: string; onChange: (v: string) => void }) {
  const [rels, setRels] = useState<ParentRelation[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!studentId) { setRels([]); return; }
    setLoading(true);
    fetchParentsForStudent(Number(studentId)).then(setRels).catch(() => setRels([])).finally(() => setLoading(false));
  }, [studentId]);
  // Pre-select the paying parent (fallback: primary contact, then first) when the student changes.
  useEffect(() => {
    if (!rels.length) return;
    if (value && rels.some((r) => String(r.parent) === value)) return;
    const pick = rels.find((r) => r.receives_billing) ?? rels.find((r) => r.is_primary_contact) ?? rels[0];
    onChange(pick ? String(pick.parent) : '');
    /* eslint-disable-next-line */
  }, [rels]);

  const opts = rels.map((r) => ({
    value: String(r.parent),
    label: `${r.parent_full_name}${r.relationship_type ? ` · ${REL_LABEL[r.relationship_type] ?? r.relationship_type}` : ''}`,
    note: r.receives_billing ? 'Payeur' : undefined,
  }));
  const selectedPays = rels.find((r) => String(r.parent) === value)?.receives_billing;

  return (
    <div>
      <FormSelect label="Parent (autorisation)" value={value} onChange={onChange} options={[{ value: '', label: '— Aucun —' }, ...opts]} searchable
        placeholder={!studentId ? 'Choisissez d’abord l’élève…' : loading ? 'Chargement…' : opts.length ? 'Parent de l’élève…' : 'Aucun parent lié'} />
      {value && (
        <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
          style={selectedPays ? { background: 'color-mix(in srgb, var(--teal) 16%, transparent)', color: 'var(--teal)' } : { background: 'var(--panel)', color: 'var(--text-3)' }}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: selectedPays ? 'var(--teal)' : 'var(--text-3)' }} />
          {selectedPays ? 'Reçoit la facturation (payeur)' : 'Ne reçoit pas la facturation'}
        </span>
      )}
    </div>
  );
}

function EventsList({ onOpen }: { onOpen: (e: SchoolEvent) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [all, setAll] = useState<SchoolEvent[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [mode, setMode] = useState<'list' | 'create' | { edit: SchoolEvent }>('list');
  const [confirm, setConfirm] = useState<SchoolEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<SchoolEvent>(
    (p) => fetchEvents(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchYearOptions().then(setYears).catch(() => {}); fetchClassroomOptions().then(setClasses).catch(() => {}); }, []);
  useEffect(() => {
    fetchAllEvents().then((r) => setAll(r.results)).catch(() => {});
    fetchAllParticipations().then((r) => { const c: Record<number, number> = {}; r.results.forEach((p) => { c[p.event] = (c[p.event] ?? 0) + 1; }); setCounts(c); }).catch(() => {});
  }, [bump]);

  const kpis = useMemo(() => {
    const now = new Date();
    return {
      upcoming: all.filter((e) => e.start_at && new Date(e.start_at) >= now).length,
      consent: all.filter((e) => e.requires_consent).length,
      paid: all.filter((e) => Number(e.contribution_amount) > 0).length,
      participants: Object.values(counts).reduce((n, v) => n + v, 0),
    };
  }, [all, counts]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteEvent(confirm.id); fire('success', 'Événement supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Titre', placeholder: 'Sortie au musée…', icon: CalendarDays, required: true },
      [
        { kind: 'select', name: 'event_type', label: 'Type', options: EVENT_TYPES, required: true },
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
      ],
      [
        { kind: 'date', name: 'start_date', label: 'Début (date)', required: true },
        { kind: 'time', name: 'start_time', label: 'Début (heure)', placeholder: '09:00' },
        { kind: 'date', name: 'end_date', label: 'Fin (date)' },
        { kind: 'time', name: 'end_time', label: 'Fin (heure)', placeholder: '12:00' },
      ],
      [
        { kind: 'text', name: 'location', label: 'Lieu', placeholder: 'Adresse / salle', icon: MapPin },
        { kind: 'select', name: 'target_classroom', label: 'Classe ciblée', options: [{ value: '', label: '— Toutes —' }, ...classes.map((c) => ({ value: String(c.value), label: c.label }))], searchable: true },
      ],
      [
        { kind: 'number', name: 'contribution_amount', label: 'Contribution (MAD)', placeholder: '0', icon: Wallet },
        { kind: 'select', name: 'requires_consent', label: 'Autorisation parentale', options: [{ value: 'false', label: 'Non requise' }, { value: 'true', label: 'Requise' }] },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Détails de l’événement…', rows: 3 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier l’événement' : 'Nouvel événement'} subtitle="Sortie, réunion, examen…" onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, event_type: editing.event_type, academic_year: String(editing.academic_year), start_date: dOf(editing.start_at), start_time: tOf(editing.start_at), end_date: dOf(editing.end_at), end_time: tOf(editing.end_at), location: editing.location, target_classroom: editing.target_classroom ? String(editing.target_classroom) : '', contribution_amount: editing.contribution_amount, requires_consent: String(editing.requires_consent), description: editing.description, is_active: String(editing.is_active) }
            : { event_type: 'SCHOOL_EVENT', requires_consent: 'false', is_active: 'true', contribution_amount: '0', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer l’événement'} successMessage={editing ? 'Événement mis à jour.' : 'Événement créé.'}
          validate={(v) => { if (!v.title) return 'Saisissez un titre.'; if (!v.academic_year) return "Choisissez l'année."; if (!v.start_date) return 'Choisissez la date de début.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { title: String(v.title), event_type: String(v.event_type), academic_year: Number(v.academic_year), start_at: combine(v.start_date, v.start_time), end_at: combine(v.end_date, v.end_time, true), location: String(v.location || ''), target_classroom: v.target_classroom ? Number(v.target_classroom) : null, contribution_amount: String(v.contribution_amount || '0'), requires_consent: v.requires_consent === 'true', description: String(v.description || ''), is_active: v.is_active === 'true' };
            if (editing) await updateEvent(editing.id, body); else await createEvent(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<SchoolEvent>[] = [
    { key: 'title', header: 'Événement', width: '1.9fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Titre, lieu…' }, render: (e) => <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{e.title}</span><span className="t-text-3 block truncate text-[11px]">{e.location || e.academic_year_name}</span></span> },
    { key: 'type', header: 'Type', width: '1fr', filter: { type: 'select', key: 'event_type', options: EVENT_TYPES }, render: (e) => <Pill tone={TYPE_TONE[e.event_type] ?? 'slate'} dot>{TL[e.event_type] ?? e.event_type}</Pill> },
    { key: 'start', header: 'Début', width: '1.2fr', sort: 'start_at', filter: { type: 'dateRange', keyFrom: 'start_at_after', keyTo: 'start_at_before', datetime: true }, render: (e) => <span className="num t-text-2 text-[12px]">{dtm(e.start_at)}</span> },
    { key: 'class', header: 'Classe', width: '0.9fr', filter: { type: 'select', key: 'target_classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (e) => <span className="t-text-2 text-[12px]">{e.target_classroom_name || 'Toutes'}</span> },
    { key: 'contrib', header: 'Contribution', width: '1fr', align: 'right', render: (e) => Number(e.contribution_amount) > 0 ? <Money value={e.contribution_amount} /> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'part', header: 'Participants', width: '0.9fr', align: 'right', sortClient: (a, b) => (counts[a.id] ?? 0) - (counts[b.id] ?? 0), render: (e) => <span className="num t-text-2 text-[12px]">{counts[e.id] ?? 0}</span> },
    { key: 'state', header: 'État', width: '0.8fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (e) => <Pill tone={e.is_active ? 'teal' : 'slate'} dot>{e.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (e) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => onOpen(e)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: e })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(e)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="ped-events" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Événements</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Sorties, réunions, examens et campagnes de l’établissement.</p>
        </div>
        <AddButton label="Nouvel événement" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="À venir" value={kpis.upcoming} tone="navy" />
        <KpiCard label="Avec contribution" value={kpis.paid} tone="gold" />
        <KpiCard label="Autorisation requise" value={kpis.consent} tone="rose" />
        <KpiCard label="Participations" value={kpis.participants} tone="teal" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(e) => onOpen(e)} filters={filters} onFiltersChange={setFilters} minWidth={1200} emptyMessage={error ?? 'Aucun événement.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’événement" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

/* ------------------------------ Event detail ------------------------------ */
function EventDetailView({ event, onBack, onChanged }: { event: SchoolEvent; onBack: () => void; onChanged: (e: SchoolEvent) => void }) {
  const [rows, setRows] = useState<EventParticipation[]>([]);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Option[]>([]);
  const [mode, setMode] = useState<'list' | 'add'>('list');
  const [confirm, setConfirm] = useState<EventParticipation | null>(null);
  const [filters, setFilters] = useState<FilterValues>({});
  const { fire, slot } = useToast();

  const load = () => { setLoading(true); fetchParticipations(event.id).then((r) => setRows(r.results)).catch(() => setRows([])).finally(() => setLoading(false)); };
  useEffect(load, [event.id]);
  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);

  const kpis = useMemo(() => ({
    total: rows.length,
    consent: rows.filter((r) => r.consent_status === 'APPROVED').length,
    paid: rows.filter((r) => r.payment_status === 'SUCCESS').length,
    collected: rows.reduce((n, r) => n + Number(r.amount_paid || 0), 0),
  }), [rows]);

  const patch = async (p: EventParticipation, body: Record<string, unknown>) => {
    try { await updateParticipation(p.id, body); load(); fire('success', 'Mis à jour.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Mise à jour impossible.'); }
  };
  const del = async () => {
    if (!confirm) return;
    try { await deleteParticipation(confirm.id); setConfirm(null); load(); fire('success', 'Participant retiré.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
  };

  const filtered = useMemo(() => {
    const f = filters;
    return rows.filter((r) =>
      (!f.search || r.student_full_name.toLowerCase().includes(String(f.search).toLowerCase())) &&
      (!f.consent_status || r.consent_status === f.consent_status) &&
      (!f.payment_status || r.payment_status === f.payment_status));
  }, [rows, filters]);

  if (mode === 'add') {
    const enrolledIds = new Set(rows.map((r) => r.student));
    const formRows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: students.filter((s) => !enrolledIds.has(s.value)).map((s) => ({ value: String(s.value), label: s.label })), searchable: true, required: true },
      { kind: 'custom', name: 'parent', render: ({ values, set }) => <ParentForStudent studentId={String(values.student ?? '')} value={String(values.parent ?? '')} onChange={(v) => set('parent', v)} /> },
      [
        { kind: 'select', name: 'consent_status', label: 'Consentement', options: CONSENT_STATUS },
        { kind: 'select', name: 'payment_status', label: 'Paiement', options: PAY_STATUS },
      ],
      { kind: 'number', name: 'amount_paid', label: 'Montant payé (MAD)', placeholder: '0', icon: Wallet },
    ];
    return (
      <FormShell title="Ajouter un participant" subtitle={event.title} onBack={() => setMode('list')}>
        <EntityForm rows={formRows} initial={{ consent_status: 'PENDING', payment_status: 'PENDING', amount_paid: '0' }} submitLabel="Ajouter" successMessage="Participant ajouté."
          validate={(v) => (!v.student ? "Choisissez l'élève." : null)}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); load(); }}
          onSubmit={async (v) => { await createParticipation({ event: event.id, student: Number(v.student), parent: v.parent ? Number(v.parent) : null, consent_status: String(v.consent_status), payment_status: String(v.payment_status), amount_paid: String(v.amount_paid || '0') }); }} />
      </FormShell>
    );
  }

  const columns: Column<EventParticipation>[] = [
    { key: 'student', header: 'Élève', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Élève…' }, render: (p) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={p.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{p.student_full_name}</span></span> },
    { key: 'parent', header: 'Parent', width: '1.2fr', render: (p) => <span className="t-text-3 truncate text-[12px]">{p.parent_full_name || '—'}</span> },
    { key: 'consent', header: 'Consentement', width: '1.2fr', filter: { type: 'select', key: 'consent_status', options: CONSENT_STATUS }, render: (p) => <div className="max-w-[150px]"><FormSelect size="sm" value={p.consent_status} onChange={(v) => patch(p, { consent_status: v })} options={CONSENT_STATUS} /></div> },
    { key: 'pay', header: 'Paiement', width: '1.2fr', filter: { type: 'select', key: 'payment_status', options: PAY_STATUS }, render: (p) => <div className="max-w-[150px]"><FormSelect size="sm" value={p.payment_status} onChange={(v) => patch(p, { payment_status: v })} options={PAY_STATUS} /></div> },
    { key: 'amount', header: 'Payé', width: '0.9fr', align: 'right', render: (p) => <Money value={p.amount_paid} /> },
    { key: 'actions', header: '', width: '52px', align: 'right', render: (p) => <IconBtn title="Retirer" tone="var(--rose)" onClick={() => setConfirm(p)}><Trash2 size={14} /></IconBtn> },
  ];

  return (
    <div data-route="ped-events" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Événements', onClick: onBack }, { label: event.title }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><CalendarDays size={20} /></span>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{event.title}</h1>
          <p className="t-text-3 text-[12.5px]">{TL[event.event_type]} · {dtm(event.start_at)}{event.location ? ` · ${event.location}` : ''}</p>
        </div>
        <Pill tone={TYPE_TONE[event.event_type] ?? 'slate'} dot>{TL[event.event_type]}</Pill>
        {event.requires_consent && <Pill tone="rose"><ShieldCheck size={11} /> Autorisation</Pill>}
        <div className="flex-1" />
        <button type="button" onClick={() => { onBack(); setTimeout(() => onChanged(event), 0); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
      </section>

      <KpiGrid>
        <KpiCard label="Participants" value={kpis.total} tone="navy" loading={loading} />
        <KpiCard label="Consentements OK" value={kpis.consent} tone="teal" />
        <KpiCard label="Payés" value={kpis.paid} tone="gold" />
        <KpiCard label="Montant collecté" value={kpis.collected.toLocaleString('fr-FR')} sub="MAD" tone="role" />
      </KpiGrid>

      <div className="mb-5">
        <InfoCard title="Détails de l’événement" rows={[
          { label: 'Quand', value: `${dtm(event.start_at)}${event.end_at ? ` → ${dtm(event.end_at)}` : ''}`, icon: <Clock size={15} /> },
          { label: 'Lieu', value: event.location || '—', icon: <MapPin size={15} /> },
          { label: 'Classe ciblée', value: event.target_classroom_name || 'Toutes les classes', icon: <GraduationCap size={15} /> },
          { label: 'Contribution', value: Number(event.contribution_amount) > 0 ? `${event.contribution_amount} MAD` : 'Gratuit', icon: <Wallet size={15} /> },
          { label: 'Description', value: event.description || '—', icon: <Tag size={15} /> },
        ]} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><Users size={16} className="t-text-3" /> Participants <span className="t-text-3 ml-1 text-[13px] font-normal">{rows.length}</span></h2>
        <button type="button" onClick={() => setMode('add')} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Ajouter un participant</button>
      </div>

      <GridTable loading={loading} data={filtered} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={920} emptyMessage={rows.length ? 'Aucun participant ne correspond aux filtres.' : 'Aucun participant. Ajoutez-en un.'} />

      <ConfirmDialog open={!!confirm} title="Retirer le participant" message={`Retirer ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Retirer" onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}
