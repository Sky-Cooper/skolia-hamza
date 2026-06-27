import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError, fetchCount } from '../../lib/api';
import { fmtDate, IconBtn, FormShell } from '../finance/shared';
import {
  fetchAttendance, createAttendance, updateAttendance, deleteAttendance, fetchStaffOptions,
  ATTENDANCE_STATUS, ROLE_LABEL, type StaffAttendance, type Option, type FilterParams,
} from './api';

const SL = Object.fromEntries(ATTENDANCE_STATUS.map((s) => [s.value, s.label]));
const TONE: Record<string, PillTone> = { PRESENT: 'teal', ABSENT: 'rose', LATE: 'gold', HALF_DAY: 'navy', EXCUSED: 'slate' };
const hm = (s: string | null) => (s ? s.slice(0, 5) : '');

export function PointagePage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [staff, setStaff] = useState<(Option & { role: string })[]>([]);
  const [kpis, setKpis] = useState({ present: 0, absent: 0, late: 0, today: 0 });
  const [mode, setMode] = useState<'list' | 'create' | { edit: StaffAttendance }>('list');
  const [confirm, setConfirm] = useState<StaffAttendance | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<StaffAttendance>(
    (p) => fetchAttendance(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchStaffOptions().then(setStaff).catch(() => {}); }, []);
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10), p = '/staff-attendance-records/', d = { date_after: today, date_before: today };
    Promise.all([fetchCount(p, { ...d, status: 'PRESENT' }), fetchCount(p, { ...d, status: 'ABSENT' }), fetchCount(p, { ...d, status: 'LATE' }), fetchCount(p, d)])
      .then(([present, absent, late, today_]) => setKpis({ present, absent, late, today: today_ })).catch(() => {});
  }, [bump]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteAttendance(confirm.id); fire('success', 'Pointage supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      [
        { kind: 'select', name: 'staff_user', label: 'Membre du personnel', options: staff.map((s) => ({ value: String(s.value), label: `${s.label} · ${ROLE_LABEL[s.role] ?? s.role}` })), searchable: true, required: true, disabled: !!editing },
        { kind: 'date', name: 'date', label: 'Date', required: true },
      ],
      { kind: 'select', name: 'status', label: 'Statut', options: ATTENDANCE_STATUS, required: true },
      [
        { kind: 'time', name: 'check_in_time', label: 'Arrivée', placeholder: '08:00' },
        { kind: 'time', name: 'check_out_time', label: 'Départ', placeholder: '17:00' },
      ],
      { kind: 'textarea', name: 'notes', label: 'Note', placeholder: 'Optionnel…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le pointage' : 'Nouveau pointage'} subtitle="Présence d’un membre du personnel." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing
            ? { staff_user: String(editing.staff_user), date: editing.date ?? '', status: editing.status, check_in_time: hm(editing.check_in_time), check_out_time: hm(editing.check_out_time), notes: editing.notes }
            : { date: new Date().toISOString().slice(0, 10), status: 'PRESENT' }}
          submitLabel={editing ? 'Enregistrer' : 'Enregistrer'} successMessage="Pointage enregistré."
          validate={(v) => { if (!v.staff_user) return 'Choisissez le membre.'; if (!v.date) return 'Choisissez la date.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { date: String(v.date), status: String(v.status), check_in_time: v.check_in_time ? String(v.check_in_time) : null, check_out_time: v.check_out_time ? String(v.check_out_time) : null, notes: String(v.notes || '') };
            if (editing) await updateAttendance(editing.id, body); else await createAttendance({ staff_user: Number(v.staff_user), ...body });
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<StaffAttendance>[] = [
    { key: 'staff', header: 'Membre', width: '1.8fr', filter: { type: 'search', key: 'search', placeholder: 'Membre…' }, render: (a) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={a.staff_user_full_name || '—'} size={26} /><span className="t-text truncate text-[13px] font-medium">{a.staff_user_full_name || '—'}</span></span> },
    { key: 'date', header: 'Date', width: '1.1fr', sort: 'date', filter: { type: 'dateRange', keyFrom: 'date_after', keyTo: 'date_before' }, render: (a) => <span className="num t-text-2 text-[12px]">{a.date ? fmtDate(a.date) : '—'}</span> },
    { key: 'status', header: 'Statut', width: '1fr', sort: 'status', filter: { type: 'select', key: 'status', options: ATTENDANCE_STATUS }, render: (a) => <Pill tone={TONE[a.status] ?? 'slate'} dot>{SL[a.status] ?? a.status}</Pill> },
    { key: 'in', header: 'Arrivée', width: '0.8fr', render: (a) => <span className="num t-text-2 text-[12px]">{hm(a.check_in_time) || '—'}</span> },
    { key: 'out', header: 'Départ', width: '0.8fr', render: (a) => <span className="num t-text-2 text-[12px]">{hm(a.check_out_time) || '—'}</span> },
    { key: 'by', header: 'Pointé par', width: '1.2fr', render: (a) => <span className="t-text-3 truncate text-[12px]">{a.marked_by_full_name || '—'}</span> },
    { key: 'actions', header: '', width: '92px', align: 'right', render: (a) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Modifier" onClick={() => setMode({ edit: a })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(a)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="staff-pointage" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Pointage du personnel</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">La présence quotidienne des enseignants et du personnel.</p>
        </div>
        <AddButton label="Nouveau pointage" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Présents (aujourd’hui)" value={kpis.present} tone="teal" />
        <KpiCard label="Absents (aujourd’hui)" value={kpis.absent} tone={kpis.absent > 0 ? 'rose' : 'role'} />
        <KpiCard label="Retards (aujourd’hui)" value={kpis.late} tone="gold" />
        <KpiCard label="Pointages du jour" value={kpis.today} tone="navy" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={1100} emptyMessage={error ?? 'Aucun pointage.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le pointage" message={`Supprimer le pointage de ${confirm?.staff_user_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
