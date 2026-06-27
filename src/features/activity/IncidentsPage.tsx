import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, AlertTriangle, FileText, User, GraduationCap, Star, CalendarDays, Tag, Maximize2 } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { FormShell, IconBtn } from '../finance/shared';
import { StudentDetailView } from '../academic/MatieresAffectationPage';
import { fetchStudentProfile, type StudentProfileFull } from '../users/api';
import {
  fetchIncidents, fetchAllIncidents, createIncident, updateIncident, deleteIncident, fetchStudentOptions,
  SEVERITIES, type Incident, type FilterParams,
} from './api';

const SEV_TONE: Record<string, PillTone> = { LOW: 'slate', MEDIUM: 'gold', HIGH: 'rose', CRITICAL: 'rose' };
const SEV_LABEL = Object.fromEntries(SEVERITIES.map((s) => [s.value, s.label]));
const dt = (s: string | null) => (s ? new Date(s).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
type StudentOpt = Awaited<ReturnType<typeof fetchStudentOptions>>[number];

export function IncidentsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [all, setAll] = useState<Incident[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: Incident }>('list');
  const [detail, setDetail] = useState<Incident | null>(null);
  const [confirm, setConfirm] = useState<Incident | null>(null);
  const [busy, setBusy] = useState(false);
  const [studentDetail, setStudentDetail] = useState<StudentProfileFull | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });
  const openStudentPage = (id: number) => { setDetailLoading(true); fetchStudentProfile(id).then(setStudentDetail).catch(() => {}).finally(() => setDetailLoading(false)); };

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Incident>(
    (p) => fetchIncidents(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);
  useEffect(() => { fetchAllIncidents().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    total: all.length,
    severe: all.filter((i) => i.severity === 'HIGH' || i.severity === 'CRITICAL').length,
    points: all.reduce((n, i) => n + (i.points_delta || 0), 0),
    studentsSet: new Set(all.map((i) => i.student)).size,
  }), [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteIncident(confirm.id); fire('success', 'Incident supprimé.'); setConfirm(null); setDetail(null); setStudentDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: students.map((o) => ({ value: String(o.value), label: o.label })), searchable: true, required: true, disabled: !!editing },
      { kind: 'text', name: 'title', label: 'Titre', placeholder: 'Bagarre dans la cour…', icon: AlertTriangle, required: true },
      [
        { kind: 'select', name: 'severity', label: 'Gravité', options: SEVERITIES, required: true },
        { kind: 'date', name: 'occurred_at', label: 'Date de l’incident', required: true },
      ],
      { kind: 'number', name: 'points_delta', label: 'Impact sur les points (ex. -5)', placeholder: '0', icon: Star },
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Détails de l’incident…', rows: 3 },
    ];
    return (
      <FormShell title={editing ? 'Modifier l’incident' : 'Signaler un incident'} subtitle="Consigner un incident de conduite pour un élève." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? { student: String(editing.student), title: editing.title, severity: editing.severity, occurred_at: (editing.occurred_at ?? '').slice(0, 10), points_delta: String(editing.points_delta ?? 0), description: editing.description } : { severity: 'MEDIUM', points_delta: '0', occurred_at: new Date().toISOString().slice(0, 10) }}
          submitLabel={editing ? 'Enregistrer' : 'Signaler'} successMessage={editing ? 'Incident mis à jour.' : 'Incident signalé.'}
          validate={(v) => { if (!v.student) return "Choisissez l'élève."; if (!v.title) return 'Saisissez un titre.'; if (!v.occurred_at) return 'Choisissez la date.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const st = students.find((s) => String(s.value) === String(v.student));
            const body = {
              title: String(v.title), description: String(v.description || ''), severity: String(v.severity),
              occurred_at: `${String(v.occurred_at)}T12:00:00`, points_delta: Number(v.points_delta || 0),
            };
            if (editing) await updateIncident(editing.id, body);
            else await createIncident({ student: Number(v.student), ...(st?.classroom ? { classroom: st.classroom } : {}), ...body });
          }}
        />
      </FormShell>
    );
  }

  // "Plus de détails" → the full student profile page.
  if (studentDetail) {
    return <StudentDetailView student={studentDetail} className={studentDetail.current_classroom_name ?? undefined} onBack={() => setStudentDetail(null)} />;
  }

  if (detail) {
    const i = detail;
    return (
      <>
        <DetailView
          title={i.title} subtitle={i.student_full_name} onBack={() => setDetail(null)} avatar={{ name: i.student_full_name }}
          badge={<>
            <Pill tone={SEV_TONE[i.severity] ?? 'slate'} dot>{SEV_LABEL[i.severity] ?? i.severity}</Pill>
            {i.points_delta !== 0 && <Pill tone={i.points_delta < 0 ? 'rose' : 'teal'}>★ {i.points_delta > 0 ? `+${i.points_delta}` : i.points_delta}</Pill>}
          </>}
          actions={<>
            <button type="button" onClick={() => openStudentPage(i.student)} disabled={detailLoading} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition disabled:opacity-60" style={{ color: 'var(--navy)' }}><Maximize2 size={13} /> {detailLoading ? 'Chargement…' : 'Plus de détails'}</button>
            <button type="button" onClick={() => setMode({ edit: i })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(i)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Incident', fields: [
            { label: 'Élève', value: i.student_full_name, icon: <User size={15} /> },
            { label: 'Classe', value: i.classroom_name || '—', icon: <GraduationCap size={15} /> },
            { label: 'Gravité', value: SEV_LABEL[i.severity] ?? i.severity, icon: <Tag size={15} /> },
            { label: 'Date', value: dt(i.occurred_at), icon: <CalendarDays size={15} /> },
            { label: 'Impact points', value: i.points_delta > 0 ? `+${i.points_delta}` : String(i.points_delta), icon: <Star size={15} /> },
            { label: 'Signalé par', value: i.reported_by_full_name || '—', icon: <User size={15} /> },
            { label: 'Description', value: i.description || '—', icon: <FileText size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer l’incident" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<Incident>[] = [
    { key: 'student', header: 'Élève', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Élève, titre…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'title', header: 'Incident', width: '1.8fr', render: (r) => <span className="t-text truncate text-[13px] font-medium">{r.title}</span> },
    { key: 'sev', header: 'Gravité', width: '1fr', sort: 'severity', filter: { type: 'select', key: 'severity', options: SEVERITIES }, render: (r) => <Pill tone={SEV_TONE[r.severity] ?? 'slate'} dot>{SEV_LABEL[r.severity] ?? r.severity}</Pill> },
    { key: 'points', header: 'Points', width: '0.8fr', filter: { type: 'numberRange', keyMin: 'min_points_delta', keyMax: 'max_points_delta' }, render: (r) => r.points_delta ? <span className="num text-[12px] font-medium" style={{ color: r.points_delta < 0 ? 'var(--rose)' : 'var(--teal)' }}>{r.points_delta > 0 ? `+${r.points_delta}` : r.points_delta}</span> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'date', header: 'Date', width: '1fr', sort: 'occurred_at', filter: { type: 'dateRange', keyFrom: 'occurred_at_after', keyTo: 'occurred_at_before', datetime: true }, render: (r) => <span className="num t-text-2 text-[12px]">{dt(r.occurred_at)}</span> },
    { key: 'by', header: 'Signalé par', width: '1.1fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.reported_by_full_name || '—'}</span> },
    {
      key: 'actions', header: '', width: '120px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail" onClick={() => setDetail(r)}><Eye size={15} /></IconBtn>
          <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn>
          <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <div data-route="activite-incidents" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Incidents</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les incidents de conduite signalés pour les élèves.</p>
        </div>
        <AddButton label="Signaler un incident" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Incidents" value={kpis.total} tone="navy" />
        <KpiCard label="Graves (élevé/critique)" value={kpis.severe} tone={kpis.severe > 0 ? 'rose' : 'role'} />
        <KpiCard label="Impact points cumulé" value={kpis.points} tone="gold" />
        <KpiCard label="Élèves concernés" value={kpis.studentsSet} tone="teal" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1110} emptyMessage={error ?? 'Aucun incident.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’incident" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
