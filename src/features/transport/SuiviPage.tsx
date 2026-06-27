import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Bus as BusIcon, Eye, ArrowDownToLine, ArrowUpFromLine, Clock, User, MapPin, CalendarDays } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, Pagination,
  type Column, type FilterValues, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { fetchCount } from '../../lib/api';
import { fmtDate } from '../finance/shared';
import {
  fetchExecutions, fetchBoardingLogs,
  EXEC_STATUSES, directionLabel, isDropoff, boardingLabel,
  type RouteExecution, type BoardingLog, type FilterParams,
} from './api';

const EXEC_TONE: Record<string, PillTone> = { SCHEDULED: 'gold', IN_PROGRESS: 'navy', COMPLETED: 'teal' };
const execLabel = (s: string) => EXEC_STATUSES.find((x) => x.value === s)?.label ?? s;
const hhmm = (s: string | null) => (s ? new Date(s).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—');

export function SuiviPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [kpis, setKpis] = useState({ today: 0, running: 0, done: 0, total: 0 });
  const [detail, setDetail] = useState<RouteExecution | null>(null);

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<RouteExecution>(
    (p) => fetchExecutions(p, params), [JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10), p = '/daily-route-executions/';
    Promise.all([
      fetchCount(p, { date_after: today, date_before: today }),
      fetchCount(p, { status: 'IN_PROGRESS' }),
      fetchCount(p, { status: 'COMPLETED', date_after: today, date_before: today }),
      fetchCount(p, {}),
    ]).then(([today_, running, done, total]) => setKpis({ today: today_, running, done, total })).catch(() => {});
  }, []);

  if (detail) return <ExecutionDetail exec={detail} onBack={() => setDetail(null)} />;

  const columns: Column<RouteExecution>[] = [
    { key: 'route', header: 'Trajet', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Trajet, chauffeur…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.route_name}</span> },
    { key: 'dir', header: 'Sens', width: '1.1fr', render: (r) => <Pill tone={r.route_direction === 'PICKUP' ? 'teal' : 'navy'}>{directionLabel(r.route_direction)}</Pill> },
    { key: 'bus', header: 'Bus', width: '1.2fr', render: (r) => <span className="flex min-w-0 items-center gap-2"><BusIcon size={14} className="t-text-3 shrink-0" /><span className="t-text-2 truncate text-[12px]">{r.bus_name || '—'}</span></span> },
    { key: 'date', header: 'Date', width: '1fr', sort: 'date', filter: { type: 'dateRange', keyFrom: 'date_after', keyTo: 'date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.date)}</span> },
    { key: 'driver', header: 'Chauffeur', width: '1.2fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.driver_name || '—'}</span> },
    { key: 'time', header: 'Horaires', width: '1.1fr', sort: 'started_at', render: (r) => <span className="num t-text-3 text-[12px]">{hhmm(r.started_at)} – {hhmm(r.completed_at)}</span> },
    { key: 'status', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'status', options: EXEC_STATUSES }, render: (r) => <Pill tone={EXEC_TONE[r.status] ?? 'slate'} dot>{execLabel(r.status)}</Pill> },
    { key: 'actions', header: '', width: '60px', align: 'right', render: (r) => <button type="button" title="Pointage" onClick={(e) => { e.stopPropagation(); setDetail(r); }} className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition"><Eye size={15} /></button> },
  ];

  return (
    <div data-route="transport-suivi" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text text-[24px] font-semibold">Suivi des trajets</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Les tournées du jour et le pointage des élèves (montée / dépose) à chaque arrêt.</p>
      </section>

      <KpiGrid>
        <KpiCard label="Tournées aujourd’hui" value={kpis.today} tone="navy" />
        <KpiCard label="En cours" value={kpis.running} tone={kpis.running > 0 ? 'gold' : 'role'} />
        <KpiCard label="Terminées (jour)" value={kpis.done} tone="teal" />
        <KpiCard label="Total tournées" value={kpis.total} tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1080} emptyMessage={error ?? 'Aucune tournée enregistrée.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />
    </div>
  );
}

function ExecutionDetail({ exec, onBack }: { exec: RouteExecution; onBack: () => void }) {
  const [logs, setLogs] = useState<BoardingLog[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { setLoading(true); fetchBoardingLogs(exec.id).then((r) => setLogs(r.results)).catch(() => setLogs([])).finally(() => setLoading(false)); }, [exec.id]);

  const boarded = logs.filter((l) => !isDropoff(l.action)).length;
  const dropped = logs.filter((l) => isDropoff(l.action)).length;
  const students = new Set(logs.map((l) => l.student)).size;

  const cols: Column<BoardingLog>[] = [
    { key: 'student', header: 'Élève', width: '1.8fr', render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_name}</span></span> },
    { key: 'stop', header: 'Arrêt', width: '1.5fr', render: (r) => <span className="flex min-w-0 items-center gap-2"><MapPin size={13} className="t-text-3 shrink-0" /><span className="t-text-2 truncate text-[12px]">{r.stop_name}</span></span> },
    { key: 'action', header: 'Événement', width: '1.1fr', render: (r) => <Pill tone={isDropoff(r.action) ? 'navy' : 'teal'}>{isDropoff(r.action) ? <ArrowDownToLine size={11} /> : <ArrowUpFromLine size={11} />} {boardingLabel(r.action)}</Pill> },
    { key: 'time', header: 'Heure', width: '1fr', render: (r) => <span className="num t-text-2 text-[12px]">{hhmm(r.logged_at)}</span> },
  ];

  return (
    <div data-route="transport-suivi" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <nav className="flex items-center gap-1.5 pt-6 text-[12px]"><button type="button" onClick={onBack} className="t-text-3 hover:t-text transition">Suivi des trajets</button><ChevronRight size={13} className="t-text-3" /><span className="t-text font-medium">{exec.route_name}</span></nav>
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <button type="button" onClick={onBack} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl border t-border transition"><ChevronLeft size={18} /></button>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{exec.route_name}</h1>
          <p className="t-text-3 flex flex-wrap items-center gap-x-3 text-[12.5px]">
            <span className="flex items-center gap-1"><BusIcon size={13} /> {exec.bus_name || '—'}{exec.bus_plate ? ` · ${exec.bus_plate}` : ''}</span>
            <span className="flex items-center gap-1"><User size={13} /> {exec.driver_name || '—'}</span>
            <span className="flex items-center gap-1"><CalendarDays size={13} /> {fmtDate(exec.date)}</span>
            <span className="flex items-center gap-1"><Clock size={13} /> {hhmm(exec.started_at)} – {hhmm(exec.completed_at)}</span>
          </p>
        </div>
        <Pill tone={exec.route_direction === 'PICKUP' ? 'teal' : 'navy'}>{directionLabel(exec.route_direction)}</Pill>
        <Pill tone={EXEC_TONE[exec.status] ?? 'slate'} dot>{execLabel(exec.status)}</Pill>
      </section>

      <KpiGrid>
        <KpiCard label="Élèves pointés" value={students} tone="navy" loading={loading} />
        <KpiCard label="Montées" value={boarded} tone="teal" loading={loading} />
        <KpiCard label="Déposes" value={dropped} tone="role" loading={loading} />
        <KpiCard label="Événements" value={logs.length} tone="gold" loading={loading} />
      </KpiGrid>

      <div className="mb-3 flex items-center gap-2"><MapPin size={16} className="t-text-3" /><h2 className="t-text text-[16px] font-semibold">Pointage <span className="t-text-3 ml-1 text-[13px] font-normal">{logs.length}</span></h2></div>
      <GridTable loading={loading} data={logs} rowKey={(r) => r.id} columns={cols} minWidth={760} emptyMessage="Aucun pointage pour cette tournée." />
    </div>
  );
}
