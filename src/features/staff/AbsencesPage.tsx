import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, CalendarOff, User, Tag, CalendarDays, Repeat, Check, X, GraduationCap, FileText } from 'lucide-react';
import {
  GridTable, Pill, DetailView, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import {
  fetchAbsences, fetchAllAbsences, createAbsence, updateAbsence, deleteAbsence, fetchStaffOptions,
  ABSENCE_REASONS, ABSENCE_STATUS, ROLE_LABEL, type StaffAbsence, type Option, type FilterParams,
} from './api';

const RL = Object.fromEntries(ABSENCE_REASONS.map((r) => [r.value, r.label]));
const SL = Object.fromEntries(ABSENCE_STATUS.map((s) => [s.value, s.label]));
const STATUS_TONE: Record<string, PillTone> = { PENDING: 'gold', APPROVED: 'teal', REJECTED: 'rose', CANCELLED: 'slate' };

export function AbsencesPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [staff, setStaff] = useState<(Option & { role: string })[]>([]);
  const [all, setAll] = useState<StaffAbsence[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: StaffAbsence }>('list');
  const [detail, setDetail] = useState<StaffAbsence | null>(null);
  const [confirm, setConfirm] = useState<StaffAbsence | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<StaffAbsence>(
    (p) => fetchAbsences(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchStaffOptions().then(setStaff).catch(() => {}); }, []);
  useEffect(() => { fetchAllAbsences().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const teachers = useMemo(() => staff.filter((s) => s.role === 'TEACHER'), [staff]);
  const kpis = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      pending: all.filter((a) => a.status === 'PENDING').length,
      approved: all.filter((a) => a.status === 'APPROVED').length,
      ongoing: all.filter((a) => a.status === 'APPROVED' && a.start_date && a.end_date && a.start_date <= today && a.end_date >= today).length,
      total: all.length,
    };
  }, [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteAbsence(confirm.id); fire('success', 'Absence supprimée.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };
  const setStatus = async (a: StaffAbsence, status: string) => {
    try { const u = await updateAbsence(a.id, { status }); setDetail(u); fire('success', 'Statut mis à jour.'); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Mise à jour impossible.'); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      [
        { kind: 'select', name: 'staff_user', label: 'Membre du personnel', options: staff.map((s) => ({ value: String(s.value), label: `${s.label} · ${ROLE_LABEL[s.role] ?? s.role}` })), searchable: true, required: true, disabled: !!editing },
        { kind: 'select', name: 'reason_type', label: 'Motif', options: ABSENCE_REASONS, required: true },
      ],
      { kind: 'text', name: 'title', label: 'Intitulé', placeholder: 'Absence — formation…', icon: CalendarOff, required: true },
      [
        { kind: 'date', name: 'start_date', label: 'Du', required: true },
        { kind: 'date', name: 'end_date', label: 'Au', required: true },
      ],
      [
        { kind: 'select', name: 'replacement_user', label: 'Remplaçant (enseignant)', options: [{ value: '', label: '— Aucun —' }, ...teachers.map((t) => ({ value: String(t.value), label: t.label }))], searchable: true },
        { kind: 'select', name: 'status', label: 'Statut', options: ABSENCE_STATUS },
      ],
      [
        { kind: 'select', name: 'affects_timetable', label: 'Impacte l’emploi du temps', options: [{ value: 'false', label: 'Non' }, { value: 'true', label: 'Oui' }] },
        { kind: 'select', name: 'notify_related_users', label: 'Notifier les concernés', options: [{ value: 'false', label: 'Non' }, { value: 'true', label: 'Oui' }] },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Détails…', rows: 3 },
    ];
    return (
      <FormShell title={editing ? 'Modifier l’absence' : 'Nouvelle absence'} subtitle="Absence d’un membre du personnel." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { staff_user: String(editing.staff_user), reason_type: editing.reason_type, title: editing.title, start_date: editing.start_date ?? '', end_date: editing.end_date ?? '', replacement_user: editing.replacement_user ? String(editing.replacement_user) : '', status: editing.status, affects_timetable: String(editing.affects_timetable), notify_related_users: String(editing.notify_related_users), description: editing.description }
            : { reason_type: 'SICK_LEAVE', status: 'PENDING', affects_timetable: 'false', notify_related_users: 'false' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer'} successMessage={editing ? 'Absence mise à jour.' : 'Absence créée.'}
          validate={(v) => { if (!v.staff_user) return 'Choisissez le membre.'; if (!v.title) return 'Saisissez un intitulé.'; if (!v.start_date || !v.end_date) return 'Renseignez les dates.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { reason_type: String(v.reason_type), title: String(v.title), start_date: String(v.start_date), end_date: String(v.end_date), replacement_user: v.replacement_user ? Number(v.replacement_user) : null, status: String(v.status), affects_timetable: v.affects_timetable === 'true', notify_related_users: v.notify_related_users === 'true', description: String(v.description || '') };
            if (editing) await updateAbsence(editing.id, body); else await createAbsence({ staff_user: Number(v.staff_user), ...body });
          }}
        />
      </FormShell>
    );
  }

  if (detail) {
    const a = detail;
    return (
      <>
        <DetailView
          title={a.title} subtitle={a.staff_user_full_name || '—'} onBack={() => setDetail(null)} avatar={{ name: a.staff_user_full_name || '—' }}
          badge={<>
            <Pill tone={STATUS_TONE[a.status] ?? 'slate'} dot>{SL[a.status] ?? a.status}</Pill>
            <Pill tone="slate">{RL[a.reason_type] ?? a.reason_type}</Pill>
            {a.affects_timetable && <Pill tone="gold">Impacte l’EDT</Pill>}
          </>}
          actions={<>
            {a.status !== 'APPROVED' && <button type="button" onClick={() => setStatus(a, 'APPROVED')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--teal)' }}><Check size={13} /> Approuver</button>}
            {a.status !== 'REJECTED' && <button type="button" onClick={() => setStatus(a, 'REJECTED')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><X size={13} /> Rejeter</button>}
            <button type="button" onClick={() => setMode({ edit: a })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(a)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Absence', fields: [
            { label: 'Membre', value: a.staff_user_full_name || '—', icon: <User size={15} /> },
            { label: 'Motif', value: RL[a.reason_type] ?? a.reason_type, icon: <Tag size={15} /> },
            { label: 'Période', value: `${a.start_date ? fmtDate(a.start_date) : '—'} → ${a.end_date ? fmtDate(a.end_date) : '—'}`, icon: <CalendarDays size={15} /> },
            { label: 'Remplaçant', value: a.replacement_user_full_name || '—', icon: <Repeat size={15} /> },
            { label: 'Demandé par', value: a.created_by_full_name || '—', icon: <User size={15} /> },
            { label: 'Approuvé par', value: a.approved_by_full_name || '—', icon: <Check size={15} /> },
            { label: 'Classes impactées', value: a.affected_classrooms?.length ? a.affected_classrooms.map((c) => c.classroom_name).join(', ') : '—', icon: <GraduationCap size={15} /> },
            { label: 'Description', value: a.description || '—', icon: <FileText size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer l’absence" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<StaffAbsence>[] = [
    { key: 'staff', header: 'Membre', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Membre, intitulé…' }, render: (a) => <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{a.staff_user_full_name || '—'}</span><span className="t-text-3 block truncate text-[11px]">{a.title}</span></span> },
    { key: 'reason', header: 'Motif', width: '1.2fr', filter: { type: 'select', key: 'reason_type', options: ABSENCE_REASONS }, render: (a) => <span className="t-text-2 text-[12px]">{RL[a.reason_type] ?? a.reason_type}</span> },
    { key: 'period', header: 'Période', width: '1.5fr', sort: 'start_date', filter: { type: 'dateRange', keyFrom: 'start_date_after', keyTo: 'start_date_before' }, render: (a) => <span className="num t-text-2 text-[12px]">{a.start_date ? fmtDate(a.start_date) : '—'} → {a.end_date ? fmtDate(a.end_date) : '—'}</span> },
    { key: 'repl', header: 'Remplaçant', width: '1.2fr', render: (a) => <span className="t-text-3 truncate text-[12px]">{a.replacement_user_full_name || '—'}</span> },
    { key: 'status', header: 'Statut', width: '1fr', sort: 'status', filter: { type: 'select', key: 'status', options: ABSENCE_STATUS }, render: (a) => <Pill tone={STATUS_TONE[a.status] ?? 'slate'} dot>{SL[a.status] ?? a.status}</Pill> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (a) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Détail" onClick={() => setDetail(a)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: a })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(a)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="staff-absences" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Absences du personnel</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les congés et absences des enseignants et du personnel.</p>
        </div>
        <AddButton label="Nouvelle absence" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="En attente" value={kpis.pending} tone="gold" />
        <KpiCard label="Approuvées" value={kpis.approved} tone="teal" />
        <KpiCard label="En cours" value={kpis.ongoing} tone={kpis.ongoing > 0 ? 'rose' : 'role'} />
        <KpiCard label="Total" value={kpis.total} tone="navy" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(a) => setDetail(a)} filters={filters} onFiltersChange={setFilters} minWidth={1140} emptyMessage={error ?? 'Aucune absence.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’absence" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
