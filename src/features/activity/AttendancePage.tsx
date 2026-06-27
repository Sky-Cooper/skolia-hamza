import { useEffect, useState } from 'react';
import {
  GridTable, Pill, KpiCard, KpiGrid, Pagination, AddButton, EntityForm, FormSelect, Toast,
  type Column, type FilterValues, type PillTone, type EntityRow, type ToastType,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { fetchCount } from '../../lib/api';
import { fmtDate, FormShell } from '../finance/shared';
import {
  fetchAttendance, createAttendance, fetchClassroomOptions, fetchStudentOptions, fetchSessionOptions,
  ATTENDANCE_STATUSES, type AttendanceRecord, type Option, type FilterParams,
} from './api';

type StudentOpt = Awaited<ReturnType<typeof fetchStudentOptions>>[number];
type SessionOpt = Awaited<ReturnType<typeof fetchSessionOptions>>[number];

const TONE: Record<string, PillTone> = { PRESENT: 'teal', ABSENT: 'rose', LATE: 'gold', EXCUSED: 'navy' };
const LABEL = Object.fromEntries(ATTENDANCE_STATUSES.map((s) => [s.value, s.label]));
const hhmm = (s: string | null) => (s ? s.slice(0, 5) : '');

export function AttendancePage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [classes, setClasses] = useState<Option[]>([]);
  const [kpis, setKpis] = useState({ present: 0, absent: 0, late: 0, rate: null as number | null });
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [sessions, setSessions] = useState<SessionOpt[]>([]);
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<AttendanceRecord>(
    (p) => fetchAttendance(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    fetchClassroomOptions().then(setClasses).catch(() => {});
    fetchStudentOptions().then(setStudents).catch(() => {});
    fetchSessionOptions().then(setSessions).catch(() => {});
  }, []);
  useEffect(() => {
    const p = '/attendance-records/';
    Promise.all([fetchCount(p, { status: 'PRESENT' }), fetchCount(p, { status: 'ABSENT' }), fetchCount(p, { status: 'LATE' }), fetchCount(p, {})])
      .then(([present, absent, late, total]) => setKpis({ present, absent, late, rate: total ? Math.round((present / total) * 100) : null })).catch(() => {});
  }, [bump]);

  if (mode === 'create') {
    const rows: EntityRow[] = [
      { kind: 'select', name: 'lesson_session', label: 'Séance (date · matière · classe)', options: sessions.map((s) => ({ value: String(s.value), label: s.label })), searchable: true, required: true },
      { kind: 'custom', name: 'student', render: ({ values, set }) => <SessionStudentField sessionId={String(values.lesson_session ?? '')} sessions={sessions} students={students} value={String(values.student ?? '')} onChange={(v) => set('student', v)} /> },
      { kind: 'select', name: 'status', label: 'Statut', options: ATTENDANCE_STATUSES, required: true },
      { kind: 'textarea', name: 'notes', label: 'Note', placeholder: 'Optionnel — justificatif, motif…', rows: 2 },
    ];
    return (
      <FormShell title="Ajouter un pointage" subtitle="Enregistrer la présence d’un élève pour une séance." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={{ status: 'PRESENT' }}
          submitLabel="Enregistrer" successMessage="Pointage enregistré."
          validate={(v) => { if (!v.lesson_session) return 'Choisissez la séance.'; if (!v.student) return "Choisissez l'élève."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => { await createAttendance({ lesson_session: Number(v.lesson_session), student: Number(v.student), status: String(v.status), notes: String(v.notes || '') }); }}
        />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </FormShell>
    );
  }

  const columns: Column<AttendanceRecord>[] = [
    { key: 'student', header: 'Élève', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Élève, matière…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'class', header: 'Classe', width: '1fr', filter: { type: 'select', key: 'classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (r) => <span className="t-text-2 text-[12px]">{r.classroom_name || '—'}</span> },
    { key: 'subject', header: 'Matière', width: '1.2fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.subject_name || '—'}</span> },
    { key: 'date', header: 'Date', width: '1fr', render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.session_date)}{r.start_time ? ` · ${hhmm(r.start_time)}` : ''}</span> },
    { key: 'status', header: 'Statut', width: '1fr', sort: 'status', filter: { type: 'select', key: 'status', options: ATTENDANCE_STATUSES }, render: (r) => <Pill tone={TONE[r.status] ?? 'slate'} dot>{LABEL[r.status] ?? r.status}</Pill> },
    { key: 'teacher', header: 'Enseignant', width: '1.2fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.teacher_name || '—'}</span> },
    { key: 'created', header: 'Saisi le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
  ];

  return (
    <div data-route="activite-presence" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Présence</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">L’assiduité des élèves (présences, absences, retards) saisie par les enseignants.</p>
        </div>
        <AddButton label="Ajouter un pointage" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Présences" value={kpis.present} tone="teal" />
        <KpiCard label="Absences" value={kpis.absent} tone={kpis.absent > 0 ? 'rose' : 'role'} />
        <KpiCard label="Retards" value={kpis.late} tone="gold" />
        <KpiCard label="Taux de présence" value={kpis.rate === null ? '—' : kpis.rate} sub={kpis.rate === null ? '' : '%'} tone="navy" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={1080} emptyMessage={error ?? 'Aucun pointage de présence.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

/** Élève select limited to the chosen séance's classroom (the backend requires the match). */
function SessionStudentField({ sessionId, sessions, students, value, onChange }: { sessionId: string; sessions: SessionOpt[]; students: StudentOpt[]; value: string; onChange: (v: string) => void }) {
  const classroom = sessions.find((s) => String(s.value) === sessionId)?.classroom ?? null;
  const opts = (classroom ? students.filter((s) => s.classroom === classroom) : students).map((s) => ({ value: String(s.value), label: s.label }));
  // Clear a stale élève when the séance (classroom) changes.
  useEffect(() => { if (value && !opts.some((o) => o.value === value)) onChange(''); /* eslint-disable-next-line */ }, [sessionId]);
  return <FormSelect label="Élève" required value={value} onChange={onChange} options={opts} searchable placeholder={!sessionId ? 'Choisissez d’abord la séance…' : opts.length ? 'Élève de la classe…' : 'Aucun élève dans cette classe'} />;
}
