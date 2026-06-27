import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, Plus, Sparkles, Clock, User, CalendarDays, Tag, Users, Wallet, GraduationCap } from 'lucide-react';
import {
  GridTable, Pill, FilterBar, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, FormSelect,
  type Column, type FilterValues, type EntityRow,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, Money, FormShell, IconBtn } from '../finance/shared';
import { Breadcrumb, BackBtn, InfoCard, useToast, hhmm } from './shared';
import {
  fetchClubs, fetchAllClubs, createClub, updateClub, deleteClub, fetchAllClubEnrollments,
  fetchClubEnrollments, createClubEnrollment, updateClubEnrollment, deleteClubEnrollment,
  fetchYearOptions, fetchInstructorOptions, fetchStudentOptions,
  DAYS, ENROLLMENT_STATUS, type Club, type ClubEnrollment, type Option, type FilterParams,
} from './api';

const DL = Object.fromEntries(DAYS.map((d) => [d.value, d.label]));

export function ClubsPage() {
  const [open, setOpen] = useState<Club | null>(null);
  if (open) return <ClubDetailView club={open} onBack={() => setOpen(null)} onChanged={setOpen} />;
  return <ClubsList onOpen={setOpen} />;
}

function ClubsList({ onOpen }: { onOpen: (c: Club) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [instructors, setInstructors] = useState<(Option & { role: string })[]>([]);
  const [all, setAll] = useState<Club[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [mode, setMode] = useState<'list' | 'create' | { edit: Club }>('list');
  const [confirm, setConfirm] = useState<Club | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Club>(
    (p) => fetchClubs(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchYearOptions().then(setYears).catch(() => {}); fetchInstructorOptions().then(setInstructors).catch(() => {}); }, []);
  useEffect(() => {
    fetchAllClubs().then((r) => setAll(r.results)).catch(() => {});
    fetchAllClubEnrollments().then((r) => {
      const c: Record<number, number> = {};
      r.results.forEach((e) => { if (e.status === 'ACTIVE' || e.status === 'PENDING') c[e.club] = (c[e.club] ?? 0) + 1; });
      setCounts(c);
    }).catch(() => {});
  }, [bump]);

  const kpis = useMemo(() => ({
    active: all.filter((c) => c.is_active).length,
    enrolled: Object.values(counts).reduce((n, v) => n + v, 0),
    seats: all.reduce((n, c) => n + (c.capacity ?? 0), 0),
    paying: all.filter((c) => Number(c.fee) > 0).length,
  }), [all, counts]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteClub(confirm.id); fire('success', 'Club supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'text', name: 'name', label: 'Nom du club', placeholder: 'Club d’échecs…', icon: Sparkles, required: true },
      [
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
        { kind: 'select', name: 'instructor', label: 'Encadrant', options: [{ value: '', label: '— Aucun —' }, ...instructors.map((i) => ({ value: String(i.value), label: i.label }))], searchable: true },
      ],
      [
        { kind: 'select', name: 'day_of_week', label: 'Jour', options: [{ value: '', label: '—' }, ...DAYS] },
        { kind: 'time', name: 'start_time', label: 'Début', placeholder: '16:00' },
        { kind: 'time', name: 'end_time', label: 'Fin', placeholder: '17:30' },
      ],
      [
        { kind: 'number', name: 'fee', label: 'Frais (MAD)', placeholder: '0', icon: Wallet },
        { kind: 'number', name: 'capacity', label: 'Capacité', placeholder: '20', icon: Users },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Objet du club…', rows: 2 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier le club' : 'Nouveau club'} subtitle="Activité périscolaire." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing
            ? { name: editing.name, academic_year: String(editing.academic_year), instructor: editing.instructor ? String(editing.instructor) : '', day_of_week: editing.day_of_week, start_time: hhmm(editing.start_time), end_time: hhmm(editing.end_time), fee: editing.fee, capacity: editing.capacity ? String(editing.capacity) : '', description: editing.description, is_active: String(editing.is_active) }
            : { is_active: 'true', fee: '0', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le club'} successMessage={editing ? 'Club mis à jour.' : 'Club créé.'}
          validate={(v) => { if (!v.name) return 'Saisissez un nom.'; if (!v.academic_year) return "Choisissez l'année scolaire."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { name: String(v.name), academic_year: Number(v.academic_year), instructor: v.instructor ? Number(v.instructor) : null, day_of_week: String(v.day_of_week || ''), start_time: v.start_time ? String(v.start_time) : null, end_time: v.end_time ? String(v.end_time) : null, fee: String(v.fee || '0'), capacity: v.capacity ? Number(v.capacity) : null, description: String(v.description || ''), is_active: v.is_active === 'true' };
            if (editing) await updateClub(editing.id, body); else await createClub(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<Club>[] = [
    { key: 'name', header: 'Club', width: '1.9fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom du club…' }, render: (c) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: 'var(--panel)', color: 'var(--role)' }}><Sparkles size={14} /></span>
        <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{c.name}</span><span className="t-text-3 block truncate text-[11px]">{c.description || c.academic_year_name}</span></span>
      </span>
    ) },
    { key: 'day', header: 'Jour', width: '0.9fr', sort: 'day_of_week', filter: { type: 'select', key: 'day_of_week', options: DAYS }, render: (c) => <span className="t-text-2 text-[12px]">{DL[c.day_of_week] ?? '—'}</span> },
    { key: 'time', header: 'Horaires', width: '1fr', sort: 'start_time', render: (c) => <span className="num t-text-2 text-[12px]">{c.start_time ? `${hhmm(c.start_time)}–${hhmm(c.end_time)}` : '—'}</span> },
    { key: 'year', header: 'Année', width: '1.1fr', filter: { type: 'select', key: 'academic_year', options: years.map((y) => ({ value: String(y.value), label: y.label })), searchable: true }, render: (c) => <span className="t-text-2 truncate text-[12px]">{c.academic_year_name}</span> },
    { key: 'inst', header: 'Encadrant', width: '1.2fr', filter: { type: 'select', key: 'instructor', options: instructors.map((i) => ({ value: String(i.value), label: i.label })), searchable: true }, render: (c) => <span className="t-text-2 truncate text-[12px]">{c.instructor_full_name || '—'}</span> },
    { key: 'fee', header: 'Frais', width: '0.9fr', align: 'right', sort: 'fee', headerClassName: 'pr-3', className: 'pr-3', render: (c) => Number(c.fee) > 0 ? <Money value={c.fee} /> : <span className="t-text-3 text-[12px]">Gratuit</span> },
    { key: 'enrolled', header: 'Inscrits', width: '0.9fr', align: 'right', sortClient: (a, b) => (counts[a.id] ?? 0) - (counts[b.id] ?? 0), headerClassName: 'pr-4', className: 'pr-4', render: (c) => <span className="num t-text-2 text-[12px]">{counts[c.id] ?? 0}{c.capacity ? ` / ${c.capacity}` : ''}</span> },
    { key: 'state', header: 'État', width: '0.9fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (c) => <Pill tone={c.is_active ? 'teal' : 'slate'} dot>{c.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (c) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => onOpen(c)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: c })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(c)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="ped-clubs" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Clubs</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les activités périscolaires et leurs inscrits.</p>
        </div>
        <AddButton label="Nouveau club" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Clubs actifs" value={kpis.active} tone="teal" />
        <KpiCard label="Élèves inscrits" value={kpis.enrolled} tone="navy" />
        <KpiCard label="Places (capacité)" value={kpis.seats} tone="role" />
        <KpiCard label="Clubs payants" value={kpis.paying} tone="gold" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(c) => onOpen(c)} filters={filters} onFiltersChange={setFilters} minWidth={1320} emptyMessage={error ?? 'Aucun club.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le club" message={`Supprimer « ${confirm?.name} » et ses inscriptions ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

/* ------------------------------ Club detail ------------------------------ */
function ClubDetailView({ club, onBack, onChanged }: { club: Club; onBack: () => void; onChanged: (c: Club) => void }) {
  const [rows, setRows] = useState<ClubEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Option[]>([]);
  const [mode, setMode] = useState<'list' | 'enroll'>('list');
  const [confirm, setConfirm] = useState<ClubEnrollment | null>(null);
  const [filters, setFilters] = useState<FilterValues>({});
  const { fire, slot } = useToast();

  const load = () => { setLoading(true); fetchClubEnrollments(club.id).then((r) => setRows(r.results)).catch(() => setRows([])).finally(() => setLoading(false)); };
  useEffect(load, [club.id]);
  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);

  const active = rows.filter((r) => r.status === 'ACTIVE' || r.status === 'PENDING').length;
  const freeSeats = club.capacity != null ? club.capacity - active : null;

  const setStatus = async (e: ClubEnrollment, status: string) => {
    try { await updateClubEnrollment(e.id, { status }); load(); fire('success', 'Statut mis à jour.'); }
    catch (err) { fire('error', err instanceof ApiError ? err.firstMessage : 'Mise à jour impossible.'); }
  };
  const del = async () => {
    if (!confirm) return;
    try { await deleteClubEnrollment(confirm.id); setConfirm(null); load(); fire('success', 'Inscription retirée.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
  };

  const filtered = useMemo(() => {
    const f = filters;
    return rows.filter((r) =>
      (!f.search || r.student_full_name.toLowerCase().includes(String(f.search).toLowerCase())) &&
      (!f.status || r.status === f.status));
  }, [rows, filters]);

  if (mode === 'enroll') {
    const enrolledIds = new Set(rows.map((r) => r.student));
    const formRows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: students.filter((s) => !enrolledIds.has(s.value)).map((s) => ({ value: String(s.value), label: s.label })), searchable: true, required: true },
      { kind: 'select', name: 'status', label: 'Statut', options: ENROLLMENT_STATUS },
    ];
    return (
      <FormShell title="Inscrire un élève" subtitle={club.name} onBack={() => setMode('list')}>
        <EntityForm rows={formRows} initial={{ status: 'ACTIVE' }} submitLabel="Inscrire" successMessage="Élève inscrit."
          validate={(v) => (!v.student ? "Choisissez l'élève." : null)}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); load(); }}
          onSubmit={async (v) => { await createClubEnrollment({ club: club.id, student: Number(v.student), status: String(v.status || 'ACTIVE') }); }} />
      </FormShell>
    );
  }

  const columns: Column<ClubEnrollment>[] = [
    { key: 'student', header: 'Élève', width: '2fr', render: (e) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={e.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{e.student_full_name}</span></span> },
    { key: 'status', header: 'Statut', width: '1.2fr', render: (e) => <div className="max-w-[160px]"><FormSelect size="sm" value={e.status} onChange={(v) => setStatus(e, v)} options={ENROLLMENT_STATUS} /></div> },
    { key: 'by', header: 'Inscrit par', width: '1.2fr', render: (e) => <span className="t-text-3 truncate text-[12px]">{e.enrolled_by_full_name || '—'}</span> },
    { key: 'date', header: 'Inscrit le', width: '1fr', render: (e) => <span className="num t-text-3 text-[12px]">{fmtDate(e.created_at)}</span> },
    { key: 'actions', header: '', width: '52px', align: 'right', render: (e) => <IconBtn title="Retirer" tone="var(--rose)" onClick={() => setConfirm(e)}><Trash2 size={14} /></IconBtn> },
  ];

  return (
    <div data-route="ped-clubs" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Clubs', onClick: onBack }, { label: club.name }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><Sparkles size={20} /></span>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{club.name}</h1>
          <p className="t-text-3 text-[12.5px]">{club.academic_year_name}{club.instructor_full_name ? ` · ${club.instructor_full_name}` : ''}</p>
        </div>
        <Pill tone={club.is_active ? 'teal' : 'slate'} dot>{club.is_active ? 'Actif' : 'Archivé'}</Pill>
        <div className="flex-1" />
        <button type="button" onClick={() => { onBack(); setTimeout(() => onChanged(club), 0); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier le club</button>
      </section>

      <KpiGrid>
        <KpiCard label="Inscrits actifs" value={active} tone="navy" loading={loading} />
        <KpiCard label="Capacité" value={club.capacity ?? '—'} tone="role" />
        <KpiCard label="Places libres" value={freeSeats == null ? '—' : freeSeats} tone={freeSeats != null && freeSeats < 0 ? 'rose' : 'gold'} />
        <KpiCard label="Frais" value={Number(club.fee) > 0 ? `${club.fee}` : 'Gratuit'} sub={Number(club.fee) > 0 ? 'MAD' : ''} tone="teal" />
      </KpiGrid>

      <div className="mb-5">
        <InfoCard title="Détails du club" rows={[
          { label: 'Jour & horaires', value: `${DL[club.day_of_week] ?? '—'}${club.start_time ? ` · ${hhmm(club.start_time)}–${hhmm(club.end_time)}` : ''}`, icon: <Clock size={15} /> },
          { label: 'Encadrant', value: club.instructor_full_name || '—', icon: <User size={15} /> },
          { label: 'Année scolaire', value: club.academic_year_name, icon: <CalendarDays size={15} /> },
          { label: 'Description', value: club.description || '—', icon: <Tag size={15} /> },
        ]} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><GraduationCap size={16} className="t-text-3" /> Élèves inscrits <span className="t-text-3 ml-1 text-[13px] font-normal">{rows.length}</span></h2>
        <button type="button" onClick={() => setMode('enroll')} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Inscrire un élève</button>
      </div>

      <FilterBar filters={[
        { type: 'search', key: 'search', placeholder: 'Élève…' },
        { type: 'select', key: 'status', label: 'Statut', options: ENROLLMENT_STATUS, primary: true },
      ]} value={filters} onChange={setFilters} />
      <GridTable loading={loading} data={filtered} rowKey={(r) => r.id} columns={columns} minWidth={820} emptyMessage={rows.length ? 'Aucun inscrit ne correspond aux filtres.' : 'Aucun élève inscrit. Ajoutez-en un.'} />

      <ConfirmDialog open={!!confirm} title="Retirer l’inscription" message={`Retirer ${confirm?.student_full_name} du club ?`} tone="danger" confirmLabel="Retirer" onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}
