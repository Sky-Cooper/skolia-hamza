import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, Plus, ClipboardList, CalendarDays, GraduationCap, Tag, Users, Star, Percent } from 'lucide-react';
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
  fetchAssessments, fetchAllAssessments, createAssessment, updateAssessment, deleteAssessment, fetchAllResults,
  fetchResults, createResult, updateResult, fetchYearOptions, fetchTermOptions, fetchClassroomOptions,
  fetchClassroomSubjectOptions, fetchStudentOptions,
  ASSESSMENT_TYPES, type Assessment, type AssessmentResult, type SubjectOption, type TermOption, type Option, type FilterParams,
} from './api';

const TL = Object.fromEntries(ASSESSMENT_TYPES.map((t) => [t.value, t.label]));
const TYPE_TONE: Record<string, PillTone> = { QUIZ: 'navy', EXAM: 'rose', ORAL: 'gold', HOMEWORK: 'teal', PROJECT: 'role' };
const dd = (s?: string | null) => (s ? new Date(s).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');

export function EvaluationsPage() {
  const [open, setOpen] = useState<Assessment | null>(null);
  if (open) return <AssessmentDetailView assessment={open} onBack={() => setOpen(null)} onChanged={setOpen} />;
  return <AssessmentList onOpen={setOpen} />;
}

function AssessmentList({ onOpen }: { onOpen: (a: Assessment) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [terms, setTerms] = useState<TermOption[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [all, setAll] = useState<Assessment[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [mode, setMode] = useState<'list' | 'create' | { edit: Assessment }>('list');
  const [confirm, setConfirm] = useState<Assessment | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Assessment>(
    (p) => fetchAssessments(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchYearOptions().then(setYears).catch(() => {}); fetchTermOptions().then(setTerms).catch(() => {}); fetchClassroomOptions().then(setClasses).catch(() => {}); fetchClassroomSubjectOptions().then(setSubjects).catch(() => {}); }, []);
  useEffect(() => {
    fetchAllAssessments().then((r) => setAll(r.results)).catch(() => {});
    fetchAllResults().then((r) => { const c: Record<number, number> = {}; r.results.forEach((x) => { c[x.assessment] = (c[x.assessment] ?? 0) + 1; }); setCounts(c); }).catch(() => {});
  }, [bump]);

  const kpis = useMemo(() => {
    const now = new Date();
    return {
      active: all.filter((a) => a.is_active).length,
      upcoming: all.filter((a) => a.due_date && new Date(a.due_date) >= now).length,
      results: Object.values(counts).reduce((n, v) => n + v, 0),
      draft: all.filter((a) => !a.published_at).length,
    };
  }, [all, counts]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteAssessment(confirm.id); fire('success', 'Évaluation supprimée.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Titre', placeholder: 'Contrôle n°2…', icon: ClipboardList, required: true },
      [
        { kind: 'select', name: 'assessment_type', label: 'Type', options: ASSESSMENT_TYPES, required: true },
        { kind: 'select', name: 'classroom', label: 'Classe', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true, required: true },
        { kind: 'custom', name: 'subject', render: ({ values, set }) => <SubjectField classroom={String(values.classroom ?? '')} subjects={subjects} value={String(values.subject ?? '')} onChange={(v) => set('subject', v)} /> },
      ],
      [
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
        { kind: 'custom', name: 'term', render: ({ values, set }) => <TermField year={String(values.academic_year ?? '')} terms={terms} value={String(values.term ?? '')} onChange={(v) => set('term', v)} /> },
        { kind: 'date', name: 'due_date', label: 'Date' },
      ],
      [
        { kind: 'number', name: 'max_score', label: 'Note maximale', placeholder: '20', icon: Star },
        { kind: 'number', name: 'coefficient', label: 'Coefficient', placeholder: '1', icon: Percent },
        { kind: 'select', name: 'published', label: 'Publication', options: [{ value: 'true', label: 'Publié' }, { value: 'false', label: 'Brouillon' }] },
      ],
      { kind: 'textarea', name: 'topics', label: 'Notions évaluées', placeholder: 'Chapitres / thèmes…', rows: 2 },
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Consignes…', rows: 2 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier l’évaluation' : 'Nouvelle évaluation'} subtitle="Contrôle, examen, oral…" onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, assessment_type: editing.assessment_type, classroom: String(editing.classroom), subject: String(editing.subject), academic_year: String(editing.academic_year), term: editing.term ? String(editing.term) : '', due_date: editing.due_date ?? '', max_score: editing.max_score, coefficient: editing.coefficient, published: editing.published_at ? 'true' : 'false', topics: editing.topics, description: editing.description, is_active: String(editing.is_active) }
            : { assessment_type: 'QUIZ', max_score: '20', coefficient: '1', published: 'true', is_active: 'true', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer l’évaluation'} successMessage={editing ? 'Évaluation mise à jour.' : 'Évaluation créée.'}
          validate={(v) => { if (!v.title) return 'Saisissez un titre.'; if (!v.classroom) return 'Choisissez la classe.'; if (!v.subject) return 'Choisissez la matière.'; if (!v.academic_year) return "Choisissez l'année."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const publishedAt = v.published === 'true' ? (editing?.published_at ?? new Date().toISOString()) : null;
            const body = { title: String(v.title), assessment_type: String(v.assessment_type), classroom: Number(v.classroom), subject: Number(v.subject), academic_year: Number(v.academic_year), term: v.term ? Number(v.term) : null, due_date: v.due_date ? String(v.due_date) : null, max_score: String(v.max_score || '20'), coefficient: String(v.coefficient || '1'), published_at: publishedAt, topics: String(v.topics || ''), description: String(v.description || ''), is_active: v.is_active === 'true' };
            if (editing) await updateAssessment(editing.id, body); else await createAssessment(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<Assessment>[] = [
    { key: 'title', header: 'Évaluation', width: '1.9fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Titre…' }, render: (a) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: 'var(--panel)', color: 'var(--role)' }}><ClipboardList size={14} /></span>
        <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{a.title}</span><span className="t-text-3 block truncate text-[11px]">{a.subject_name} · {a.classroom_name}</span></span>
      </span>
    ) },
    { key: 'type', header: 'Type', width: '1fr', filter: { type: 'select', key: 'assessment_type', options: ASSESSMENT_TYPES }, render: (a) => <Pill tone={TYPE_TONE[a.assessment_type] ?? 'slate'} dot>{TL[a.assessment_type] ?? a.assessment_type}</Pill> },
    { key: 'class', header: 'Classe', width: '1fr', filter: { type: 'select', key: 'classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (a) => <span className="t-text-2 truncate text-[12px]">{a.classroom_name}</span> },
    { key: 'date', header: 'Date', width: '1fr', sort: 'due_date', filter: { type: 'dateRange', keyFrom: 'due_date_after', keyTo: 'due_date_before' }, render: (a) => <span className="num t-text-2 text-[12px]">{dd(a.due_date)}</span> },
    { key: 'bareme', header: 'Barème', width: '0.9fr', align: 'right', render: (a) => <span className="num t-text-2 text-[12px]">/{Number(a.max_score)} · c{Number(a.coefficient)}</span> },
    { key: 'pub', header: 'Publication', width: '1fr', render: (a) => <Pill tone={a.published_at ? 'teal' : 'gold'} dot>{a.published_at ? 'Publié' : 'Brouillon'}</Pill> },
    { key: 'state', header: 'État', width: '0.8fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (a) => <Pill tone={a.is_active ? 'teal' : 'slate'} dot>{a.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'res', header: 'Notes', width: '0.7fr', align: 'right', sortClient: (a, b) => (counts[a.id] ?? 0) - (counts[b.id] ?? 0), render: (a) => <span className="num t-text-2 text-[12px]">{counts[a.id] ?? 0}</span> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (a) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => onOpen(a)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: a })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(a)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="ped-assessments" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Évaluations</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les contrôles, examens et notes des classes.</p>
        </div>
        <AddButton label="Nouvelle évaluation" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Évaluations actives" value={kpis.active} tone="navy" />
        <KpiCard label="À venir" value={kpis.upcoming} tone="gold" />
        <KpiCard label="Notes saisies" value={kpis.results} tone="teal" />
        <KpiCard label="Brouillons" value={kpis.draft} tone={kpis.draft > 0 ? 'rose' : 'role'} />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(a) => onOpen(a)} filters={filters} onFiltersChange={setFilters} minWidth={1240} emptyMessage={error ?? 'Aucune évaluation.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’évaluation" message={`Supprimer « ${confirm?.title} » et ses notes ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

function SubjectField({ classroom, subjects, value, onChange }: { classroom: string; subjects: SubjectOption[]; value: string; onChange: (v: string) => void }) {
  const opts = (classroom ? subjects.filter((s) => String(s.classroom) === classroom) : []).map((s) => ({ value: String(s.value), label: s.label }));
  useEffect(() => { if (value && !opts.some((o) => o.value === value)) onChange(''); /* eslint-disable-next-line */ }, [classroom]);
  return <FormSelect label="Matière" required value={value} onChange={onChange} options={opts} searchable placeholder={!classroom ? 'Choisissez la classe…' : opts.length ? 'Matière…' : 'Aucune matière'} />;
}
function TermField({ year, terms, value, onChange }: { year: string; terms: TermOption[]; value: string; onChange: (v: string) => void }) {
  const opts = (year ? terms.filter((t) => String(t.year) === year) : terms).map((t) => ({ value: String(t.value), label: t.label }));
  useEffect(() => { if (value && !opts.some((o) => o.value === value)) onChange(''); /* eslint-disable-next-line */ }, [year]);
  return <FormSelect label="Trimestre" value={value} onChange={onChange} options={[{ value: '', label: '— Aucun —' }, ...opts]} placeholder="Trimestre…" />;
}

/* ------------------------------ Assessment detail ------------------------------ */
function AssessmentDetailView({ assessment, onBack, onChanged }: { assessment: Assessment; onBack: () => void; onChanged: (a: Assessment) => void }) {
  const [rows, setRows] = useState<AssessmentResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Option[]>([]);
  const [mode, setMode] = useState<'list' | 'add' | { edit: AssessmentResult }>('list');
  const [filters, setFilters] = useState<FilterValues>({});
  const { slot } = useToast();
  const max = Number(assessment.max_score) || 20;

  const load = () => { setLoading(true); fetchResults(assessment.id).then((r) => setRows(r.results)).catch(() => setRows([])).finally(() => setLoading(false)); };
  useEffect(load, [assessment.id]);
  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);

  const kpis = useMemo(() => {
    const scored = rows.filter((r) => r.score != null).map((r) => Number(r.score));
    const avg = scored.length ? scored.reduce((n, s) => n + s, 0) / scored.length : null;
    return { total: rows.length, avg, hi: scored.length ? Math.max(...scored) : null, lo: scored.length ? Math.min(...scored) : null };
  }, [rows]);

  const filtered = useMemo(() => rows.filter((r) => !filters.search || r.student_full_name.toLowerCase().includes(String(filters.search).toLowerCase())), [rows, filters]);

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const scoredIds = new Set(rows.map((r) => r.student));
    const formRows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: (editing ? students : students.filter((s) => !scoredIds.has(s.value))).map((s) => ({ value: String(s.value), label: s.label })), searchable: true, required: true, disabled: !!editing },
      { kind: 'number', name: 'score', label: `Note (/${max})`, placeholder: '0', icon: Star, required: true },
      { kind: 'textarea', name: 'remarks', label: 'Remarque', placeholder: 'Appréciation…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier la note' : 'Saisir une note'} subtitle={`${assessment.title} · /${max}`} onBack={() => setMode('list')}>
        <EntityForm rows={formRows} initial={editing ? { student: String(editing.student), score: editing.score ?? '', remarks: editing.remarks } : {}} submitLabel="Enregistrer" successMessage="Note enregistrée."
          validate={(v) => { if (!v.student) return "Choisissez l'élève."; if (v.score === '' || v.score == null) return 'Saisissez la note.'; if (Number(v.score) > max) return `La note dépasse le barème (/${max}).`; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); load(); }}
          onSubmit={async (v) => {
            if (editing) await updateResult(editing.id, { score: Number(v.score), remarks: String(v.remarks || '') });
            else await createResult({ assessment: assessment.id, student: Number(v.student), score: Number(v.score), remarks: String(v.remarks || '') });
          }} />
      </FormShell>
    );
  }

  const columns: Column<AssessmentResult>[] = [
    { key: 'student', header: 'Élève', width: '1.8fr', filter: { type: 'search', key: 'search', placeholder: 'Élève…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'score', header: 'Note', width: '1fr', render: (r) => r.score != null ? <span className="num text-[13px] font-semibold" style={{ color: Number(r.score) >= max / 2 ? 'var(--teal)' : 'var(--rose)' }}>{r.score} <span className="t-text-3 font-normal">/ {max}</span></span> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'remarks', header: 'Remarque', width: '2fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.remarks || '—'}</span> },
    { key: 'by', header: 'Noté par', width: '1.1fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.graded_by_full_name || '—'}</span> },
    { key: 'actions', header: '', width: '52px', align: 'right', render: (r) => <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn> },
  ];

  return (
    <div data-route="ped-assessments" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Évaluations', onClick: onBack }, { label: assessment.title }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><ClipboardList size={20} /></span>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{assessment.title}</h1>
          <p className="t-text-3 text-[12.5px]">{assessment.subject_name} · {assessment.classroom_name} · /{max}</p>
        </div>
        <Pill tone={TYPE_TONE[assessment.assessment_type] ?? 'slate'} dot>{TL[assessment.assessment_type]}</Pill>
        <div className="flex-1" />
        <button type="button" onClick={() => { onBack(); setTimeout(() => onChanged(assessment), 0); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
      </section>

      <KpiGrid>
        <KpiCard label="Notes saisies" value={kpis.total} tone="navy" loading={loading} />
        <KpiCard label="Moyenne" value={kpis.avg == null ? '—' : kpis.avg.toFixed(1)} sub={kpis.avg == null ? '' : `/ ${max}`} tone="gold" />
        <KpiCard label="Meilleure note" value={kpis.hi == null ? '—' : kpis.hi} tone="teal" />
        <KpiCard label="Note la plus basse" value={kpis.lo == null ? '—' : kpis.lo} tone={kpis.lo != null && kpis.lo < max / 2 ? 'rose' : 'role'} />
      </KpiGrid>

      <div className="mb-5">
        <InfoCard title="Détails de l’évaluation" rows={[
          { label: 'Date', value: dd(assessment.due_date), icon: <CalendarDays size={15} /> },
          { label: 'Classe & matière', value: `${assessment.classroom_name} · ${assessment.subject_name}`, icon: <GraduationCap size={15} /> },
          { label: 'Barème', value: `Note max ${Number(assessment.max_score)} · coefficient ${Number(assessment.coefficient)}${assessment.term_name ? ` · ${assessment.term_name}` : ''}`, icon: <Star size={15} /> },
          { label: 'Notions / description', value: assessment.topics || assessment.description || '—', icon: <Tag size={15} /> },
        ]} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><Users size={16} className="t-text-3" /> Notes des élèves <span className="t-text-3 ml-1 text-[13px] font-normal">{rows.length}</span></h2>
        <button type="button" onClick={() => setMode('add')} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Saisir une note</button>
      </div>

      <GridTable loading={loading} data={filtered} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={900} emptyMessage={rows.length ? 'Aucun élève ne correspond.' : 'Aucune note saisie. Ajoutez-en une.'} />
      {slot}
    </div>
  );
}
