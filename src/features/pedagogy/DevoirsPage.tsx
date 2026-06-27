import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, BookOpen, CalendarDays, GraduationCap, Tag, Users, Star, Clock } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, FormSelect,
  type Column, type FilterValues, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { FormShell, IconBtn } from '../finance/shared';
import { Breadcrumb, BackBtn, InfoCard, useToast } from './shared';
import {
  fetchHomework, fetchAllHomework, createHomework, updateHomework, deleteHomework, fetchAllSubmissions,
  fetchSubmissions, updateSubmission, fetchYearOptions, fetchClassroomOptions, fetchClassroomSubjectOptions,
  SUBMISSION_STATUS, ATTACHMENT_POLICY, type Homework, type Submission, type SubjectOption, type Option, type FilterParams,
} from './api';

const SL = Object.fromEntries(SUBMISSION_STATUS.map((s) => [s.value, s.label]));
const SUB_TONE: Record<string, PillTone> = { SUBMITTED: 'navy', LATE: 'rose', REVIEWED: 'teal' };
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const dOf = (s?: string | null) => (s ? s.slice(0, 10) : '');
const tOf = (s?: string | null) => (s ? new Date(s).toTimeString().slice(0, 5) : '');
const combine = (date: unknown, time: unknown, end = false) => (date ? `${String(date)}T${time ? String(time) : (end ? '23:59' : '00:00')}:00` : null);

export function DevoirsPage() {
  const [open, setOpen] = useState<Homework | null>(null);
  if (open) return <HomeworkDetailView homework={open} onBack={() => setOpen(null)} onChanged={setOpen} />;
  return <HomeworkList onOpen={setOpen} />;
}

function HomeworkList({ onOpen }: { onOpen: (h: Homework) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [all, setAll] = useState<Homework[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [mode, setMode] = useState<'list' | 'create' | { edit: Homework }>('list');
  const [confirm, setConfirm] = useState<Homework | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Homework>(
    (p) => fetchHomework(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchYearOptions().then(setYears).catch(() => {}); fetchClassroomOptions().then(setClasses).catch(() => {}); fetchClassroomSubjectOptions().then(setSubjects).catch(() => {}); }, []);
  useEffect(() => {
    fetchAllHomework().then((r) => setAll(r.results)).catch(() => {});
    fetchAllSubmissions().then((r) => { const c: Record<number, number> = {}; r.results.forEach((s) => { c[s.homework] = (c[s.homework] ?? 0) + 1; }); setCounts(c); }).catch(() => {});
  }, [bump]);

  const kpis = useMemo(() => {
    const now = new Date(), soon = new Date(Date.now() + 7 * 864e5);
    return {
      active: all.filter((h) => h.is_active).length,
      due: all.filter((h) => h.due_at && new Date(h.due_at) >= now && new Date(h.due_at) <= soon).length,
      submissions: Object.values(counts).reduce((n, v) => n + v, 0),
      draft: all.filter((h) => !h.published_at).length,
    };
  }, [all, counts]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteHomework(confirm.id); fire('success', 'Devoir supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Titre', placeholder: 'Exercices chapitre 3…', icon: BookOpen, required: true },
      [
        { kind: 'select', name: 'classroom', label: 'Classe', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true, required: true },
        { kind: 'custom', name: 'subject', render: ({ values, set }) => <SubjectField classroom={String(values.classroom ?? '')} subjects={subjects} value={String(values.subject ?? '')} onChange={(v) => set('subject', v)} /> },
      ],
      [
        { kind: 'date', name: 'due_date', label: 'Échéance (date)' },
        { kind: 'time', name: 'due_time', label: 'Échéance (heure)', placeholder: '23:59' },
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
      ],
      [
        { kind: 'select', name: 'published', label: 'Publication', options: [{ value: 'true', label: 'Publié' }, { value: 'false', label: 'Brouillon' }] },
        { kind: 'select', name: 'attachment_policy', label: 'Pièce jointe (élève)', options: ATTACHMENT_POLICY },
      ],
      { kind: 'textarea', name: 'instructions', label: 'Consignes', placeholder: 'Détail du travail à faire…', rows: 4 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier le devoir' : 'Nouveau devoir'} subtitle="Travail à la maison." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, classroom: String(editing.classroom), subject: String(editing.subject), due_date: dOf(editing.due_at), due_time: tOf(editing.due_at), academic_year: String(editing.academic_year), published: editing.published_at ? 'true' : 'false', attachment_policy: editing.attachment_policy, instructions: editing.instructions, is_active: String(editing.is_active) }
            : { published: 'true', attachment_policy: 'OPTIONAL', is_active: 'true', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le devoir'} successMessage={editing ? 'Devoir mis à jour.' : 'Devoir créé.'}
          validate={(v) => { if (!v.title) return 'Saisissez un titre.'; if (!v.classroom) return 'Choisissez la classe.'; if (!v.subject) return 'Choisissez la matière.'; if (!v.academic_year) return "Choisissez l'année."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const publishedAt = v.published === 'true' ? (editing?.published_at ?? new Date().toISOString()) : null;
            const body = { title: String(v.title), classroom: Number(v.classroom), subject: Number(v.subject), academic_year: Number(v.academic_year), due_at: combine(v.due_date, v.due_time, true), attachment_policy: String(v.attachment_policy), published_at: publishedAt, instructions: String(v.instructions || ''), is_active: v.is_active === 'true' };
            if (editing) await updateHomework(editing.id, body); else await createHomework(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<Homework>[] = [
    { key: 'title', header: 'Devoir', width: '1.9fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Titre du devoir…' }, render: (h) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: 'var(--panel)', color: 'var(--role)' }}><BookOpen size={14} /></span>
        <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{h.title}</span><span className="t-text-3 block truncate text-[11px]">{h.subject_name} · {h.classroom_name}</span></span>
      </span>
    ) },
    { key: 'class', header: 'Classe', width: '1fr', filter: { type: 'select', key: 'classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (h) => <span className="t-text-2 truncate text-[12px]">{h.classroom_name}</span> },
    { key: 'due', header: 'Échéance', width: '1.2fr', sort: 'due_at', filter: { type: 'dateRange', keyFrom: 'due_at_after', keyTo: 'due_at_before', datetime: true }, render: (h) => <span className="num text-[12px]" style={{ color: h.due_at && new Date(h.due_at) < new Date() ? 'var(--rose)' : 'var(--text-2)' }}>{dtm(h.due_at)}</span> },
    { key: 'pub', header: 'Publication', width: '1fr', render: (h) => <Pill tone={h.published_at ? 'teal' : 'gold'} dot>{h.published_at ? 'Publié' : 'Brouillon'}</Pill> },
    { key: 'subs', header: 'Rendus', width: '0.8fr', align: 'right', sortClient: (a, b) => (counts[a.id] ?? 0) - (counts[b.id] ?? 0), render: (h) => <span className="num t-text-2 text-[12px]">{counts[h.id] ?? 0}</span> },
    { key: 'state', header: 'État', width: '0.8fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (h) => <Pill tone={h.is_active ? 'teal' : 'slate'} dot>{h.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (h) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => onOpen(h)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: h })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(h)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="ped-homework" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Devoirs</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les devoirs assignés aux classes et leurs rendus.</p>
        </div>
        <AddButton label="Nouveau devoir" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Devoirs actifs" value={kpis.active} tone="navy" />
        <KpiCard label="Échéance ≤ 7 jours" value={kpis.due} tone="gold" />
        <KpiCard label="Rendus" value={kpis.submissions} tone="teal" />
        <KpiCard label="Brouillons" value={kpis.draft} tone={kpis.draft > 0 ? 'rose' : 'role'} />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(h) => onOpen(h)} filters={filters} onFiltersChange={setFilters} minWidth={1140} emptyMessage={error ?? 'Aucun devoir.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le devoir" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

function SubjectField({ classroom, subjects, value, onChange }: { classroom: string; subjects: SubjectOption[]; value: string; onChange: (v: string) => void }) {
  const opts = (classroom ? subjects.filter((s) => String(s.classroom) === classroom) : []).map((s) => ({ value: String(s.value), label: s.label }));
  useEffect(() => { if (value && !opts.some((o) => o.value === value)) onChange(''); /* eslint-disable-next-line */ }, [classroom]);
  return <FormSelect label="Matière" required value={value} onChange={onChange} options={opts} searchable placeholder={!classroom ? 'Choisissez d’abord la classe…' : opts.length ? 'Matière…' : 'Aucune matière sur cette classe'} />;
}

/* ------------------------------ Homework detail ------------------------------ */
function HomeworkDetailView({ homework, onBack, onChanged }: { homework: Homework; onBack: () => void; onChanged: (h: Homework) => void }) {
  const [rows, setRows] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [grading, setGrading] = useState<Submission | null>(null);
  const [filters, setFilters] = useState<FilterValues>({});
  const { slot } = useToast();

  const load = () => { setLoading(true); fetchSubmissions(homework.id).then((r) => setRows(r.results)).catch(() => setRows([])).finally(() => setLoading(false)); };
  useEffect(load, [homework.id]);

  const kpis = useMemo(() => {
    const graded = rows.filter((r) => r.score != null);
    const avg = graded.length ? graded.reduce((n, r) => n + Number(r.score), 0) / graded.length : null;
    return { total: rows.length, graded: graded.length, late: rows.filter((r) => r.status === 'LATE').length, avg };
  }, [rows]);

  const filtered = useMemo(() => {
    const f = filters;
    return rows.filter((r) =>
      (!f.search || r.student_full_name.toLowerCase().includes(String(f.search).toLowerCase())) &&
      (!f.status || r.status === f.status));
  }, [rows, filters]);

  if (grading) {
    const g = grading;
    const formRows: EntityRow[] = [
      { kind: 'select', name: 'status', label: 'Statut', options: SUBMISSION_STATUS },
      { kind: 'number', name: 'score', label: 'Note', placeholder: '0', icon: Star },
      { kind: 'textarea', name: 'feedback', label: 'Appréciation', placeholder: 'Commentaire pour l’élève…', rows: 3 },
    ];
    return (
      <FormShell title="Noter le rendu" subtitle={g.student_full_name} onBack={() => setGrading(null)}>
        <EntityForm rows={formRows} initial={{ status: g.status === 'SUBMITTED' ? 'REVIEWED' : g.status, score: g.score ?? '', feedback: g.feedback }} submitLabel="Enregistrer la note" successMessage="Note enregistrée."
          onCancel={() => setGrading(null)} onSuccess={() => { setGrading(null); load(); }}
          onSubmit={async (v) => { await updateSubmission(g.id, { status: String(v.status), score: v.score === '' ? null : Number(v.score), feedback: String(v.feedback || ''), graded_at: new Date().toISOString() }); }} />
      </FormShell>
    );
  }

  const columns: Column<Submission>[] = [
    { key: 'student', header: 'Élève', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Élève…' }, render: (s) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={s.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{s.student_full_name}</span></span> },
    { key: 'status', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'status', options: SUBMISSION_STATUS }, render: (s) => <Pill tone={SUB_TONE[s.status] ?? 'slate'} dot>{SL[s.status] ?? s.status}</Pill> },
    { key: 'submitted', header: 'Rendu le', width: '1.2fr', render: (s) => <span className="num t-text-2 text-[12px]">{dtm(s.submitted_at)}</span> },
    { key: 'score', header: 'Note', width: '0.8fr', align: 'right', render: (s) => s.score != null ? <span className="num text-[13px] font-semibold" style={{ color: 'var(--role)' }}>{s.score}</span> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'feedback', header: 'Appréciation', width: '1.6fr', render: (s) => <span className="t-text-3 truncate text-[12px]">{s.feedback || '—'}</span> },
    { key: 'actions', header: '', width: '64px', align: 'right', render: (s) => <IconBtn title="Noter" onClick={() => setGrading(s)}><Pencil size={14} /></IconBtn> },
  ];

  return (
    <div data-route="ped-homework" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Devoirs', onClick: onBack }, { label: homework.title }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><BookOpen size={20} /></span>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{homework.title}</h1>
          <p className="t-text-3 text-[12.5px]">{homework.subject_name} · {homework.classroom_name}</p>
        </div>
        <Pill tone={homework.published_at ? 'teal' : 'gold'} dot>{homework.published_at ? 'Publié' : 'Brouillon'}</Pill>
        <div className="flex-1" />
        <button type="button" onClick={() => { onBack(); setTimeout(() => onChanged(homework), 0); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
      </section>

      <KpiGrid>
        <KpiCard label="Rendus" value={kpis.total} tone="navy" loading={loading} />
        <KpiCard label="Notés" value={kpis.graded} tone="teal" />
        <KpiCard label="En retard" value={kpis.late} tone={kpis.late > 0 ? 'rose' : 'role'} />
        <KpiCard label="Moyenne" value={kpis.avg == null ? '—' : kpis.avg.toFixed(1)} tone="gold" />
      </KpiGrid>

      <div className="mb-5">
        <InfoCard title="Détails du devoir" rows={[
          { label: 'Échéance', value: dtm(homework.due_at), icon: <Clock size={15} /> },
          { label: 'Classe & matière', value: `${homework.classroom_name} · ${homework.subject_name}`, icon: <GraduationCap size={15} /> },
          { label: 'Année scolaire', value: homework.academic_year_name, icon: <CalendarDays size={15} /> },
          { label: 'Consignes', value: homework.instructions || '—', icon: <Tag size={15} /> },
        ]} />
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><Users size={16} className="t-text-3" /> Rendus des élèves <span className="t-text-3 ml-1 text-[13px] font-normal">{rows.length}</span></h2>
      </div>

      <GridTable loading={loading} data={filtered} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={980} emptyMessage={rows.length ? 'Aucun rendu ne correspond aux filtres.' : 'Aucun rendu pour ce devoir.'} />
      {slot}
    </div>
  );
}
