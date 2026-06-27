import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, Bus as BusIcon, ArrowRight, ArrowLeft, MapPin, CalendarDays, Tag } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination,
  type Column, type FilterValues, type ToastType, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, IconBtn } from '../finance/shared';
import { AssignmentForm } from './AssignmentForm';
import {
  fetchAssignments, fetchAllAssignments, deleteAssignment, fetchBusOptions, ASSIGN_STATUSES,
  type TransportAssignment, type Option, type FilterParams,
} from './api';

const STATUS_TONE: Record<string, PillTone> = { ACTIVE: 'teal', PAUSED: 'gold', CANCELLED: 'slate' };
const STATUS_LABEL = Object.fromEntries(ASSIGN_STATUSES.map((s) => [s.value, s.label]));

export function AssignmentsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [buses, setBuses] = useState<Option[]>([]);
  const [all, setAll] = useState<TransportAssignment[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: TransportAssignment }>('list');
  const [detail, setDetail] = useState<TransportAssignment | null>(null);
  const [confirm, setConfirm] = useState<TransportAssignment | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<TransportAssignment>(
    (p) => fetchAssignments(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchBusOptions().then(setBuses).catch(() => {}); }, []);
  useEffect(() => { fetchAllAssignments().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    total: all.length, active: all.filter((a) => a.status === 'ACTIVE').length,
    paused: all.filter((a) => a.status === 'PAUSED').length,
    buses: new Set(all.map((a) => a.bus).filter(Boolean)).size,
  }), [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteAssignment(confirm.id); fire('success', 'Affectation supprimée.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    return <AssignmentForm editing={editing} onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }} />;
  }

  if (detail) {
    const a = detail;
    return (
      <>
        <DetailView
          title={a.student_full_name} subtitle={a.bus_name || 'Transport scolaire'} onBack={() => setDetail(null)} avatar={{ name: a.student_full_name }}
          badge={<>{a.bus_name && <Pill tone="navy">{a.bus_name}</Pill>}<Pill tone={STATUS_TONE[a.status] ?? 'slate'} dot>{STATUS_LABEL[a.status] ?? a.status}</Pill></>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: a })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(a)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[
            { title: 'Aller · ramassage', fields: [
              { label: 'Trajet', value: a.pickup_route_name || '—', icon: <ArrowRight size={15} /> },
              { label: 'Arrêt de montée', value: a.pickup_stop_name || '—', icon: <MapPin size={15} /> },
            ] },
            { title: 'Retour · dépose', fields: [
              { label: 'Trajet', value: a.dropoff_route_name || '—', icon: <ArrowLeft size={15} /> },
              { label: 'Arrêt de descente', value: a.dropoff_stop_name || '—', icon: <MapPin size={15} /> },
            ] },
            { title: 'Détails', fields: [
              { label: 'Bus', value: a.bus_name || '—', icon: <BusIcon size={15} /> },
              { label: 'Année scolaire', value: a.academic_year_name, icon: <CalendarDays size={15} /> },
              { label: 'Statut', value: STATUS_LABEL[a.status] ?? a.status, icon: <Tag size={15} /> },
              { label: 'Créée le', value: fmtDate(a.created_at), icon: <CalendarDays size={15} /> },
            ] },
          ]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer l’affectation" message={`Retirer ${confirm?.student_full_name} du transport ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<TransportAssignment>[] = [
    { key: 'student', header: 'Élève', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Élève, bus, trajet…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'bus', header: 'Bus', width: '1.2fr', filter: { type: 'select', key: 'bus', options: buses.map((b) => ({ value: String(b.value), label: b.label })), searchable: true }, render: (r) => r.bus_name ? <span className="t-text-2 truncate text-[12px]">{r.bus_name}</span> : <Pill tone="rose">Non affecté</Pill> },
    { key: 'pickup', header: 'Aller', width: '1.4fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.pickup_route_name || '—'}{r.pickup_stop_name ? ` · ${r.pickup_stop_name}` : ''}</span> },
    { key: 'dropoff', header: 'Retour', width: '1.4fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.dropoff_route_name || '—'}{r.dropoff_stop_name ? ` · ${r.dropoff_stop_name}` : ''}</span> },
    { key: 'status', header: 'Statut', width: '1fr', sort: 'status', filter: { type: 'select', key: 'status', options: ASSIGN_STATUSES }, render: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'slate'} dot>{STATUS_LABEL[r.status] ?? r.status}</Pill> },
    { key: 'created', header: 'Créée le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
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
    <div data-route="transport-affectations" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Affectations transport</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Quels élèves prennent quel bus, par quels trajets et arrêts.</p>
        </div>
        <AddButton label="Affecter un élève" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Affectations" value={kpis.total} tone="navy" />
        <KpiCard label="Actives" value={kpis.active} tone="teal" />
        <KpiCard label="En pause" value={kpis.paused} tone="gold" />
        <KpiCard label="Bus utilisés" value={kpis.buses} tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1200} emptyMessage={error ?? 'Aucune affectation.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’affectation" message={`Retirer ${confirm?.student_full_name} du transport ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
