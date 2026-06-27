import { useEffect, useState } from 'react';
import { Eye, Pencil } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, Pagination, EntityForm,
  type Column, type FilterValues, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { fetchCount } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import { StudentDetailView } from '../academic/MatieresAffectationPage';
import { fetchStudentProfile, type StudentProfileFull } from '../users/api';
import { useToast } from './shared';
import {
  fetchEnrollments, createEnrollment, updateEnrollment,
  fetchYearOptions, fetchClassroomOptions, fetchTuitionPlanOptions, fetchStudentOptions,
  ENROLLMENT_STATUS, type Enrollment, type Option, type FilterParams,
} from './api';

const SL = Object.fromEntries(ENROLLMENT_STATUS.map((s) => [s.value, s.label]));
const TONE: Record<string, PillTone> = { PENDING: 'gold', ACTIVE: 'teal', COMPLETED: 'navy', SUSPENDED: 'rose', WITHDRAWN: 'slate' };

export function InscriptionsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [plans, setPlans] = useState<Option[]>([]);
  const [students, setStudents] = useState<Option[]>([]);
  const [kpis, setKpis] = useState({ active: 0, pending: 0, withdrawn: 0, total: 0 });
  const [mode, setMode] = useState<'list' | 'create' | { edit: Enrollment }>('list');
  const [studentDetail, setStudentDetail] = useState<StudentProfileFull | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const { slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Enrollment>(
    (p) => fetchEnrollments(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    fetchYearOptions().then(setYears).catch(() => {});
    fetchClassroomOptions().then(setClasses).catch(() => {});
    fetchTuitionPlanOptions().then(setPlans).catch(() => {});
    fetchStudentOptions().then(setStudents).catch(() => {});
  }, []);
  useEffect(() => {
    const p = '/enrollments/';
    Promise.all([fetchCount(p, { status: 'ACTIVE' }), fetchCount(p, { status: 'PENDING' }), fetchCount(p, { status: 'WITHDRAWN' }), fetchCount(p, { status: 'SUSPENDED' }), fetchCount(p, {})])
      .then(([active, pending, withdrawn, suspended, total]) => setKpis({ active, pending, withdrawn: withdrawn + suspended, total })).catch(() => {});
  }, [bump]);

  const openStudent = (id: number) => { setDetailLoading(true); fetchStudentProfile(id).then(setStudentDetail).catch(() => {}).finally(() => setDetailLoading(false)); };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: students.map((s) => ({ value: String(s.value), label: s.label })), searchable: true, required: true, disabled: !!editing },
      [
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
        { kind: 'select', name: 'classroom', label: 'Classe', options: [{ value: '', label: '— Non affecté —' }, ...classes.map((c) => ({ value: String(c.value), label: c.label }))], searchable: true },
      ],
      [
        { kind: 'select', name: 'tuition_plan', label: 'Grille tarifaire', options: [{ value: '', label: '— Aucune —' }, ...plans.map((p) => ({ value: String(p.value), label: p.label }))], searchable: true },
        { kind: 'select', name: 'status', label: 'Statut', options: ENROLLMENT_STATUS },
      ],
      [
        { kind: 'date', name: 'start_date', label: 'Date de début' },
        { kind: 'date', name: 'end_date', label: 'Date de fin' },
      ],
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Informations complémentaires…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier l’inscription' : 'Nouvelle inscription'} subtitle={editing ? editing.student_full_name : 'Inscrire un élève pour une année scolaire.'} onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { student: String(editing.student), academic_year: String(editing.academic_year), classroom: editing.classroom ? String(editing.classroom) : '', tuition_plan: editing.tuition_plan ? String(editing.tuition_plan) : '', status: editing.status, start_date: editing.start_date ?? '', end_date: editing.end_date ?? '', notes: editing.notes }
            : { status: 'ACTIVE', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Inscrire'} successMessage={editing ? 'Inscription mise à jour.' : 'Élève inscrit.'}
          validate={(v) => { if (!v.student) return "Choisissez l'élève."; if (!v.academic_year) return "Choisissez l'année."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { academic_year: Number(v.academic_year), classroom: v.classroom ? Number(v.classroom) : null, tuition_plan: v.tuition_plan ? Number(v.tuition_plan) : null, status: String(v.status), start_date: v.start_date ? String(v.start_date) : null, end_date: v.end_date ? String(v.end_date) : null, notes: String(v.notes || '') };
            if (editing) await updateEnrollment(editing.id, body); else await createEnrollment({ student: Number(v.student), ...body });
          }}
        />
      </FormShell>
    );
  }

  if (studentDetail) return <StudentDetailView student={studentDetail} className={studentDetail.current_classroom_name ?? undefined} onBack={() => setStudentDetail(null)} />;

  const columns: Column<Enrollment>[] = [
    { key: 'student', header: 'Élève', width: '1.8fr', filter: { type: 'search', key: 'search', placeholder: 'Élève…' }, render: (e) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={e.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{e.student_full_name}</span></span> },
    { key: 'class', header: 'Classe', width: '1.1fr', filter: { type: 'select', key: 'classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (e) => <span className="t-text-2 text-[12px]">{e.classroom_name || '—'}</span> },
    { key: 'year', header: 'Année', width: '1fr', filter: { type: 'select', key: 'academic_year', options: years.map((y) => ({ value: String(y.value), label: y.label })) }, render: (e) => <span className="t-text-2 text-[12px]">{e.academic_year_name}</span> },
    { key: 'plan', header: 'Grille tarifaire', width: '1.3fr', render: (e) => <span className="t-text-3 truncate text-[12px]">{e.tuition_plan_name || '—'}</span> },
    { key: 'status', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'status', options: ENROLLMENT_STATUS }, render: (e) => <Pill tone={TONE[e.status] ?? 'slate'} dot>{SL[e.status] ?? e.status}</Pill> },
    { key: 'start', header: 'Début', width: '0.9fr', sort: 'start_date', render: (e) => <span className="num t-text-3 text-[12px]">{e.start_date ? fmtDate(e.start_date) : '—'}</span> },
    { key: 'created', header: 'Inscrit le', width: '1fr', sort: 'created_at', render: (e) => <span className="num t-text-3 text-[12px]">{fmtDate(e.created_at)}</span> },
    { key: 'actions', header: '', width: '92px', align: 'right', render: (e) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Détail de l’élève" onClick={() => openStudent(e.student)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: e })}><Pencil size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="ped-enrollments" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Inscriptions</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les inscriptions des élèves par année scolaire.</p>
        </div>
        <AddButton label="Nouvelle inscription" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Inscriptions actives" value={kpis.active} tone="teal" />
        <KpiCard label="En attente" value={kpis.pending} tone="gold" />
        <KpiCard label="Suspendues / retirées" value={kpis.withdrawn} tone={kpis.withdrawn > 0 ? 'rose' : 'role'} />
        <KpiCard label="Total" value={kpis.total} tone="navy" />
      </KpiGrid>

      <GridTable loading={loading || detailLoading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(e) => openStudent(e.student)} filters={filters} onFiltersChange={setFilters} minWidth={1140} emptyMessage={error ?? 'Aucune inscription.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />
      {slot}
    </div>
  );
}
