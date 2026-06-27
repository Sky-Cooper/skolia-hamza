import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronRight, ChevronLeft, BookOpen, Languages, School, Eye, Pencil, User, Users, Calculator, GraduationCap, Tag, Star, FileText, CheckCircle2, Bus, UtensilsCrossed, Trophy, IdCard, Building2, DoorOpen } from 'lucide-react';
import {
  GridTable, Pagination, Pill, KpiCard, KpiGrid, EntityForm, Panel, DetailView,
  type Column, type FilterValues, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList, type Page } from '../../lib/usePaginatedList';
import {
  fetchSubjects, countSubjects, fetchClassroomSubjectsBySubject, fetchClassroomSubjectsByTeacher,
  fetchAllClassroomSubjects, updateClassroomSubject, fetchTeacherOptions, fetchStudentsByClass,
  fetchStudentAttendance, fetchStudentIncidents, fetchStudentGoldenPoints,
  fetchStudentTransport, fetchStudentClubs, fetchStudentMeals,
  fetchAllClassrooms, fetchClassroomCounts,
  subjectLanguageLabel, SUBJECT_LANGUAGES, ACADEMIC_PAGE_SIZE,
  type Subject, type ClassroomSubject, type StudentLite, type Option, type Classroom,
} from './api';

const SEVERITY_LABEL: Record<string, string> = { LOW: 'Légère', MEDIUM: 'Moyenne', HIGH: 'Élevée', CRITICAL: 'Critique' };
const SEVERITY_RANK: Record<string, number> = { LOW: 1, MEDIUM: 2, HIGH: 3, CRITICAL: 4 };

const num = (v: string | number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(v) || 0);
const GENDER = (g: string) => (g === 'MALE' ? 'Garçon' : g === 'FEMALE' ? 'Fille' : '—');
const fmtDate = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');

function FormShell({ title, subtitle, onBack, children }: { title: string; subtitle?: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex items-center gap-3 pt-6 pb-6">
        <button type="button" onClick={onBack} aria-label="Retour" className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl transition"><ChevronLeft size={18} /></button>
        <div><h1 className="t-text text-[22px] font-semibold">{title}</h1>{subtitle && <p className="t-text-3 mt-0.5 text-[12.5px]">{subtitle}</p>}</div>
      </section>
      <div className="mx-auto max-w-2xl"><Panel>{children}</Panel></div>
    </div>
  );
}
function ActBtn({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" title={title} onClick={(e) => { e.stopPropagation(); onClick(); }} className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition">{children}</button>;
}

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
function BackBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Retour" title="Retour" className="t-text-3 t-hover ring-focus flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border t-border transition">
      <ChevronLeft size={18} />
    </button>
  );
}

type TeacherRef = { id: number; name: string };

/* ================================ Navigation ================================ */
export function MatieresAffectationPage() {
  const [subject, setSubject] = useState<Subject | null>(null);
  const [teacher, setTeacher] = useState<TeacherRef | null>(null);

  if (subject && teacher) return <TeacherView subject={subject} teacher={teacher} onHome={() => { setSubject(null); setTeacher(null); }} onSubject={() => setTeacher(null)} />;
  if (subject) return <AffectationsView subject={subject} onBack={() => setSubject(null)} onOpenTeacher={setTeacher} />;
  return <MatieresView onOpenSubject={setSubject} />;
}

/* ============================== 1 · Matières ================================ */
function MatieresView({ onOpenSubject }: { onOpenSubject: (s: Subject) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const { data, count, page, setPage, loading, error } = usePaginatedList<Subject>((p) => fetchSubjects(p, filters), [filters], { errorMessage: 'Impossible de charger les matières.' });
  // KPIs are unfiltered.
  const allCS = useSub<ClassroomSubject>(() => fetchAllClassroomSubjects(), 0);
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => { countSubjects().then(setTotal).catch(() => {}); }, []);

  const csOf = (subjectId: number) => allCS.data.filter((c) => c.subject === subjectId);
  const teachersOf = (subjectId: number) => new Set(csOf(subjectId).map((c) => c.teacher).filter(Boolean)).size;

  const taughtSubjects = new Set(allCS.data.map((c) => c.subject)).size;
  const totalTeachers = new Set(allCS.data.map((c) => c.teacher).filter(Boolean)).size;

  const columns: Column<Subject>[] = [
    { key: 'name', header: 'Matière', width: '1.6fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom ou code…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'code', header: 'Code', width: '0.9fr', render: (r) => (r.code ? <Pill tone="navy">{r.code}</Pill> : <span className="t-text-3 text-[12px]">—</span>) },
    { key: 'lang', header: 'Langue', width: '1fr', filter: { type: 'select', key: 'language', options: SUBJECT_LANGUAGES }, render: (r) => <span className="t-text-2 text-[12px]">{r.language ? subjectLanguageLabel(r.language) : '—'}</span> },
    { key: 'coef', header: 'Coef. défaut', width: '1fr', sort: 'default_coefficient', filter: { type: 'numberRange', keyMin: 'min_default_coefficient', keyMax: 'max_default_coefficient' }, render: (r) => <span className="num t-text-2 text-[12px]">{num(r.default_coefficient)}</span> },
    { key: 'type', header: 'Type', width: '1.1fr', filter: { type: 'select', key: 'is_core', options: [{ value: 'true', label: 'Fondamentale' }, { value: 'false', label: 'Optionnelle' }] }, render: (r) => <Pill tone={r.is_core ? 'gold' : 'slate'}>{r.is_core ? 'Fondamentale' : 'Optionnelle'}</Pill> },
    { key: 'classes', header: 'Classes', width: '0.9fr', sortClient: (a, b) => csOf(a.id).length - csOf(b.id).length, render: (r) => <span className="num t-text-2 text-[12px]">{csOf(r.id).length}</span> },
    { key: 'teachers', header: 'Enseignants', width: '1fr', sortClient: (a, b) => teachersOf(a.id) - teachersOf(b.id), render: (r) => <span className="num t-text-2 text-[12px]">{teachersOf(r.id)}</span> },
    { key: 'go', header: '', width: '36px', align: 'right', render: () => <ChevronRight size={15} className="t-text-3" /> },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text text-[24px] font-semibold">Matières & affectation</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Ouvrez une matière pour voir les classes qui l’enseignent, puis l’enseignant et sa charge.</p>
      </section>

      <KpiGrid>
        <KpiCard label="Total matières" value={total ?? '—'} tone="navy" loading={total === null} />
        <KpiCard label="Matières enseignées" value={taughtSubjects} tone="teal" loading={allCS.loading} />
        <KpiCard label="Affectations" value={allCS.data.length} tone="gold" loading={allCS.loading} />
        <KpiCard label="Enseignants impliqués" value={totalTeachers} tone="role" loading={allCS.loading} />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={onOpenSubject} filters={filters} onFiltersChange={setFilters} minWidth={900} emptyMessage={error ?? 'Aucune matière.'} />
      <Pagination page={page} count={count} pageSize={ACADEMIC_PAGE_SIZE} onChange={setPage} />
    </div>
  );
}

/* ===================== 2 · Affectations (classes) of a subject ===================== */
function AffectationsView({ subject, onBack, onOpenTeacher }: { subject: Subject; onBack: () => void; onOpenTeacher: (t: TeacherRef) => void }) {
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [filters, setFilters] = useState<FilterValues>({});
  const { data, count, page, setPage, loading, error } = usePaginatedList<ClassroomSubject>((p) => fetchClassroomSubjectsBySubject(subject.id, p, filters), [subject.id, bump, filters], { errorMessage: 'Impossible de charger les affectations.' });
  // KPIs from the full (unfiltered) set for this subject.
  const allCs = useSub<ClassroomSubject>(() => fetchAllClassroomSubjects(), bump);
  const all = { data: allCs.data.filter((c) => c.subject === subject.id), loading: allCs.loading };
  const [teachers, setTeachers] = useState<Option[]>([]);
  const [detail, setDetail] = useState<ClassroomSubject | null>(null);
  const [studentsOf, setStudentsOf] = useState<ClassroomSubject | null>(null);
  const [editRow, setEditRow] = useState<ClassroomSubject | null>(null);
  // Class metadata (building/room/prof principal) + effectif, merged into the grid by classroom id.
  const [classMap, setClassMap] = useState<Record<number, Classroom>>({});
  const [counts, setCounts] = useState<Record<number, number>>({});
  useEffect(() => { fetchTeacherOptions().then(setTeachers).catch(() => {}); }, []);
  useEffect(() => {
    fetchAllClassrooms().then((r) => setClassMap(Object.fromEntries(r.results.map((c) => [c.id, c])))).catch(() => {});
    fetchClassroomCounts().then(setCounts).catch(() => {});
  }, []);

  if (editRow) {
    const c = editRow;
    return (
      <FormShell title="Modifier l’affectation" subtitle={`${subject.name} · ${c.classroom_name}`} onBack={() => setEditRow(null)}>
        <EntityForm
          rows={[
            { kind: 'info', name: '_ctx', render: () => (
              <div className="flex items-center gap-2 rounded-xl border t-border px-3.5 py-2.5" style={{ background: 'var(--panel)' }}>
                <GraduationCap size={15} className="t-text-3" /><span className="t-text-2 text-[12.5px]">Classe : <span className="t-text font-medium">{c.classroom_name}</span> · Matière : <span className="t-text font-medium">{subject.name}</span></span>
              </div>
            ) },
            { kind: 'select', name: 'teacher', label: 'Enseignant', options: teachers, searchable: true, placeholder: 'Non affecté…' },
            [{ kind: 'number', name: 'coefficient', label: 'Coefficient', placeholder: '1', icon: Calculator }, { kind: 'select', name: 'is_active', label: 'Statut', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }],
          ] as EntityRow[]}
          initial={{ teacher: c.teacher ? String(c.teacher) : '', coefficient: c.coefficient, is_active: String(c.is_active) }}
          submitLabel="Enregistrer" successMessage="Affectation mise à jour."
          onCancel={() => setEditRow(null)} onSuccess={() => { setEditRow(null); setDetail(null); refresh(); }}
          onSubmit={async (v) => { await updateClassroomSubject(c.id, { teacher: v.teacher ? Number(v.teacher) : null, ...(v.coefficient ? { coefficient: String(v.coefficient) } : {}), is_active: v.is_active === 'true' }); }}
        />
      </FormShell>
    );
  }
  if (studentsOf) {
    return <ClassStudentsView cs={studentsOf} subject={subject} onBack={() => setStudentsOf(null)} onDetail={() => { const c = studentsOf; setStudentsOf(null); setDetail(c); }} />;
  }
  if (detail) {
    return <AffectationDetail cs={detail} subject={subject} klass={classMap[detail.classroom]} effectif={counts[detail.classroom]} onBack={() => setDetail(null)} onEdit={() => setEditRow(detail)} onViewStudents={() => { const c = detail; setDetail(null); setStudentsOf(c); }} onViewTeacher={() => detail.teacher && onOpenTeacher({ id: detail.teacher, name: detail.teacher_name ?? 'Enseignant' })} />;
  }

  const distinctTeachers = new Set(all.data.map((c) => c.teacher).filter(Boolean)).size;
  const unassigned = all.data.filter((c) => !c.teacher).length;
  const avgCoef = all.data.length ? all.data.reduce((n, c) => n + Number(c.coefficient || 0), 0) / all.data.length : 0;

  const columns: Column<ClassroomSubject>[] = [
    { key: 'classroom', header: 'Classe', width: '1.3fr', filter: { type: 'search', key: 'search', placeholder: 'Classe, enseignant…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.classroom_name}</span> },
    {
      key: 'principal', header: 'Prof. principal', width: '1.4fr',
      render: (r) => { const k = classMap[r.classroom]; return k?.homeroom_teacher_name
        ? <span className="t-text-2 truncate text-[12px]">{k.homeroom_teacher_name}</span>
        : <span className="t-text-3 text-[12px]">—</span>; },
    },
    {
      key: 'teacher', header: 'Enseignant', width: '1.5fr', filter: { type: 'select', key: 'teacher', options: teachers.map((t) => ({ value: String(t.value), label: t.label })), searchable: true },
      render: (r) => (r.teacher_name
        ? <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.teacher_name} size={24} /><span className="t-text-2 truncate text-[12px]">{r.teacher_name}</span></span>
        : <Pill tone="rose">Non affecté</Pill>),
    },
    { key: 'building', header: 'Bâtiment', width: '0.9fr', render: (r) => <span className="t-text-2 text-[12px]">{classMap[r.classroom]?.building || '—'}</span> },
    { key: 'room', header: 'Salle', width: '0.9fr', render: (r) => <span className="t-text-2 text-[12px]">{classMap[r.classroom]?.room_number || '—'}</span> },
    {
      key: 'eff', header: 'Effectif', width: '0.9fr',
      render: (r) => { const k = classMap[r.classroom]; const n = counts[r.classroom] ?? 0; const full = k ? n >= k.capacity : false;
        return <span className="num text-[12px] font-medium" style={{ color: full ? 'var(--rose)' : 'var(--text-secondary)' }}>{n}{k ? ` / ${k.capacity}` : ''}</span>; },
    },
    { key: 'coef', header: 'Coef.', width: '0.7fr', sort: 'coefficient', filter: { type: 'numberRange', keyMin: 'min_coefficient', keyMax: 'max_coefficient' }, render: (r) => <span className="num t-text-2 text-[12px]">{num(r.coefficient)}</span> },
    { key: 'state', header: 'Statut', width: '0.9fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (r) => <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'Actif' : 'Archivé'}</Pill> },
    {
      key: 'actions', header: '', width: '90px', align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <ActBtn title="Détail de l’affectation" onClick={() => setDetail(r)}><Eye size={15} /></ActBtn>
          <ActBtn title="Modifier" onClick={() => setEditRow(r)}><Pencil size={14} /></ActBtn>
        </div>
      ),
    },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Matières & affectation', onClick: onBack }, { label: subject.name }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-6">
        <BackBtn onClick={onBack} />
        <h1 className="t-text text-[24px] font-semibold">{subject.name}</h1>
        {subject.code && <Pill tone="navy">{subject.code}</Pill>}
        <Pill tone={subject.is_core ? 'gold' : 'slate'}>{subject.is_core ? 'Fondamentale' : 'Optionnelle'}</Pill>
        {subject.language && <span className="t-text-3 flex items-center gap-1.5 text-[12.5px]"><Languages size={13} /> {subjectLanguageLabel(subject.language)}</span>}
      </section>

      <KpiGrid>
        <KpiCard label="Classes" value={all.data.length} tone="navy" loading={all.loading} />
        <KpiCard label="Enseignants distincts" value={distinctTeachers} tone="teal" loading={all.loading} />
        <KpiCard label="Coef. moyen" value={num(avgCoef)} tone="gold" loading={all.loading} />
        <KpiCard label="Sans enseignant" value={unassigned} tone={unassigned > 0 ? 'rose' : 'role'} loading={all.loading} />
      </KpiGrid>

      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="t-text text-[16px] font-semibold">Classes enseignant cette matière <span className="t-text-3 ml-1 text-[13px] font-normal">{count}</span></h2>
      </div>
      <p className="t-text-3 -mt-1 mb-3 text-[11.5px]">Cliquez sur une classe pour voir ses élèves · l’icône œil ouvre le détail de l’affectation.</p>
      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setStudentsOf(r)} filters={filters} onFiltersChange={setFilters} minWidth={1080} emptyMessage={error ?? 'Aucune classe n’enseigne cette matière.'} />
      <Pagination page={page} count={count} pageSize={ACADEMIC_PAGE_SIZE} onChange={setPage} />
    </div>
  );
}

/* ----- Affectation detail (icon): only the class/affectation data, no roster ----- */
function AffectationDetail({ cs, subject, klass, effectif, onBack, onEdit, onViewStudents, onViewTeacher }: { cs: ClassroomSubject; subject: Subject; klass?: Classroom; effectif?: number; onBack: () => void; onEdit: () => void; onViewStudents: () => void; onViewTeacher: () => void }) {
  return (
    <DetailView
      title={cs.classroom_name}
      subtitle={subject.name}
      onBack={onBack}
      avatar={{ name: cs.classroom_name }}
      badge={<>
        <Pill tone="navy">{subject.name}</Pill>
        <Pill tone={cs.is_active ? 'teal' : 'slate'} dot>{cs.is_active ? 'Actif' : 'Archivé'}</Pill>
      </>}
      actions={<>
        <button type="button" onClick={onViewStudents} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--accent)' }}><Users size={13} /> Voir les élèves</button>
        {cs.teacher && <button type="button" onClick={onViewTeacher} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--teal)' }}><User size={13} /> Voir l’enseignant</button>}
        <button type="button" onClick={onEdit} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
      </>}
      sections={[
        {
          title: 'Affectation',
          fields: [
            { label: 'Matière', value: subject.name, icon: <BookOpen size={15} /> },
            { label: 'Enseignant', value: cs.teacher_name || 'Non affecté', icon: <User size={15} /> },
            { label: 'Coefficient', value: num(cs.coefficient), icon: <Calculator size={15} /> },
            { label: 'Statut', value: cs.is_active ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
          ],
        },
        {
          title: 'Classe',
          fields: [
            { label: 'Classe', value: cs.classroom_name, icon: <GraduationCap size={15} /> },
            { label: 'Prof. principal', value: klass?.homeroom_teacher_name || '—', icon: <User size={15} /> },
            { label: 'Bâtiment', value: klass?.building || '—', icon: <Building2 size={15} /> },
            { label: 'Salle', value: klass?.room_number || '—', icon: <DoorOpen size={15} /> },
            { label: 'Effectif', value: klass ? `${effectif ?? 0} / ${klass.capacity}` : (effectif ?? '—'), icon: <Users size={15} /> },
          ],
        },
      ]}
    />
  );
}

/* ----- Class students (row click): the élèves enrolled, with points & absences ----- */
function ClassStudentsView({ cs, subject, onBack, onDetail }: { cs: ClassroomSubject; subject: Subject; onBack: () => void; onDetail: () => void }) {
  const students = useSub<StudentLite>(() => fetchStudentsByClass(cs.classroom), cs.classroom);
  const [absences, setAbsences] = useState<Record<number, number>>({});
  const [studentDetail, setStudentDetail] = useState<StudentLite | null>(null);

  // Absences per student (one attendance call per student — class rosters are small).
  useEffect(() => {
    let active = true;
    if (!students.data.length) return;
    Promise.all(students.data.map((s) => fetchStudentAttendance(s.id).then((r) => [s.id, r.results.filter((a) => a.status === 'ABSENT').length] as const).catch(() => [s.id, 0] as const)))
      .then((pairs) => { if (active) setAbsences(Object.fromEntries(pairs)); });
    return () => { active = false; };
  }, [students.data]);

  if (studentDetail) return <StudentDetailView student={studentDetail} className={cs.classroom_name} onBack={() => setStudentDetail(null)} />;

  const boys = students.data.filter((s) => s.gender === 'MALE').length;
  const girls = students.data.filter((s) => s.gender === 'FEMALE').length;
  const studentCols: Column<StudentLite>[] = [
    {
      key: 'name', header: 'Élève', width: '1.9fr',
      render: (r) => <span className="flex min-w-0 items-center gap-3"><Avatar name={`${r.first_name} ${r.last_name}`} size={28} /><span className="t-text truncate text-[13px] font-medium">{r.first_name} {r.last_name}</span></span>,
    },
    { key: 'gender', header: 'Genre', width: '0.9fr', render: (r) => <span className="t-text-2 text-[12px]">{GENDER(r.gender)}</span> },
    { key: 'dob', header: 'Né(e) le', width: '1fr', render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.date_of_birth)}</span> },
    { key: 'points', header: 'Points', width: '0.9fr', render: (r) => <span className="num inline-flex items-center gap-1.5 text-[12px] font-medium" style={{ color: (r.points ?? 0) < 0 ? 'var(--rose)' : 'var(--gold)' }}><Star size={13} /> {r.points ?? 0}</span> },
    { key: 'absences', header: 'Absences', width: '0.9fr', render: (r) => <span className="num text-[12px] font-medium" style={{ color: (absences[r.id] ?? 0) > 0 ? 'var(--rose)' : 'var(--text-secondary)' }}>{absences[r.id] ?? '—'}</span> },
    { key: 'actions', header: '', width: '52px', align: 'right', render: (r) => <ActBtn title="Détail de l’élève" onClick={() => setStudentDetail(r)}><Eye size={15} /></ActBtn> },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Matières & affectation' }, { label: subject.name }, { label: cs.classroom_name }]} />
      <section className="flex flex-wrap items-center justify-between gap-3 pt-4 pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <BackBtn onClick={onBack} />
          <h1 className="t-text text-[24px] font-semibold">{cs.classroom_name}</h1>
          <Pill tone="navy">{subject.name}</Pill>
          {cs.teacher_name ? <span className="t-text-3 flex items-center gap-1.5 text-[12.5px]"><User size={13} /> {cs.teacher_name}</span> : <Pill tone="rose">Non affecté</Pill>}
        </div>
        <button type="button" onClick={onDetail} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Eye size={13} /> Détail de l’affectation</button>
      </section>

      <KpiGrid>
        <KpiCard label="Élèves" value={students.data.length} tone="navy" loading={students.loading} />
        <KpiCard label="Garçons" value={boys} tone="teal" loading={students.loading} />
        <KpiCard label="Filles" value={girls} tone="gold" loading={students.loading} />
        <KpiCard label="Coefficient" value={num(cs.coefficient)} tone="role" />
      </KpiGrid>

      <div className="mb-3 flex items-center gap-2">
        <Users size={16} className="t-text-3" />
        <h2 className="t-text text-[16px] font-semibold">Élèves affectés à la classe <span className="t-text-3 ml-1 text-[13px] font-normal">{students.data.length}</span></h2>
      </div>
      <GridTable loading={students.loading} data={students.data} rowKey={(r) => r.id} columns={studentCols} onRowClick={(r) => setStudentDetail(r)} minWidth={720} emptyMessage="Aucun élève dans cette classe." />
    </div>
  );
}

/* ----- Student detail: profile + réputation (points) + assiduité (absences) ----- */
export interface StudentDetailData {
  id: number; first_name: string; last_name: string; gender: string; date_of_birth: string | null;
  birth_place?: string; admission_number?: string; massar_student_id?: string | null;
  is_active?: boolean; special_notes?: string; points?: number; rank?: string; preferred_name?: string;
  transport_required?: boolean; canteen_required?: boolean;
}

const STATUS_TONE: Record<string, PillTone> = { ACTIVE: 'teal', CONFIRMED: 'teal', PENDING: 'gold', SUSPENDED: 'rose', CANCELLED: 'slate', COMPLETED: 'navy', WITHDRAWN: 'slate' };
const statusTone = (s: string): PillTone => STATUS_TONE[s] ?? 'slate';

/** Section card — a titled white panel (replaces the flat "dead form" look). */
function SectionCard({ title, icon, action, children }: { title: string; icon: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Panel className="mx-auto max-w-3xl">
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}>{icon}</span>
          <h2 className="t-text text-[14px] font-semibold">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </Panel>
  );
}
/** Soft key/value stat used inside the section cards. */
function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: string }) {
  const empty = value === null || value === undefined || value === '' || value === '—';
  return (
    <div className="min-w-0">
      <div className="t-text-3 text-[11px] font-medium">{label}</div>
      <div className={`mt-0.5 truncate text-[13.5px] font-medium ${empty ? 't-text-3' : 't-text'}`} style={!empty && tone ? { color: tone } : undefined}>{empty ? '—' : value}</div>
    </div>
  );
}

export function StudentDetailView({ student: st, className, onBack, actions }: { student: StudentDetailData; className?: string; onBack: () => void; actions?: ReactNode }) {
  const att = useSub(() => fetchStudentAttendance(st.id), st.id);
  const inc = useSub(() => fetchStudentIncidents(st.id), st.id);
  const gold = useSub(() => fetchStudentGoldenPoints(st.id), st.id);
  const transport = useSub(() => fetchStudentTransport(st.id), st.id);
  const clubs = useSub(() => fetchStudentClubs(st.id), st.id);
  const meals = useSub(() => fetchStudentMeals(st.id), st.id);

  const count = (s: string) => att.data.filter((a) => a.status === s).length;
  const presences = count('PRESENT'), abs = count('ABSENT'), retards = count('LATE'), justifiees = count('EXCUSED');
  const total = att.data.length;
  const taux = total > 0 ? Math.round((presences / total) * 100) : null;
  const incidents = inc.data.length;
  const worst = inc.data.reduce<string | null>((w, i) => (!w || SEVERITY_RANK[i.severity] > SEVERITY_RANK[w] ? i.severity : w), null);
  const gained = gold.data.filter((g) => g.points > 0).reduce((n, g) => n + g.points, 0);
  const lost = gold.data.filter((g) => g.points < 0).reduce((n, g) => n + g.points, 0);
  const balance = st.points ?? 0;
  const full = `${st.first_name} ${st.last_name}`;
  const trip = transport.data.find((t) => t.is_active) ?? transport.data[0];
  const activeClubs = clubs.data.filter((c) => c.status === 'ACTIVE' || c.status === 'CONFIRMED');

  return (
    <div data-route="student-detail" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex items-center gap-3 pt-6 pb-5">
        <button type="button" onClick={onBack} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 items-center gap-1.5 rounded-xl border t-border px-3 text-[13px] font-medium transition"><ChevronLeft size={17} /> Retour</button>
        <div className="flex-1" />
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </section>

      {/* Hero */}
      <Panel className="mx-auto max-w-3xl" padding="none">
        <div
          className="relative overflow-hidden px-6 pt-7 pb-6"
          style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--role) 12%, var(--surface)) 0%, var(--surface) 70%)' }}
        >
          <div className="pointer-events-none absolute -top-10 -right-8 h-32 w-32 rounded-full" style={{ background: 'color-mix(in srgb, var(--role) 16%, transparent)' }} />
          <div className="relative flex items-center gap-4">
            <div className="shrink-0 rounded-full ring-4" style={{ ['--tw-ring-color' as string]: 'var(--surface)', boxShadow: '0 8px 22px -10px rgba(0,0,0,0.3)' }}>
              <Avatar name={full} size={58} />
            </div>
            <div className="min-w-0">
              <div className="t-text truncate text-[19px] font-bold tracking-[-0.01em]">{full}</div>
              <div className="t-text-3 truncate text-[12.5px]">{className ?? 'Élève'}{st.preferred_name ? ` · « ${st.preferred_name} »` : ''}</div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Pill tone={(st.is_active ?? true) ? 'teal' : 'slate'} dot>{(st.is_active ?? true) ? 'Actif' : 'Archivé'}</Pill>
                <Pill tone={balance < 0 ? 'rose' : 'teal'}>★ {balance} pts</Pill>
                {st.rank && <Pill tone="gold"><Trophy size={11} /> {st.rank}</Pill>}
                {worst && <Pill tone={(worst === 'CRITICAL' || worst === 'HIGH') ? 'rose' : 'slate'}>{incidents} incident{incidents > 1 ? 's' : ''}</Pill>}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {/* KPI strip */}
      <div className="mx-auto mt-5 max-w-3xl">
        <KpiGrid>
          <KpiCard label="Solde points" value={balance} tone={balance < 0 ? 'rose' : 'gold'} loading={gold.loading} />
          <KpiCard label="Absences" value={abs} tone={abs > 0 ? 'rose' : 'teal'} loading={att.loading} />
          <KpiCard label="Taux présence" value={taux === null ? '—' : taux} sub={taux === null ? '' : '%'} tone={taux !== null && taux < 80 ? 'rose' : 'navy'} loading={att.loading} />
          <KpiCard label="Clubs actifs" value={activeClubs.length} tone="role" loading={clubs.loading} />
        </KpiGrid>
      </div>

      <div className="space-y-5">
        {/* Identité */}
        <SectionCard title="Identité" icon={<IdCard size={15} />}>
          <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
            <Stat label="Genre" value={GENDER(st.gender)} />
            <Stat label="Né(e) le" value={fmtDate(st.date_of_birth)} />
            <Stat label="Lieu de naissance" value={st.birth_place || '—'} />
            <Stat label="N° d'inscription" value={st.admission_number || '—'} />
            <Stat label="N° Massar" value={st.massar_student_id || '—'} />
            <Stat label="État" value={(st.is_active ?? true) ? 'Actif' : 'Archivé'} />
          </div>
        </SectionCard>

        {/* Transport */}
        <SectionCard title="Transport scolaire" icon={<Bus size={15} />} action={<Pill tone={st.transport_required ? 'teal' : 'slate'} dot>{st.transport_required ? 'Inscrit' : 'Non inscrit'}</Pill>}>
          {transport.loading ? <p className="t-text-3 text-[13px]">Chargement…</p> : trip ? (
            <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
              <Stat label="Bus" value={trip.bus_name || '—'} />
              <Stat label="Trajet aller" value={trip.pickup_route_name || '—'} />
              <Stat label="Trajet retour" value={trip.dropoff_route_name || '—'} />
              <Stat label="Arrêt (aller)" value={trip.pickup_stop_name || '—'} />
              <Stat label="Arrêt (retour)" value={trip.dropoff_stop_name || '—'} />
              <div className="min-w-0"><div className="t-text-3 text-[11px] font-medium">Statut</div><div className="mt-0.5"><Pill tone={statusTone(trip.status)}>{trip.status}</Pill></div></div>
            </div>
          ) : <p className="t-text-3 text-[13px]">{st.transport_required ? 'Inscrit au transport, mais aucune affectation de bus/trajet.' : 'Cet élève n’utilise pas le transport scolaire.'}</p>}
        </SectionCard>

        {/* Cantine */}
        <SectionCard title="Cantine" icon={<UtensilsCrossed size={15} />} action={<Pill tone={st.canteen_required ? 'teal' : 'slate'} dot>{st.canteen_required ? 'Inscrit' : 'Non inscrit'}</Pill>}>
          {meals.loading ? <p className="t-text-3 text-[13px]">Chargement…</p> : meals.data.length ? (
            <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
              <Stat label="Commandes" value={meals.data.length} />
              <Stat label="Repas servis" value={meals.data.filter((m) => m.status === 'SERVED' || m.status === 'COMPLETED').length} />
              <Stat label="Dernier repas" value={meals.data[0]?.meal_name || '—'} />
              <Stat label="Le" value={fmtDate(meals.data[0]?.meal_date ?? null)} />
            </div>
          ) : <p className="t-text-3 text-[13px]">{st.canteen_required ? 'Inscrit à la cantine, aucune commande enregistrée.' : 'Cet élève ne mange pas à la cantine.'}</p>}
        </SectionCard>

        {/* Clubs */}
        <SectionCard title="Clubs & activités" icon={<Trophy size={15} />} action={<span className="t-text-3 text-[12px]">{clubs.data.length} inscription{clubs.data.length > 1 ? 's' : ''}</span>}>
          {clubs.loading ? <p className="t-text-3 text-[13px]">Chargement…</p> : clubs.data.length ? (
            <div className="flex flex-wrap gap-2">
              {clubs.data.map((c) => (
                <span key={c.id} className="inline-flex items-center gap-2 rounded-xl border t-border px-3 py-2 text-[12.5px]" style={{ background: 'var(--panel)' }}>
                  <Trophy size={13} className="t-text-3" />
                  <span className="t-text font-medium">{c.club_name}</span>
                  <Pill tone={statusTone(c.status)}>{c.status}</Pill>
                </span>
              ))}
            </div>
          ) : <p className="t-text-3 text-[13px]">Cet élève n’est inscrit à aucun club.</p>}
        </SectionCard>

        {/* Assiduité */}
        <SectionCard title="Assiduité" icon={<CheckCircle2 size={15} />}>
          <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
            <Stat label="Présences" value={att.loading ? '…' : presences} tone="var(--teal)" />
            <Stat label="Absences" value={att.loading ? '…' : abs} tone={abs > 0 ? 'var(--rose)' : undefined} />
            <Stat label="Retards" value={att.loading ? '…' : retards} />
            <Stat label="Justifiées" value={att.loading ? '…' : justifiees} />
            <Stat label="Taux de présence" value={taux === null ? '—' : `${taux} %`} />
            <Stat label="Séances suivies" value={att.loading ? '…' : total} />
          </div>
        </SectionCard>

        {/* Réputation */}
        <SectionCard title="Réputation & points" icon={<Star size={15} />}>
          <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
            <Stat label="Solde de points" value={balance} tone="var(--gold)" />
            <Stat label="Rang" value={st.rank || '—'} />
            <Stat label="Points gagnés" value={gold.loading ? '…' : `+${gained}`} tone="var(--teal)" />
            <Stat label="Points retirés" value={gold.loading ? '…' : String(lost)} tone={lost < 0 ? 'var(--rose)' : undefined} />
            <Stat label="Incidents" value={inc.loading ? '…' : incidents} tone={incidents > 0 ? 'var(--rose)' : undefined} />
            <Stat label="Gravité max" value={worst ? SEVERITY_LABEL[worst] : '—'} />
          </div>
        </SectionCard>

        {/* Notes */}
        <SectionCard title="Notes du directeur" icon={<FileText size={15} />}>
          <p className={`text-[13.5px] ${st.special_notes?.trim() ? 't-text-2' : 't-text-3'}`}>{st.special_notes?.trim() || 'Aucune note.'}</p>
        </SectionCard>
      </div>
    </div>
  );
}

/* ===================== 3 · Enseignant: full teaching load ===================== */
function TeacherView({ subject, teacher, onHome, onSubject }: { subject: Subject; teacher: TeacherRef; onHome: () => void; onSubject: () => void }) {
  const load = useSub<ClassroomSubject>(() => fetchClassroomSubjectsByTeacher(teacher.id), teacher.id);

  const distinctSubjects = new Set(load.data.map((c) => c.subject)).size;
  const totalCoef = load.data.reduce((n, c) => n + Number(c.coefficient || 0), 0);

  const columns: Column<ClassroomSubject>[] = [
    { key: 'subject', header: 'Matière', width: '1.6fr', render: (r) => <span className="t-text text-[13px] font-medium">{r.subject_name}{r.subject === subject.id && <Pill tone="gold" className="ml-2">Actuelle</Pill>}</span> },
    { key: 'classroom', header: 'Classe', width: '1.4fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.classroom_name}</span> },
    { key: 'coef', header: 'Coefficient', width: '1fr', render: (r) => <span className="num t-text-2 text-[12px]">{num(r.coefficient)}</span> },
    { key: 'state', header: 'Statut', width: '1fr', render: (r) => <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'Actif' : 'Archivé'}</Pill> },
  ];

  return (
    <div className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Matières & affectation', onClick: onHome }, { label: subject.name, onClick: onSubject }, { label: teacher.name }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-6">
        <BackBtn onClick={onSubject} />
        <Avatar name={teacher.name} size={36} />
        <h1 className="t-text text-[24px] font-semibold">{teacher.name}</h1>
        <Pill tone="teal">Enseignant</Pill>
      </section>

      <KpiGrid>
        <KpiCard label="Matières enseignées" value={distinctSubjects} tone="navy" loading={load.loading} />
        <KpiCard label="Classes" value={load.data.length} tone="teal" loading={load.loading} />
        <KpiCard label="Coef. total" value={num(totalCoef)} tone="gold" loading={load.loading} />
        <KpiCard label="Affectations actives" value={load.data.filter((c) => c.is_active).length} tone="role" loading={load.loading} />
      </KpiGrid>

      <div className="mb-3 flex items-center gap-2">
        <School size={16} className="t-text-3" />
        <h2 className="t-text text-[16px] font-semibold">Charge d’enseignement <span className="t-text-3 ml-1 text-[13px] font-normal">{load.data.length}</span></h2>
      </div>
      <GridTable loading={load.loading} data={load.data} rowKey={(r) => r.id} columns={columns} minWidth={680} emptyMessage={<span className="inline-flex items-center gap-2"><BookOpen size={15} /> Aucune affectation pour cet enseignant.</span>} />
    </div>
  );
}
