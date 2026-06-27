import { useEffect, useState, type ReactNode } from 'react';
import { ChevronRight, ChevronLeft, CalendarDays, Hash, GraduationCap, User, BookOpen, Building2, Users, Layers, ListOrdered, Eye, Pencil, Trash2, Tag, ArrowUpDown, Calculator, Star, Award, AlertTriangle, Clock, FileText, CheckCircle2, MapPin, Bus, UtensilsCrossed } from 'lucide-react';
import {
  GridTable, AddButton, Pagination, Panel, EntityForm, Pill, KpiCard, KpiGrid, DetailView, ConfirmDialog, Toast,
  type Column, type EntityRow, type PillTone, type ToastType, type FilterValues,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList, type Page } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import {
  fetchYears, fetchAllYears, createYear, updateYear, deleteYear,
  fetchTerms, fetchTermsList, fetchAllTerms, createTerm, updateTerm, deleteTerm,
  fetchClassrooms, fetchClassroomsByNiveau, fetchClassroomsList, createClassroom, updateClassroom, deleteClassroom,
  fetchGradeLevels, fetchAllGradeLevels, createGradeLevel, updateGradeLevel, deleteGradeLevel,
  fetchClassroomSubjects, fetchClassroomSubjectsList, createClassroomSubject, updateClassroomSubject, deleteClassroomSubject,
  fetchStudentsByYear, fetchStudentsByClass, fetchStudentsList, updateStudent, deleteStudent,
  fetchStudentOptions, fetchClassroomSeats, createClassroomSeat,
  fetchStudentAttendance, fetchStudentIncidents, fetchStudentGoldenPoints,
  fetchSubjectOptions, fetchTeacherOptions, ACADEMIC_PAGE_SIZE,
  type AcademicYear, type Term, type Classroom, type ClassroomSubject, type StudentLite, type GradeLevel, type Option,
} from './api';

const TODAY = new Date().toLocaleDateString('en-CA');
const fmtDate = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');
const GENDER = (g: string) => (g === 'MALE' ? 'Garçon' : g === 'FEMALE' ? 'Fille' : '—');

const TERM_TYPES = [
  { value: 'TERM_1', label: 'Trimestre 1' }, { value: 'TERM_2', label: 'Trimestre 2' }, { value: 'TERM_3', label: 'Trimestre 3' },
  { value: 'SEMESTER_1', label: 'Semestre 1' }, { value: 'SEMESTER_2', label: 'Semestre 2' },
];
const termLabel = (v: string) => TERM_TYPES.find((t) => t.value === v)?.label ?? v;
const ACTIVE_OPTS = [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }];
const YESNO_OPTS = [{ value: 'true', label: 'Oui' }, { value: 'false', label: 'Non' }];
const GENDER_OPTS = [{ value: 'MALE', label: 'Garçon' }, { value: 'FEMALE', label: 'Fille' }];

/** En cours / Terminé / À venir from a date window. */
function periodState(start: string, end: string, isCurrent?: boolean): { label: string; tone: PillTone } {
  if (isCurrent) return { label: 'En cours', tone: 'teal' };
  if (end && end < TODAY) return { label: 'Terminé', tone: 'slate' };
  if (start && start > TODAY) return { label: 'À venir', tone: 'gold' };
  return { label: 'En cours', tone: 'teal' };
}
const PeriodPill = ({ start, end, isCurrent }: { start: string; end: string; isCurrent?: boolean }) => {
  const s = periodState(start, end, isCurrent);
  return <Pill tone={s.tone} dot>{s.label}</Pill>;
};
const StatePill = ({ active }: { active: boolean }) => <Pill tone={active ? 'teal' : 'slate'} dot>{active ? 'Actif' : 'Archivé'}</Pill>;

/** Découpage of a year: semestriel / trimestriel / mixte, from its terms' types. */
type Decoupage = 'semester' | 'trimester' | 'mixed' | null;
function decoupageOf(types: string[]): Decoupage {
  const sem = types.some((t) => t.startsWith('SEMESTER'));
  const tri = types.some((t) => t.startsWith('TERM'));
  return sem && tri ? 'mixed' : sem ? 'semester' : tri ? 'trimester' : null;
}
const DECOUPAGE_LABEL: Record<'semester' | 'trimester' | 'mixed', string> = { semester: 'Semestriel', trimester: 'Trimestriel', mixed: 'Mixte' };
const decoupageLabel = (d: Decoupage) => (d ? DECOUPAGE_LABEL[d] : '—');
const DecoupagePill = ({ system }: { system: Decoupage }) => {
  if (!system) return null;
  const tone: PillTone = system === 'semester' ? 'teal' : system === 'trimester' ? 'gold' : 'slate';
  return <Pill tone={tone}>{DECOUPAGE_LABEL[system]}</Pill>;
};

function useSub<T>(fetcher: () => Promise<Page<T>>, dep: number) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetcher().then((r) => active && setData(r.results)).catch(() => active && setData([])).finally(() => active && setLoading(false));
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep]);
  return { data, loading };
}

function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 pt-6 text-[12.5px]">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={12} className="t-text-3 opacity-50" />}
          {it.onClick ? <button type="button" onClick={it.onClick} className="t-text-3 transition hover:t-text">{it.label}</button> : <span className="t-text font-medium">{it.label}</span>}
        </span>
      ))}
    </div>
  );
}

/** Round back-arrow that returns one level up in the hierarchy. */
function BackBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Retour" title="Retour" className="t-text-3 t-hover ring-focus flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border t-border transition">
      <ChevronLeft size={18} />
    </button>
  );
}

function SectionHead({ title, count, onAdd, label }: { title: string; count?: number; onAdd?: () => void; label?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-4">
      <h2 className="t-text text-[16px] font-semibold">{title}{count !== undefined && <span className="t-text-3 ml-2 text-[13px] font-normal">{count}</span>}</h2>
      {onAdd && label && <AddButton label={label} onClick={onAdd} />}
    </div>
  );
}

/** Full-page form shell: back-arrow header + white Panel. Used for create AND edit. */
function FormShell({ title, subtitle, onBack, children }: { title: string; subtitle?: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex items-center gap-3 pt-6 pb-6">
        <button type="button" onClick={onBack} aria-label="Retour" className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl transition">
          <ChevronLeft size={18} />
        </button>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{title}</h1>
          {subtitle && <p className="t-text-3 mt-0.5 text-[12.5px]">{subtitle}</p>}
        </div>
      </section>
      <div className="mx-auto max-w-2xl">
        <Panel>{children}</Panel>
      </div>
    </div>
  );
}

/** Single row-action icon button. */
function ActBtn({ title, onClick, danger, children }: { title: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button" title={title}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition"
      style={danger ? { color: 'var(--rose)' } : undefined}
    >
      {children}
    </button>
  );
}
function RowActions({ onDetail, onEdit, onDelete }: { onDetail: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex items-center justify-end gap-1">
      <ActBtn title="Détail" onClick={onDetail}><Eye size={15} /></ActBtn>
      <ActBtn title="Modifier" onClick={onEdit}><Pencil size={14} /></ActBtn>
      <ActBtn title="Supprimer" danger onClick={onDelete}><Trash2 size={14} /></ActBtn>
    </div>
  );
}
function DetailActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" onClick={onEdit} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}>
        <Pencil size={13} /> Modifier
      </button>
      <button type="button" onClick={onDelete} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}>
        <Trash2 size={13} /> Supprimer
      </button>
    </>
  );
}

/** Shared detail / edit / delete state + delete runner for a grid of `T`. */
function useRowOps<T extends { id: number }>(remove: (id: number) => Promise<void>, refresh: () => void) {
  const [detail, setDetail] = useState<T | null>(null);
  const [editRow, setEditRow] = useState<T | null>(null);
  const [confirmRow, setConfirmRow] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });
  const doDelete = async () => {
    if (!confirmRow) return;
    setBusy(true);
    try {
      await remove(confirmRow.id);
      fire('success', 'Supprimé.');
      setConfirmRow(null);
      setDetail(null);
      refresh();
    } catch (err) {
      fire('error', err instanceof ApiError ? err.firstMessage : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return { detail, setDetail, editRow, setEditRow, confirmRow, setConfirmRow, busy, toast, setToast, doDelete };
}

function ToastSlot({ toast, onClose }: { toast: { type: ToastType; msg: string; key: number } | null; onClose: () => void }) {
  return <div className="fixed top-4 right-4 z-[200]">{toast && <Toast key={toast.key} type={toast.type} message={toast.msg} onClose={onClose} />}</div>;
}

/* ================================ Navigation ================================ */
export function AcademicPage() {
  const [year, setYear] = useState<AcademicYear | null>(null);
  const [term, setTerm] = useState<Term | null>(null);
  const [niveau, setNiveau] = useState<GradeLevel | null>(null);
  const [klass, setKlass] = useState<Classroom | null>(null);

  const home = () => { setYear(null); setTerm(null); setNiveau(null); setKlass(null); };
  const toYear = () => { setTerm(null); setNiveau(null); setKlass(null); };
  const toTerm = () => { setNiveau(null); setKlass(null); };
  const toNiveau = () => setKlass(null);

  if (year && term && niveau && klass) return <ClassDetailView year={year} term={term} niveau={niveau} klass={klass} onHome={home} onYear={toYear} onTerm={toTerm} onNiveau={toNiveau} />;
  if (year && term && niveau) return <ClassesView year={year} term={term} niveau={niveau} onHome={home} onYear={toYear} onTerm={toTerm} onOpenClass={setKlass} />;
  if (year && term) return <NiveauxView year={year} term={term} onHome={home} onYear={toYear} onOpenNiveau={setNiveau} />;
  if (year) return <SemestersView year={year} onBack={() => setYear(null)} onOpenTerm={setTerm} />;
  return <YearsView onOpenYear={setYear} />;
}

/* ============================== 1 · Years ================================== */
function YearsView({ onOpenYear }: { onOpenYear: (y: AcademicYear) => void }) {
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const { data, count, page, setPage, loading, error } = usePaginatedList<AcademicYear>((p) => fetchYears(p, filters), [bump, filters], { errorMessage: 'Impossible de charger les années.' });
  const ops = useRowOps<AcademicYear>(deleteYear, refresh);
  // KPIs reflect platform totals — independent of the list filters.
  const allYears = useSub<AcademicYear>(() => fetchAllYears(), bump);
  const [termInfo, setTermInfo] = useState<Record<number, { count: number; system: Decoupage }>>({});

  useEffect(() => {
    fetchAllTerms().then((r) => {
      const byYear: Record<number, string[]> = {};
      r.results.forEach((t) => { (byYear[t.academic_year] ??= []).push(t.term_type); });
      const out: Record<number, { count: number; system: Decoupage }> = {};
      Object.entries(byYear).forEach(([k, types]) => { out[Number(k)] = { count: types.length, system: decoupageOf(types) }; });
      setTermInfo(out);
    }).catch(() => {});
  }, [bump]);

  const yearRows = (): EntityRow[] => [
    { kind: 'text', name: 'name', label: 'Nom *', placeholder: '2025–2026', icon: CalendarDays },
    [{ kind: 'date', name: 'start_date', label: 'Début' }, { kind: 'date', name: 'end_date', label: 'Fin' }],
    [
      { kind: 'select', name: 'is_current', label: 'Année en cours', options: [{ value: 'false', label: 'Non' }, { value: 'true', label: 'Oui' }] },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Archivée' }] },
    ],
  ];

  if (creating) {
    return (
      <FormShell title="Nouvelle année scolaire" subtitle="Définissez la période de l'année." onBack={() => setCreating(false)}>
        <EntityForm
          rows={yearRows()} initial={{ name: '', start_date: TODAY, end_date: TODAY, is_current: 'false', is_active: 'true' }}
          submitLabel="Créer l'année" successMessage="Année créée."
          validate={(v) => (!v.name ? 'Le nom est requis.' : null)}
          onCancel={() => setCreating(false)} onSuccess={() => { setCreating(false); refresh(); }}
          onSubmit={async (v) => { await createYear({ name: String(v.name), start_date: String(v.start_date), end_date: String(v.end_date), is_current: v.is_current === 'true', is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.editRow) {
    const y = ops.editRow;
    return (
      <FormShell title="Modifier l'année" subtitle={y.name} onBack={() => ops.setEditRow(null)}>
        <EntityForm
          rows={yearRows()} initial={{ name: y.name, start_date: y.start_date, end_date: y.end_date, is_current: String(y.is_current), is_active: String(y.is_active) }}
          submitLabel="Enregistrer" successMessage="Année mise à jour."
          validate={(v) => (!v.name ? 'Le nom est requis.' : null)}
          onCancel={() => ops.setEditRow(null)} onSuccess={() => { ops.setEditRow(null); ops.setDetail(null); refresh(); }}
          onSubmit={async (v) => { await updateYear(y.id, { name: String(v.name), start_date: String(v.start_date), end_date: String(v.end_date), is_current: v.is_current === 'true', is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.detail) {
    const y = ops.detail;
    return (
      <>
        <DetailView
          title={y.name} subtitle={`${fmtDate(y.start_date)} – ${fmtDate(y.end_date)}`} onBack={() => ops.setDetail(null)}
          avatar={{ name: y.name }} badge={<><PeriodPill start={y.start_date} end={y.end_date} isCurrent={y.is_current} /><StatePill active={y.is_active} /></>}
          actions={<DetailActions onEdit={() => ops.setEditRow(y)} onDelete={() => ops.setConfirmRow(y)} />}
          sections={[{ fields: [
            { label: 'Début', value: fmtDate(y.start_date), icon: <CalendarDays size={15} /> },
            { label: 'Fin', value: fmtDate(y.end_date), icon: <CalendarDays size={15} /> },
            { label: 'Périodes', value: String(termInfo[y.id]?.count ?? 0), icon: <Layers size={15} /> },
            { label: 'Découpage', value: decoupageLabel(termInfo[y.id]?.system ?? null), icon: <Layers size={15} /> },
            { label: 'Année en cours', value: y.is_current ? 'Oui' : 'Non', icon: <Eye size={15} /> },
            { label: 'État', value: y.is_active ? 'Active' : 'Archivée', icon: <Tag size={15} /> },
            { label: 'Créée le', value: fmtDate(y.created_at), icon: <CalendarDays size={15} /> },
          ] }]}
        />
        <DeleteDialog ops={ops} label="l'année" name={y.name} extra="Tous ses semestres et classes seront aussi supprimés." />
        <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
      </>
    );
  }

  const columns: Column<AcademicYear>[] = [
    { key: 'name', header: 'Année scolaire', width: '1.4fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: "Nom de l'année…" }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'start', header: 'Début', width: '1fr', sort: 'start_date', filter: { type: 'dateRange', keyFrom: 'start_date_after', keyTo: 'start_date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.start_date)}</span> },
    { key: 'end', header: 'Fin', width: '1fr', filter: { type: 'dateRange', keyFrom: 'end_date_after', keyTo: 'end_date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.end_date)}</span> },
    { key: 'state', header: 'État', width: '1fr', filter: { type: 'select', key: 'is_current', options: [{ value: 'true', label: 'En cours' }, { value: 'false', label: 'Non' }] }, render: (r) => <PeriodPill start={r.start_date} end={r.end_date} isCurrent={r.is_current} /> },
    { key: 'statut', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'is_active', options: ACTIVE_OPTS }, render: (r) => <StatePill active={r.is_active} /> },
    {
      key: 'periods', header: 'Périodes', width: '1.5fr',
      render: (r) => {
        const info = termInfo[r.id];
        return (
          <span className="flex items-center gap-2">
            <span className="num t-text-2 text-[12px]">{info?.count ?? 0}</span>
            <DecoupagePill system={info?.system ?? null} />
          </span>
        );
      },
    },
    { key: 'created', header: 'Créée le', width: '1.1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
    { key: 'actions', header: '', width: '120px', align: 'right', render: (r) => <RowActions onDetail={() => ops.setDetail(r)} onEdit={() => ops.setEditRow(r)} onDelete={() => ops.setConfirmRow(r)} /> },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Années scolaires</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Ouvrez une année pour gérer ses semestres, ses niveaux et ses classes.</p>
        </div>
        <AddButton label="Nouvelle année" onClick={() => setCreating(true)} />
      </section>

      <KpiGrid>
        <KpiCard label="Total années" value={allYears.data.length} tone="navy" loading={allYears.loading} />
        <KpiCard label="En cours" value={allYears.data.filter((y) => periodState(y.start_date, y.end_date, y.is_current).label === 'En cours').length} tone="teal" loading={allYears.loading} />
        <KpiCard label="À venir" value={allYears.data.filter((y) => periodState(y.start_date, y.end_date).label === 'À venir').length} tone="gold" loading={allYears.loading} />
        <KpiCard label="Terminées" value={allYears.data.filter((y) => periodState(y.start_date, y.end_date).label === 'Terminé').length} loading={allYears.loading} />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={onOpenYear} filters={filters} onFiltersChange={setFilters} minWidth={1040} emptyMessage={error ?? 'Aucune année scolaire.'} />
      <Pagination page={page} count={count} pageSize={ACADEMIC_PAGE_SIZE} onChange={setPage} />
      <DeleteDialog ops={ops} label="l'année" name={ops.confirmRow?.name ?? ''} extra="Tous ses semestres et classes seront aussi supprimés." />
      <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
    </div>
  );
}

/* ============================ 2 · Semesters ================================ */
function SemestersView({ year, onBack, onOpenTerm }: { year: AcademicYear; onBack: () => void; onOpenTerm: (t: Term) => void }) {
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [filters, setFilters] = useState<FilterValues>({});
  const list = usePaginatedList<Term>((p) => fetchTermsList(year.id, p, filters), [year.id, bump, filters], { errorMessage: 'Impossible de charger les semestres.' });
  // KPIs reflect this year's totals — independent of the list filters.
  const allTerms = useSub<Term>(() => fetchTerms(year.id), bump);
  const [creating, setCreating] = useState(false);
  const ops = useRowOps<Term>(deleteTerm, refresh);

  // Two periods overlap when each starts before the other ends (touching edges allowed).
  const overlaps = (s: string, e: string, excludeId?: number) =>
    allTerms.data.some((t) => t.id !== excludeId && s < t.end_date && e > t.start_date);
  const validateTerm = (v: Record<string, unknown>, excludeId?: number): string | null => {
    if (!v.name) return 'Le nom est requis.';
    const s = String(v.start_date || ''), e = String(v.end_date || '');
    if (s && e && e <= s) return 'La date de fin doit être postérieure au début.';
    if (s && e && overlaps(s, e, excludeId)) return 'Cette période en chevauche une autre. Choisissez des dates distinctes.';
    return null;
  };
  const termFormRows = (): EntityRow[] => [
    { kind: 'text', name: 'name', label: 'Nom *', placeholder: 'Semestre 1', icon: Hash },
    { kind: 'select', name: 'term_type', label: 'Type *', options: TERM_TYPES },
    [{ kind: 'date', name: 'start_date', label: 'Début' }, { kind: 'date', name: 'end_date', label: 'Fin' }],
    { kind: 'select', name: 'is_active', label: 'État', options: ACTIVE_OPTS },
  ];

  if (creating) {
    return (
      <FormShell title="Nouveau semestre / trimestre" subtitle={year.name} onBack={() => setCreating(false)}>
        <EntityForm
          rows={termFormRows()} initial={{ name: '', term_type: 'SEMESTER_1', start_date: year.start_date?.slice(0, 10) || TODAY, end_date: year.start_date?.slice(0, 10) || TODAY, is_active: 'true' }}
          submitLabel="Créer" successMessage="Semestre créé."
          validate={(v) => validateTerm(v)}
          onCancel={() => setCreating(false)} onSuccess={() => { setCreating(false); refresh(); }}
          onSubmit={async (v) => { await createTerm({ academic_year: year.id, name: String(v.name), term_type: String(v.term_type), start_date: String(v.start_date), end_date: String(v.end_date), is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.editRow) {
    const t = ops.editRow;
    return (
      <FormShell title="Modifier le semestre" subtitle={`${year.name} · ${t.name}`} onBack={() => ops.setEditRow(null)}>
        <EntityForm
          rows={termFormRows()} initial={{ name: t.name, term_type: t.term_type, start_date: t.start_date, end_date: t.end_date, is_active: String(t.is_active) }}
          submitLabel="Enregistrer" successMessage="Semestre mis à jour."
          validate={(v) => validateTerm(v, t.id)}
          onCancel={() => ops.setEditRow(null)} onSuccess={() => { ops.setEditRow(null); ops.setDetail(null); refresh(); }}
          onSubmit={async (v) => { await updateTerm(t.id, { name: String(v.name), term_type: String(v.term_type), start_date: String(v.start_date), end_date: String(v.end_date), is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.detail) {
    const t = ops.detail;
    return (
      <>
        <DetailView
          title={t.name} subtitle={termLabel(t.term_type)} onBack={() => ops.setDetail(null)}
          avatar={{ name: t.name }} badge={<><Pill tone="navy">{termLabel(t.term_type)}</Pill><StatePill active={t.is_active} /></>}
          actions={<DetailActions onEdit={() => ops.setEditRow(t)} onDelete={() => ops.setConfirmRow(t)} />}
          sections={[{ fields: [
            { label: 'Type', value: termLabel(t.term_type), icon: <Tag size={15} /> },
            { label: 'Début', value: fmtDate(t.start_date), icon: <CalendarDays size={15} /> },
            { label: 'Fin', value: fmtDate(t.end_date), icon: <CalendarDays size={15} /> },
            { label: 'État', value: t.is_active ? 'Actif' : 'Archivé', icon: <Eye size={15} /> },
          ] }]}
        />
        <DeleteDialog ops={ops} label="le semestre" name={t.name} />
        <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
      </>
    );
  }

  const columns: Column<Term>[] = [
    { key: 'name', header: 'Semestre / Trimestre', width: '1.5fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom du semestre…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'type', header: 'Type', width: '1fr', filter: { type: 'select', key: 'term_type', options: TERM_TYPES }, render: (r) => <Pill tone="navy">{termLabel(r.term_type)}</Pill> },
    { key: 'start', header: 'Début', width: '1fr', sort: 'start_date', filter: { type: 'dateRange', keyFrom: 'start_date_after', keyTo: 'start_date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.start_date)}</span> },
    { key: 'end', header: 'Fin', width: '1fr', filter: { type: 'dateRange', keyFrom: 'end_date_after', keyTo: 'end_date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.end_date)}</span> },
    { key: 'state', header: 'État', width: '1fr', render: (r) => <PeriodPill start={r.start_date} end={r.end_date} /> },
    { key: 'statut', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'is_active', options: ACTIVE_OPTS }, render: (r) => <StatePill active={r.is_active} /> },
    { key: 'actions', header: '', width: '120px', align: 'right', render: (r) => <RowActions onDetail={() => ops.setDetail(r)} onEdit={() => ops.setEditRow(r)} onDelete={() => ops.setConfirmRow(r)} /> },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Années scolaires', onClick: onBack }, { label: year.name }]} />
      <section className="flex flex-wrap items-center justify-between gap-3 pt-4 pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <BackBtn onClick={onBack} />
          <h1 className="t-text text-[24px] font-semibold">{year.name}</h1>
          {year.is_current && <Pill tone="teal" dot>En cours</Pill>}
          <span className="num t-text-3 text-[12.5px]">{fmtDate(year.start_date)} – {fmtDate(year.end_date)}</span>
        </div>
        <AddButton label="Nouveau semestre" onClick={() => setCreating(true)} />
      </section>

      <KpiGrid>
        <KpiCard label="Total périodes" value={allTerms.data.length} tone="navy" loading={allTerms.loading} />
        <KpiCard label="En cours" value={allTerms.data.filter((t) => periodState(t.start_date, t.end_date).label === 'En cours').length} tone="teal" loading={allTerms.loading} />
        <KpiCard label="À venir" value={allTerms.data.filter((t) => periodState(t.start_date, t.end_date).label === 'À venir').length} tone="gold" loading={allTerms.loading} />
        <KpiCard label="Terminés" value={allTerms.data.filter((t) => periodState(t.start_date, t.end_date).label === 'Terminé').length} loading={allTerms.loading} />
      </KpiGrid>

      <SectionHead title="Semestres / Trimestres" count={list.count} />
      <GridTable loading={list.loading} data={list.data} rowKey={(r) => r.id} columns={columns} onRowClick={onOpenTerm} filters={filters} onFiltersChange={setFilters} minWidth={860} emptyMessage={list.error ?? 'Aucun semestre. Ajoutez-en un pour ouvrir les niveaux.'} />
      <Pagination page={list.page} count={list.count} pageSize={ACADEMIC_PAGE_SIZE} onChange={list.setPage} />
      <DeleteDialog ops={ops} label="le semestre" name={ops.confirmRow?.name ?? ''} />
      <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
    </div>
  );
}

/* ============================== 3 · Niveaux ================================ */
function NiveauxView({ year, term, onHome, onYear, onOpenNiveau }: { year: AcademicYear; term: Term; onHome: () => void; onYear: () => void; onOpenNiveau: (n: GradeLevel) => void }) {
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const list = usePaginatedList<GradeLevel>((p) => fetchGradeLevels(p, filters), [bump, filters], { errorMessage: 'Impossible de charger les niveaux.' });
  // KPIs reflect the school's totals — independent of the list filters.
  const niveaux = useSub<GradeLevel>(() => fetchAllGradeLevels(), bump);
  const classes = useSub<Classroom>(() => fetchClassrooms(year.id), 0);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const ops = useRowOps<GradeLevel>(deleteGradeLevel, refresh);

  useEffect(() => {
    fetchStudentsByYear(year.id).then((r) => {
      const m: Record<number, number> = {};
      r.results.forEach((s) => { if (s.current_classroom) m[s.current_classroom] = (m[s.current_classroom] || 0) + 1; });
      setCounts(m);
    }).catch(() => {});
  }, [year.id]);

  const classesOf = (nid: number) => classes.data.filter((c) => c.grade_level === nid);
  const effectifOf = (nid: number) => classesOf(nid).reduce((n, c) => n + (counts[c.id] ?? 0), 0);
  const capaciteOf = (nid: number) => classesOf(nid).reduce((n, c) => n + c.capacity, 0);

  const niveauRows = (nextOrder: number): EntityRow[] => [
    { kind: 'text', name: 'name', label: 'Nom *', placeholder: '6ème année', icon: Layers },
    [
      { kind: 'text', name: 'code', label: 'Code', placeholder: '6AP', icon: Hash },
      { kind: 'number', name: 'display_order', label: "Ordre d'affichage", placeholder: String(nextOrder), icon: ListOrdered },
    ],
    { kind: 'select', name: 'is_active', label: 'État', options: ACTIVE_OPTS },
  ];

  if (creating) {
    const nextOrder = niveaux.data.length ? Math.max(...niveaux.data.map((g) => g.display_order)) + 1 : 1;
    return (
      <FormShell title="Nouveau niveau" subtitle="Niveau scolaire commun à toute l'école (réutilisé chaque année)." onBack={() => setCreating(false)}>
        <EntityForm
          rows={niveauRows(nextOrder)} initial={{ name: '', code: '', display_order: String(nextOrder), is_active: 'true' }}
          submitLabel="Créer le niveau" successMessage="Niveau créé."
          validate={(v) => (!v.name ? 'Le nom est requis.' : null)}
          onCancel={() => setCreating(false)} onSuccess={() => { setCreating(false); refresh(); }}
          onSubmit={async (v) => { await createGradeLevel({ name: String(v.name), ...(v.code ? { code: String(v.code) } : {}), ...(v.display_order ? { display_order: Number(v.display_order) } : {}), is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.editRow) {
    const g = ops.editRow;
    return (
      <FormShell title="Modifier le niveau" subtitle={g.name} onBack={() => ops.setEditRow(null)}>
        <EntityForm
          rows={niveauRows(g.display_order)} initial={{ name: g.name, code: g.code, display_order: String(g.display_order), is_active: String(g.is_active) }}
          submitLabel="Enregistrer" successMessage="Niveau mis à jour."
          validate={(v) => (!v.name ? 'Le nom est requis.' : null)}
          onCancel={() => ops.setEditRow(null)} onSuccess={() => { ops.setEditRow(null); ops.setDetail(null); refresh(); }}
          onSubmit={async (v) => { await updateGradeLevel(g.id, { name: String(v.name), code: String(v.code || ''), display_order: Number(v.display_order || 1), is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.detail) {
    const g = ops.detail;
    return (
      <>
        <DetailView
          title={g.name} subtitle={g.code || 'Niveau scolaire'} onBack={() => ops.setDetail(null)}
          avatar={{ name: g.name }} badge={<><Pill tone="gold">Niveau</Pill><StatePill active={g.is_active} /></>}
          actions={<DetailActions onEdit={() => ops.setEditRow(g)} onDelete={() => ops.setConfirmRow(g)} />}
          sections={[{ fields: [
            { label: 'Code', value: g.code || '—', icon: <Hash size={15} /> },
            { label: "Ordre d'affichage", value: String(g.display_order), icon: <ArrowUpDown size={15} /> },
            { label: 'Classes (cette année)', value: String(classesOf(g.id).length), icon: <GraduationCap size={15} /> },
            { label: 'État', value: g.is_active ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
          ] }]}
        />
        <DeleteDialog ops={ops} label="le niveau" name={g.name} extra="Les classes rattachées à ce niveau seront aussi supprimées." />
        <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
      </>
    );
  }

  const totalClasses = classes.data.length;
  const totalEffectif = classes.data.reduce((n, c) => n + (counts[c.id] ?? 0), 0);
  const niveauxWithClasses = niveaux.data.filter((n) => classesOf(n.id).length > 0).length;

  const columns: Column<GradeLevel>[] = [
    { key: 'name', header: 'Niveau', width: '1.4fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom ou code…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'code', header: 'Code', width: '1fr', sort: 'display_order', render: (r) => (r.code ? <Pill tone="navy">{r.code}</Pill> : <span className="t-text-3 text-[12px]">—</span>) },
    { key: 'nb', header: 'Classes', width: '0.9fr', sortClient: (a, b) => classesOf(a.id).length - classesOf(b.id).length, render: (r) => <span className="num t-text-2 text-[12px]">{classesOf(r.id).length}</span> },
    { key: 'eff', header: 'Effectif', width: '0.9fr', sortClient: (a, b) => effectifOf(a.id) - effectifOf(b.id), render: (r) => <span className="num t-text-2 text-[12px]">{effectifOf(r.id)}</span> },
    { key: 'cap', header: 'Capacité', width: '0.9fr', render: (r) => <span className="num t-text-3 text-[12px]">{capaciteOf(r.id)}</span> },
    { key: 'statut', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'is_active', options: ACTIVE_OPTS }, render: (r) => <StatePill active={r.is_active} /> },
    { key: 'actions', header: '', width: '120px', align: 'right', render: (r) => <RowActions onDetail={() => ops.setDetail(r)} onEdit={() => ops.setEditRow(r)} onDelete={() => ops.setConfirmRow(r)} /> },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Années scolaires', onClick: onHome }, { label: year.name, onClick: onYear }, { label: term.name }]} />
      <section className="flex flex-wrap items-center justify-between gap-3 pt-4 pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <BackBtn onClick={onYear} />
          <h1 className="t-text text-[24px] font-semibold">{term.name}</h1>
          <Pill tone="navy">{termLabel(term.term_type)}</Pill>
          <PeriodPill start={term.start_date} end={term.end_date} />
        </div>
        <AddButton label="Nouveau niveau" onClick={() => setCreating(true)} />
      </section>

      <KpiGrid>
        <KpiCard label="Total niveaux" value={niveaux.data.length} tone="navy" loading={niveaux.loading} />
        <KpiCard label="Niveaux avec classes" value={niveauxWithClasses} tone="teal" loading={niveaux.loading || classes.loading} />
        <KpiCard label="Total classes" value={totalClasses} tone="gold" loading={classes.loading} />
        <KpiCard label="Effectif total" value={totalEffectif} tone="role" loading={classes.loading} />
      </KpiGrid>

      <SectionHead title="Niveaux" count={list.count} />
      <p className="t-text-3 -mt-1 mb-3 text-[11.5px]">Ouvrez un niveau pour voir et gérer ses classes. Les niveaux sont communs à toute l’école et réutilisés chaque année.</p>
      <GridTable loading={list.loading} data={list.data} rowKey={(r) => r.id} columns={columns} onRowClick={onOpenNiveau} filters={filters} onFiltersChange={setFilters} minWidth={860} emptyMessage={list.error ?? 'Aucun niveau. Cliquez sur « Nouveau niveau » pour en créer un.'} />
      <Pagination page={list.page} count={list.count} pageSize={ACADEMIC_PAGE_SIZE} onChange={list.setPage} />
      <DeleteDialog ops={ops} label="le niveau" name={ops.confirmRow?.name ?? ''} extra="Les classes rattachées à ce niveau seront aussi supprimées." />
      <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
    </div>
  );
}

/* ============================== 4 · Classes ================================ */
function ClassesView({ year, term, niveau, onHome, onYear, onTerm, onOpenClass }: { year: AcademicYear; term: Term; niveau: GradeLevel; onHome: () => void; onYear: () => void; onTerm: () => void; onOpenClass: (c: Classroom) => void }) {
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [filters, setFilters] = useState<FilterValues>({});
  const list = usePaginatedList<Classroom>((p) => fetchClassroomsList(year.id, niveau.id, p, filters), [year.id, niveau.id, bump, filters], { errorMessage: 'Impossible de charger les classes.' });
  // KPIs reflect the niveau's totals — independent of the list filters.
  const classes = useSub<Classroom>(() => fetchClassroomsByNiveau(year.id, niveau.id), bump);
  const [creating, setCreating] = useState(false);
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const ops = useRowOps<Classroom>(deleteClassroom, refresh);

  useEffect(() => { fetchTeacherOptions().then(setTeachers).catch(() => {}); }, []);
  useEffect(() => {
    fetchStudentsByYear(year.id).then((r) => {
      const m: Record<number, number> = {};
      r.results.forEach((s) => { if (s.current_classroom) m[s.current_classroom] = (m[s.current_classroom] || 0) + 1; });
      setCounts(m);
    }).catch(() => {});
  }, [year.id, bump]);

  const classRows = (withNiveauInfo: boolean): EntityRow[] => [
    ...(withNiveauInfo ? [{ kind: 'info', name: '_niveau', render: () => (
      <div className="flex items-center gap-2 rounded-xl border t-border px-3.5 py-2.5" style={{ background: 'var(--panel)' }}>
        <Layers size={15} className="t-text-3" />
        <span className="t-text-2 text-[12.5px]">Niveau : <span className="t-text font-medium">{niveau.name}</span></span>
      </div>
    ) } as EntityRow] : []),
    { kind: 'text', name: 'name', label: 'Nom *', placeholder: '6ème A', icon: GraduationCap },
    { kind: 'select', name: 'homeroom_teacher', label: 'Prof. principal', options: teachers, placeholder: 'Optionnel…', searchable: true },
    [{ kind: 'text', name: 'building', label: 'Bâtiment', placeholder: 'A', icon: Building2 }, { kind: 'number', name: 'capacity', label: 'Capacité', placeholder: '30', icon: Hash }],
    [{ kind: 'text', name: 'room_number', label: 'Salle', placeholder: 'A-12', icon: Hash }, { kind: 'select', name: 'is_active', label: 'État', options: ACTIVE_OPTS }],
  ];

  if (creating) {
    return (
      <FormShell title="Nouvelle classe" subtitle={`${niveau.name} · ${year.name}`} onBack={() => setCreating(false)}>
        <EntityForm
          rows={classRows(true)} initial={{ name: '', homeroom_teacher: '', building: '', capacity: '30', room_number: '', is_active: 'true' }}
          submitLabel="Créer la classe" successMessage="Classe créée."
          validate={(v) => (!v.name ? 'Le nom est requis.' : null)}
          onCancel={() => setCreating(false)} onSuccess={() => { setCreating(false); refresh(); }}
          onSubmit={async (v) => {
            await createClassroom({
              academic_year: year.id, name: String(v.name), grade_level: niveau.id,
              ...(v.homeroom_teacher ? { homeroom_teacher: Number(v.homeroom_teacher) } : {}),
              ...(v.building ? { building: String(v.building) } : {}),
              ...(v.room_number ? { room_number: String(v.room_number) } : {}),
              ...(v.capacity ? { capacity: Number(v.capacity) } : {}),
              is_active: v.is_active === 'true',
            });
          }}
        />
      </FormShell>
    );
  }
  if (ops.editRow) {
    const c = ops.editRow;
    return (
      <FormShell title="Modifier la classe" subtitle={`${niveau.name} · ${c.name}`} onBack={() => ops.setEditRow(null)}>
        <EntityForm
          rows={classRows(true)} initial={{ name: c.name, homeroom_teacher: c.homeroom_teacher ? String(c.homeroom_teacher) : '', building: c.building, capacity: String(c.capacity), room_number: c.room_number, is_active: String(c.is_active) }}
          submitLabel="Enregistrer" successMessage="Classe mise à jour."
          validate={(v) => (!v.name ? 'Le nom est requis.' : null)}
          onCancel={() => ops.setEditRow(null)} onSuccess={() => { ops.setEditRow(null); ops.setDetail(null); refresh(); }}
          onSubmit={async (v) => {
            await updateClassroom(c.id, {
              name: String(v.name),
              homeroom_teacher: v.homeroom_teacher ? Number(v.homeroom_teacher) : null,
              building: String(v.building || ''), room_number: String(v.room_number || ''),
              ...(v.capacity ? { capacity: Number(v.capacity) } : {}),
              is_active: v.is_active === 'true',
            });
          }}
        />
      </FormShell>
    );
  }
  if (ops.detail) {
    const c = ops.detail;
    const eff = counts[c.id] ?? 0;
    return (
      <>
        <DetailView
          title={c.name} subtitle={c.grade_level_name} onBack={() => ops.setDetail(null)}
          avatar={{ name: c.name }} badge={<><Pill tone="gold">{c.grade_level_name}</Pill><StatePill active={c.is_active} /></>}
          actions={<DetailActions onEdit={() => ops.setEditRow(c)} onDelete={() => ops.setConfirmRow(c)} />}
          sections={[{ fields: [
            { label: 'Prof. principal', value: c.homeroom_teacher_name || '—', icon: <User size={15} /> },
            { label: 'Salle', value: [c.building, c.room_number].filter(Boolean).join(' · ') || '—', icon: <Building2 size={15} /> },
            { label: 'Effectif', value: `${eff} / ${c.capacity}`, icon: <Users size={15} /> },
            { label: 'État', value: c.is_active ? 'Active' : 'Archivée', icon: <Tag size={15} /> },
          ] }]}
        />
        <DeleteDialog ops={ops} label="la classe" name={c.name} extra="Ses matières et affectations seront aussi supprimées." />
        <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
      </>
    );
  }

  const columns: Column<Classroom>[] = [
    { key: 'name', header: 'Classe', width: '1.3fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom, salle, enseignant…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'teacher', header: 'Prof. principal', width: '1.4fr', filter: { type: 'select', key: 'homeroom_teacher', options: teachers.map((t) => ({ value: String(t.value), label: t.label })), searchable: true }, render: (r) => <span className="t-text-2 truncate text-[12px]">{r.homeroom_teacher_name || '—'}</span> },
    { key: 'batiment', header: 'Bâtiment', width: '0.9fr', render: (r) => <span className="t-text-2 text-[12px]">{r.building || '—'}</span> },
    { key: 'room', header: 'Salle', width: '0.9fr', render: (r) => <span className="t-text-2 text-[12px]">{r.room_number || '—'}</span> },
    {
      key: 'effectif', header: 'Effectif', width: '1fr', sort: 'capacity', filter: { type: 'numberRange', keyMin: 'min_capacity', keyMax: 'max_capacity' },
      render: (r) => {
        const n = counts[r.id] ?? 0;
        const full = n >= r.capacity;
        return <span className="num text-[12px] font-medium" style={{ color: full ? 'var(--rose)' : 'var(--text-secondary)' }}>{n} / {r.capacity}</span>;
      },
    },
    { key: 'statut', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'is_active', options: ACTIVE_OPTS }, render: (r) => <StatePill active={r.is_active} /> },
    { key: 'actions', header: '', width: '120px', align: 'right', render: (r) => <RowActions onDetail={() => ops.setDetail(r)} onEdit={() => ops.setEditRow(r)} onDelete={() => ops.setConfirmRow(r)} /> },
  ];

  const effectif = classes.data.reduce((n, c) => n + (counts[c.id] ?? 0), 0);
  const capacite = classes.data.reduce((n, c) => n + c.capacity, 0);
  const taux = capacite > 0 ? Math.round((effectif / capacite) * 100) : 0;

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Années scolaires', onClick: onHome }, { label: year.name, onClick: onYear }, { label: term.name, onClick: onTerm }, { label: niveau.name }]} />
      <section className="flex flex-wrap items-center justify-between gap-3 pt-4 pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <BackBtn onClick={onTerm} />
          <h1 className="t-text text-[24px] font-semibold">{niveau.name}</h1>
          {niveau.code && <Pill tone="navy">{niveau.code}</Pill>}
          <Pill tone="slate">{term.name}</Pill>
        </div>
        <AddButton label="Nouvelle classe" onClick={() => setCreating(true)} />
      </section>

      <KpiGrid>
        <KpiCard label="Classes du niveau" value={classes.data.length} tone="navy" loading={classes.loading} />
        <KpiCard label="Élèves inscrits" value={effectif} tone="teal" loading={classes.loading} />
        <KpiCard label="Capacité totale" value={capacite} tone="gold" loading={classes.loading} />
        <KpiCard label="Taux de remplissage" value={taux} sub="%" tone={taux >= 90 ? 'rose' : 'role'} loading={classes.loading} />
      </KpiGrid>

      <SectionHead title="Classes" count={list.count} />
      <p className="t-text-3 -mt-1 mb-3 text-[11.5px]">Les classes appartiennent à l’année scolaire (communes à tous les semestres).</p>
      <GridTable loading={list.loading} data={list.data} rowKey={(r) => r.id} columns={columns} onRowClick={onOpenClass} filters={filters} onFiltersChange={setFilters} minWidth={980} emptyMessage={list.error ?? `Aucune classe pour le niveau ${niveau.name}. Ajoutez-en une.`} />
      <Pagination page={list.page} count={list.count} pageSize={ACADEMIC_PAGE_SIZE} onChange={list.setPage} />
      <DeleteDialog ops={ops} label="la classe" name={ops.confirmRow?.name ?? ''} extra="Ses matières et affectations seront aussi supprimées." />
      <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
    </div>
  );
}

/* ===================== 5 · Class detail: subjects + students ===================== */
function ClassDetailView({ year, term, niveau, klass, onHome, onYear, onTerm, onNiveau }: { year: AcademicYear; term: Term; niveau: GradeLevel; klass: Classroom; onHome: () => void; onYear: () => void; onTerm: () => void; onNiveau: () => void }) {
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const subjects = useSub<ClassroomSubject>(() => fetchClassroomSubjects(klass.id), bump);
  const students = useSub<StudentLite>(() => fetchStudentsByClass(klass.id), bump);
  const [creating, setCreating] = useState(false);
  const [creatingStudent, setCreatingStudent] = useState(false);
  const [subjectOpts, setSubjectOpts] = useState<Option[]>([]);
  const [teacherOpts, setTeacherOpts] = useState<Option[]>([]);
  const ops = useRowOps<ClassroomSubject>(deleteClassroomSubject, refresh);
  const studentOps = useRowOps<StudentLite>(deleteStudent, refresh);
  const [studentChoices, setStudentChoices] = useState<Option[]>([]);
  const [nextSeat, setNextSeat] = useState(1);
  const [studentFilters, setStudentFilters] = useState<FilterValues>({});
  const studentList = usePaginatedList<StudentLite>((p) => fetchStudentsList(klass.id, p, studentFilters), [klass.id, bump, studentFilters], { errorMessage: 'Impossible de charger les élèves.' });
  const [subjectFilters, setSubjectFilters] = useState<FilterValues>({});
  const subjectList = usePaginatedList<ClassroomSubject>((p) => fetchClassroomSubjectsList(klass.id, p, subjectFilters), [klass.id, bump, subjectFilters], { errorMessage: 'Impossible de charger les matières.' });

  useEffect(() => {
    fetchSubjectOptions().then(setSubjectOpts).catch(() => {});
    fetchTeacherOptions().then(setTeacherOpts).catch(() => {});
  }, []);
  useEffect(() => {
    fetchStudentOptions().then((opts) => {
      const inClass = new Set(students.data.map((s) => s.id));
      setStudentChoices(opts.filter((o) => !inClass.has(Number(o.value))));
    }).catch(() => {});
    fetchClassroomSeats(klass.id).then((r) => {
      setNextSeat(r.results.reduce((m, s) => Math.max(m, s.seat_number), 0) + 1);
    }).catch(() => {});
  }, [klass.id, bump, students.data.length]);

  const subjectRows = (): EntityRow[] => [
    { kind: 'select', name: 'subject', label: 'Matière *', options: subjectOpts, placeholder: subjectOpts.length ? 'Sélectionner…' : 'Aucune matière — créez-en une' },
    { kind: 'select', name: 'teacher', label: 'Enseignant', options: teacherOpts, placeholder: 'Optionnel…', searchable: true },
    [{ kind: 'number', name: 'coefficient', label: 'Coefficient', placeholder: '1', icon: Hash }, { kind: 'select', name: 'is_active', label: 'État', options: ACTIVE_OPTS }],
  ];

  const studentRows = (): EntityRow[] => [
    [{ kind: 'text', name: 'first_name', label: 'Prénom *', placeholder: 'Yassine', icon: User }, { kind: 'text', name: 'last_name', label: 'Nom *', placeholder: 'El Amrani', icon: User }],
    [{ kind: 'select', name: 'gender', label: 'Genre', options: GENDER_OPTS, placeholder: 'Optionnel…' }, { kind: 'date', name: 'date_of_birth', label: 'Date de naissance' }],
    { kind: 'text', name: 'admission_number', label: "Numéro d'inscription", placeholder: 'Optionnel', icon: Hash },
    [{ kind: 'select', name: 'transport_required', label: 'Transport scolaire', options: YESNO_OPTS }, { kind: 'select', name: 'canteen_required', label: 'Cantine', options: YESNO_OPTS }],
    { kind: 'textarea', name: 'special_notes', label: 'Notes', rows: 2 },
    { kind: 'select', name: 'is_active', label: 'État', options: ACTIVE_OPTS },
  ];
  const studentValidate = (v: Record<string, unknown>) => (!v.first_name ? 'Le prénom est requis.' : !v.last_name ? 'Le nom est requis.' : null);

  if (creating) {
    return (
      <FormShell title="Ajouter une matière" subtitle={klass.name} onBack={() => setCreating(false)}>
        <EntityForm
          rows={subjectRows()} initial={{ subject: '', teacher: '', coefficient: '1', is_active: 'true' }}
          submitLabel="Ajouter" successMessage="Matière ajoutée."
          validate={(v) => (!v.subject ? 'Sélectionnez une matière.' : null)}
          onCancel={() => setCreating(false)} onSuccess={() => { setCreating(false); refresh(); }}
          onSubmit={async (v) => { await createClassroomSubject({ classroom: klass.id, subject: Number(v.subject), ...(v.teacher ? { teacher: Number(v.teacher) } : {}), ...(v.coefficient ? { coefficient: String(v.coefficient) } : {}), is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.editRow) {
    const s = ops.editRow;
    return (
      <FormShell title="Modifier la matière" subtitle={`${klass.name} · ${s.subject_name}`} onBack={() => ops.setEditRow(null)}>
        <EntityForm
          rows={subjectRows()} initial={{ subject: String(s.subject), teacher: s.teacher ? String(s.teacher) : '', coefficient: s.coefficient, is_active: String(s.is_active) }}
          submitLabel="Enregistrer" successMessage="Matière mise à jour."
          validate={(v) => (!v.subject ? 'Sélectionnez une matière.' : null)}
          onCancel={() => ops.setEditRow(null)} onSuccess={() => { ops.setEditRow(null); ops.setDetail(null); refresh(); }}
          onSubmit={async (v) => { await updateClassroomSubject(s.id, { subject: Number(v.subject), teacher: v.teacher ? Number(v.teacher) : null, ...(v.coefficient ? { coefficient: String(v.coefficient) } : {}), is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (ops.detail) {
    const s = ops.detail;
    return (
      <>
        <DetailView
          title={s.subject_name} subtitle={klass.name} onBack={() => ops.setDetail(null)}
          avatar={{ name: s.subject_name }} badge={<StatePill active={s.is_active} />}
          actions={<DetailActions onEdit={() => ops.setEditRow(s)} onDelete={() => ops.setConfirmRow(s)} />}
          sections={[{ fields: [
            { label: 'Matière', value: s.subject_name, icon: <BookOpen size={15} /> },
            { label: 'Enseignant', value: s.teacher_name || '—', icon: <User size={15} /> },
            { label: 'Coefficient', value: s.coefficient, icon: <Calculator size={15} /> },
            { label: 'État', value: s.is_active ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
          ] }]}
        />
        <DeleteDialog ops={ops} label="la matière" name={s.subject_name} />
        <ToastSlot toast={ops.toast} onClose={() => ops.setToast(null)} />
      </>
    );
  }
  if (creatingStudent) {
    return (
      <FormShell title="Ajouter un élève à la classe" subtitle={`${klass.name} · ${niveau.name}`} onBack={() => setCreatingStudent(false)}>
        <EntityForm
          rows={[
            { kind: 'info', name: '_hint', render: () => (
              <p className="t-text-3 text-[12px]">Sélectionnez un élève existant. Il sera affecté à cette classe (place attribuée).</p>
            ) },
            { kind: 'select', name: 'student', label: 'Élève *', options: studentChoices, searchable: true, placeholder: studentChoices.length ? 'Rechercher un élève…' : 'Aucun élève disponible — créez-en un dans Utilisateurs' },
            { kind: 'number', name: 'seat_number', label: 'Numéro de place', placeholder: String(nextSeat), icon: Hash },
          ] as EntityRow[]}
          initial={{ student: '', seat_number: String(nextSeat) }}
          submitLabel="Ajouter à la classe" successMessage="Élève affecté à la classe."
          validate={(v) => (!v.student ? 'Sélectionnez un élève.' : null)}
          onCancel={() => setCreatingStudent(false)} onSuccess={() => { setCreatingStudent(false); refresh(); }}
          onSubmit={async (v) => { await createClassroomSeat({ classroom: klass.id, student: Number(v.student), seat_number: Number(v.seat_number || nextSeat) }); }}
        />
      </FormShell>
    );
  }
  if (studentOps.editRow) {
    const st = studentOps.editRow;
    return (
      <FormShell title="Modifier l'élève" subtitle={`${st.first_name} ${st.last_name}`} onBack={() => studentOps.setEditRow(null)}>
        <EntityForm
          rows={studentRows()} initial={{ first_name: st.first_name, last_name: st.last_name, gender: st.gender || '', date_of_birth: st.date_of_birth ?? '', admission_number: st.admission_number ?? '', transport_required: String(st.transport_required ?? false), canteen_required: String(st.canteen_required ?? false), special_notes: st.special_notes ?? '', is_active: String(st.is_active ?? true) }}
          submitLabel="Enregistrer" successMessage="Élève mis à jour." validate={studentValidate}
          onCancel={() => studentOps.setEditRow(null)} onSuccess={() => { studentOps.setEditRow(null); studentOps.setDetail(null); refresh(); }}
          onSubmit={async (v) => {
            await updateStudent(st.id, {
              first_name: String(v.first_name), last_name: String(v.last_name),
              gender: String(v.gender || ''), date_of_birth: v.date_of_birth ? String(v.date_of_birth) : null,
              admission_number: String(v.admission_number || ''),
              transport_required: v.transport_required === 'true',
              canteen_required: v.canteen_required === 'true',
              special_notes: String(v.special_notes || ''),
              is_active: v.is_active === 'true',
            });
          }}
        />
      </FormShell>
    );
  }
  if (studentOps.detail) {
    const st = studentOps.detail;
    return (
      <>
        <StudentDetailView student={st} klass={klass} onBack={() => studentOps.setDetail(null)} onEdit={() => studentOps.setEditRow(st)} onDelete={() => studentOps.setConfirmRow(st)} />
        <DeleteDialog ops={studentOps} label="l'élève" name={`${st.first_name} ${st.last_name}`} extra="Le profil élève sera définitivement supprimé." />
        <ToastSlot toast={studentOps.toast} onClose={() => studentOps.setToast(null)} />
      </>
    );
  }

  const subjectCols: Column<ClassroomSubject>[] = [
    { key: 'subject', header: 'Matière', width: '1.6fr', filter: { type: 'select', key: 'subject', options: subjectOpts.map((o) => ({ value: String(o.value), label: o.label })), searchable: true }, render: (r) => <span className="t-text text-[13px] font-medium">{r.subject_name}</span> },
    { key: 'teacher', header: 'Enseignant', width: '1.6fr', filter: { type: 'select', key: 'teacher', options: teacherOpts.map((o) => ({ value: String(o.value), label: o.label })), searchable: true }, render: (r) => <span className="t-text-2 truncate text-[12px]">{r.teacher_name || '—'}</span> },
    { key: 'coef', header: 'Coefficient', width: '0.8fr', sort: 'coefficient', filter: { type: 'numberRange', keyMin: 'min_coefficient', keyMax: 'max_coefficient' }, render: (r) => <span className="num t-text-2 text-[12px]">{r.coefficient}</span> },
    { key: 'statut', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'is_active', options: ACTIVE_OPTS }, render: (r) => <StatePill active={r.is_active} /> },
    { key: 'actions', header: '', width: '120px', align: 'right', render: (r) => <RowActions onDetail={() => ops.setDetail(r)} onEdit={() => ops.setEditRow(r)} onDelete={() => ops.setConfirmRow(r)} /> },
  ];
  const studentCols: Column<StudentLite>[] = [
    {
      key: 'name', header: 'Élève', width: '2fr', sort: 'last_name', filter: { type: 'search', key: 'search', placeholder: 'Nom, prénom, n° inscription…' },
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={`${r.first_name} ${r.last_name}`} size={28} />
          <span className="t-text truncate text-[13px] font-medium">{r.first_name} {r.last_name}</span>
        </div>
      ),
    },
    { key: 'gender', header: 'Genre', width: '0.9fr', filter: { type: 'select', key: 'gender', options: GENDER_OPTS }, render: (r) => <span className="t-text-2 text-[12px]">{GENDER(r.gender)}</span> },
    { key: 'dob', header: 'Né(e) le', width: '1fr', sort: 'date_of_birth', filter: { type: 'dateRange', keyFrom: 'date_of_birth_after', keyTo: 'date_of_birth_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.date_of_birth)}</span> },
    {
      key: 'points', header: 'Points', width: '0.9fr', filter: { type: 'numberRange', keyMin: 'min_points', keyMax: 'max_points' },
      render: (r) => (
        <span className="num inline-flex items-center gap-1.5 text-[12px] font-medium" style={{ color: (r.points ?? 0) < 0 ? 'var(--rose)' : 'var(--gold)' }}>
          <Star size={13} /> {r.points ?? 0}
        </span>
      ),
    },
    { key: 'statut', header: 'Statut', width: '0.9fr', filter: { type: 'select', key: 'is_active', options: ACTIVE_OPTS }, render: (r) => <StatePill active={r.is_active ?? true} /> },
    { key: 'actions', header: '', width: '120px', align: 'right', render: (r) => <RowActions onDetail={() => studentOps.setDetail(r)} onEdit={() => studentOps.setEditRow(r)} onDelete={() => studentOps.setConfirmRow(r)} /> },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Années scolaires', onClick: onHome }, { label: year.name, onClick: onYear }, { label: term.name, onClick: onTerm }, { label: niveau.name, onClick: onNiveau }, { label: klass.name }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-7">
        <BackBtn onClick={onNiveau} />
        <h1 className="t-text text-[24px] font-semibold">{klass.name}</h1>
        <Pill tone="gold">{klass.grade_level_name}</Pill>
        <span className="t-text-3 flex items-center gap-1.5 text-[12.5px]"><User size={13} /> {klass.homeroom_teacher_name || 'Sans prof. principal'}</span>
        <span className="t-text-3 flex items-center gap-1.5 text-[12.5px]"><Users size={13} /> {students.data.length} / {klass.capacity}</span>
        {[klass.building, klass.room_number].filter(Boolean).length > 0 && (
          <span className="t-text-3 flex items-center gap-1.5 text-[12.5px]"><Building2 size={13} /> {[klass.building, klass.room_number].filter(Boolean).join(' · ')}</span>
        )}
      </section>

      <KpiGrid>
        <KpiCard label="Matières" value={subjects.data.length} tone="navy" loading={subjects.loading} />
        <KpiCard label="Élèves" value={students.data.length} tone="teal" loading={students.loading} />
        <KpiCard label="Places restantes" value={Math.max(0, klass.capacity - students.data.length)} sub={`/ ${klass.capacity}`} tone="gold" loading={students.loading} />
        <KpiCard label="Total coefficients" value={subjects.data.reduce((n, s) => n + Number(s.coefficient || 0), 0)} tone="role" loading={subjects.loading} />
      </KpiGrid>

      <SectionHead title="Matières" count={subjectList.count} label="Ajouter une matière" onAdd={() => setCreating(true)} />
      <GridTable loading={subjectList.loading} data={subjectList.data} rowKey={(r) => r.id} columns={subjectCols} filters={subjectFilters} onFiltersChange={setSubjectFilters} minWidth={820} emptyMessage={subjectList.error ?? <span className="inline-flex items-center gap-2"><BookOpen size={15} /> Aucune matière dans cette classe.</span>} />
      <Pagination page={subjectList.page} count={subjectList.count} pageSize={ACADEMIC_PAGE_SIZE} onChange={subjectList.setPage} />

      <div className="mt-9">
        <SectionHead title="Élèves" count={studentList.count} label="Ajouter un élève" onAdd={() => setCreatingStudent(true)} />
        <GridTable loading={studentList.loading} data={studentList.data} rowKey={(r) => r.id} columns={studentCols} filters={studentFilters} onFiltersChange={setStudentFilters} minWidth={900} emptyMessage={studentList.error ?? 'Aucun élève dans cette classe.'} />
        <Pagination page={studentList.page} count={studentList.count} pageSize={ACADEMIC_PAGE_SIZE} onChange={studentList.setPage} />
      </div>

      <DeleteDialog ops={ops} label="la matière" name={ops.confirmRow?.subject_name ?? ''} />
      <DeleteDialog ops={studentOps} label="l'élève" name={studentOps.confirmRow ? `${studentOps.confirmRow.first_name} ${studentOps.confirmRow.last_name}` : ''} extra="Le profil élève sera définitivement supprimé." />
      <ToastSlot toast={ops.toast ?? studentOps.toast} onClose={() => { ops.setToast(null); studentOps.setToast(null); }} />
    </div>
  );
}

/* ===================== Rich student detail (profile + assiduité + réputation) ===================== */
const SEVERITY_LABEL: Record<string, string> = { LOW: 'Légère', MEDIUM: 'Moyenne', HIGH: 'Élevée', CRITICAL: 'Critique' };
const SEVERITY_RANK: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };

function StudentDetailView({ student, klass, onBack, onEdit, onDelete }: { student: StudentLite; klass: Classroom; onBack: () => void; onEdit: () => void; onDelete: () => void }) {
  const att = useSub(() => fetchStudentAttendance(student.id), student.id);
  const inc = useSub(() => fetchStudentIncidents(student.id), student.id);
  const gold = useSub(() => fetchStudentGoldenPoints(student.id), student.id);

  const count = (s: string) => att.data.filter((a) => a.status === s).length;
  const presences = count('PRESENT'), absences = count('ABSENT'), retards = count('LATE'), justifiees = count('EXCUSED');
  const totalSessions = att.data.length;
  const tauxPresence = totalSessions > 0 ? Math.round((presences / totalSessions) * 100) : null;

  const incidents = inc.data.length;
  const worst = inc.data.reduce<string | null>((w, i) => (!w || SEVERITY_RANK[i.severity] > SEVERITY_RANK[w] ? i.severity : w), null);
  const gained = gold.data.filter((g) => g.points > 0).reduce((n, g) => n + g.points, 0);
  const lost = gold.data.filter((g) => g.points < 0).reduce((n, g) => n + g.points, 0);
  const balance = student.points ?? 0;

  const full = `${student.first_name} ${student.last_name}`;
  const notes = student.special_notes?.trim();

  return (
    <DetailView
      title={full}
      subtitle={`${klass.grade_level_name} · ${klass.name}${student.preferred_name ? ` · « ${student.preferred_name} »` : ''}`}
      onBack={onBack}
      avatar={{ name: full }}
      badge={<>
        <Pill tone="gold">{klass.grade_level_name}</Pill>
        <StatePill active={student.is_active ?? true} />
        <Pill tone={balance < 0 ? 'rose' : 'teal'}>★ {balance} pts</Pill>
        {worst && <Pill tone={worst === 'CRITICAL' || worst === 'HIGH' ? 'rose' : 'slate'}>{incidents} incident{incidents > 1 ? 's' : ''}</Pill>}
      </>}
      actions={<DetailActions onEdit={onEdit} onDelete={onDelete} />}
      sections={[
        {
          title: 'Identité',
          fields: [
            { label: 'Genre', value: GENDER(student.gender), icon: <User size={15} /> },
            { label: 'Né(e) le', value: fmtDate(student.date_of_birth), icon: <CalendarDays size={15} /> },
            { label: 'Lieu de naissance', value: student.birth_place || '—', icon: <MapPin size={15} /> },
            { label: "N° d'inscription", value: student.admission_number || '—', icon: <Hash size={15} /> },
            { label: 'N° Massar', value: student.massar_student_id || '—', icon: <Hash size={15} /> },
            { label: 'État', value: (student.is_active ?? true) ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
          ],
        },
        {
          title: 'Scolarité & services',
          fields: [
            { label: 'Niveau', value: klass.grade_level_name, icon: <Layers size={15} /> },
            { label: 'Classe', value: klass.name, icon: <GraduationCap size={15} /> },
            { label: 'Transport scolaire', value: student.transport_required ? 'Oui' : 'Non', icon: <Bus size={15} /> },
            { label: 'Cantine', value: student.canteen_required ? 'Oui' : 'Non', icon: <UtensilsCrossed size={15} /> },
          ],
        },
        {
          title: 'Réputation & points',
          fields: [
            { label: 'Solde de points', value: balance, icon: <Star size={15} /> },
            { label: 'Rang', value: student.rank || '—', icon: <Award size={15} /> },
            { label: 'Points gagnés', value: gold.loading ? '…' : `+${gained}`, icon: <CheckCircle2 size={15} /> },
            { label: 'Points retirés', value: gold.loading ? '…' : String(lost), icon: <AlertTriangle size={15} /> },
            { label: 'Incidents', value: inc.loading ? '…' : incidents, icon: <AlertTriangle size={15} /> },
            { label: 'Gravité max', value: worst ? SEVERITY_LABEL[worst] : '—', icon: <AlertTriangle size={15} /> },
          ],
        },
        {
          title: 'Assiduité',
          fields: [
            { label: 'Présences', value: att.loading ? '…' : presences, icon: <CheckCircle2 size={15} /> },
            { label: 'Absences', value: att.loading ? '…' : absences, icon: <User size={15} /> },
            { label: 'Retards', value: att.loading ? '…' : retards, icon: <Clock size={15} /> },
            { label: 'Justifiées', value: att.loading ? '…' : justifiees, icon: <FileText size={15} /> },
            { label: 'Taux de présence', value: tauxPresence === null ? '—' : `${tauxPresence} %`, icon: <CheckCircle2 size={15} /> },
            { label: 'Séances suivies', value: att.loading ? '…' : totalSessions, icon: <BookOpen size={15} /> },
          ],
        },
        {
          title: 'Notes du directeur',
          fields: [
            { label: 'Notes', value: notes || 'Aucune note.', icon: <FileText size={15} /> },
          ],
        },
      ]}
    />
  );
}

/* ------------------------- shared delete confirm dialog ------------------------- */
function DeleteDialog<T extends { id: number }>({ ops, label, name, extra }: { ops: ReturnType<typeof useRowOps<T>>; label: string; name: string; extra?: string }) {
  return (
    <ConfirmDialog
      open={!!ops.confirmRow}
      title="Supprimer"
      tone="danger"
      confirmLabel="Supprimer"
      loading={ops.busy}
      onCancel={() => ops.setConfirmRow(null)}
      onConfirm={ops.doDelete}
      message={<>Supprimer {label} <span className="t-text font-semibold">{name}</span> ? Cette action est irréversible.{extra && <span className="t-text-3"> {extra}</span>}</>}
    />
  );
}
