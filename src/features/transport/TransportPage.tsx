import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Bus as BusIcon, Pencil, Eye, Trash2, Plus, Hash, Users, User, Phone,
  Route as RouteIcon, Clock, ArrowRight, ArrowLeft, GraduationCap, MapPin, CalendarDays, Tag,
} from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, DetailView,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import { AssignmentForm } from './AssignmentForm';
import { StudentDetailView } from '../academic/MatieresAffectationPage';
import { fetchStudentProfile, type StudentProfileFull } from '../users/api';
import {
  fetchBuses, fetchAllBuses, createBus, updateBus, deleteBus,
  fetchRoutesByBus, fetchAllRoutes, createRoute, updateRoute, deleteRoute,
  fetchRouteStops, createRouteStop, fetchStopOptions,
  fetchAllAssignments, deleteAssignment, fetchDriverOptions, fetchYearOptions,
  DIRECTIONS, directionLabel,
  type Bus, type BusRoute, type TransportAssignment, type Option, type FilterParams,
} from './api';

const DIR_TONE: Record<string, PillTone> = { PICKUP: 'teal', DROPOFF: 'navy' };
function useToast() {
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });
  const slot = toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>;
  return { fire, slot };
}
function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-1.5 text-[12px]">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={13} className="t-text-3" />}
          {it.onClick ? <button type="button" onClick={it.onClick} className="t-text-3 hover:t-text transition">{it.label}</button> : <span className="t-text font-medium">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}
const BackBtn = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl border t-border transition"><ChevronLeft size={18} /></button>
);

export function TransportPage() {
  const [bus, setBus] = useState<Bus | null>(null);
  const [route, setRoute] = useState<BusRoute | null>(null);
  if (route && bus) return <RouteDetailView bus={bus} route={route} onBack={() => setRoute(null)} />;
  if (bus) return <BusDetailView bus={bus} onBack={() => { setBus(null); }} onOpenRoute={setRoute} onBusChange={setBus} />;
  return <FleetView onOpenBus={setBus} />;
}

/* ============================ 1 · Fleet (buses) ============================ */
function FleetView({ onOpenBus }: { onOpenBus: (b: Bus) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [drivers, setDrivers] = useState<Option[]>([]);
  const [allBuses, setAllBuses] = useState<Bus[]>([]);
  const [routeCount, setRouteCount] = useState<Record<number, number>>({});
  const [riderCount, setRiderCount] = useState<Record<number, number>>({});
  const [mode, setMode] = useState<'list' | 'create' | { edit: Bus }>('list');
  const [detailBus, setDetailBus] = useState<Bus | null>(null);
  const [confirm, setConfirm] = useState<Bus | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Bus>(
    (p) => fetchBuses(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchDriverOptions().then(setDrivers).catch(() => {}); }, []);
  useEffect(() => {
    fetchAllBuses().then((r) => setAllBuses(r.results)).catch(() => {});
    fetchAllRoutes().then((r) => { const m: Record<number, number> = {}; r.results.forEach((rt) => { if (rt.bus) m[rt.bus] = (m[rt.bus] || 0) + 1; }); setRouteCount(m); }).catch(() => {});
    fetchAllAssignments().then((r) => { const m: Record<number, number> = {}; r.results.forEach((a) => { if (a.bus) m[a.bus] = (m[a.bus] || 0) + 1; }); setRiderCount(m); }).catch(() => {});
  }, [bump]);

  const kpis = useMemo(() => {
    const seats = allBuses.reduce((n, b) => n + (b.capacity || 0), 0);
    const riders = Object.values(riderCount).reduce((n, v) => n + v, 0);
    const noDriver = allBuses.filter((b) => !b.driver).length;
    return { buses: allBuses.length, seats, riders, noDriver };
  }, [allBuses, riderCount]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteBus(confirm.id); fire('success', 'Bus supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (detailBus) {
    const b = detailBus;
    const trajets = routeCount[b.id] ?? 0;
    const riders = riderCount[b.id] ?? 0;
    return (
      <DetailView
        title={b.name}
        subtitle={b.plate_number}
        onBack={() => setDetailBus(null)}
        avatar={{ name: b.name }}
        badge={<>
          <Pill tone={b.is_active ? 'teal' : 'slate'} dot>{b.is_active ? 'En service' : 'Hors service'}</Pill>
          {!b.driver && <Pill tone="rose">Sans chauffeur</Pill>}
        </>}
        actions={<>
          <button type="button" onClick={() => { setDetailBus(null); onOpenBus(b); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--accent)' }}><RouteIcon size={13} /> Trajets & élèves</button>
          <button type="button" onClick={() => { setDetailBus(null); setMode({ edit: b }); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
          <button type="button" onClick={() => { setConfirm(b); setDetailBus(null); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
        </>}
        sections={[
          {
            title: 'Véhicule', fields: [
              { label: 'Plaque d’immatriculation', value: b.plate_number, icon: <Hash size={15} /> },
              { label: 'Capacité', value: `${b.capacity} places`, icon: <Users size={15} /> },
              { label: 'État', value: b.is_active ? 'En service' : 'Hors service', icon: <Tag size={15} /> },
            ],
          },
          {
            title: 'Chauffeur & accompagnateur', fields: [
              { label: 'Chauffeur', value: b.driver_name || '—', icon: <User size={15} /> },
              { label: 'Téléphone chauffeur', value: b.driver_phone || '—', icon: <Phone size={15} /> },
              { label: 'Accompagnateur', value: b.monitor_name || '—', icon: <User size={15} /> },
              { label: 'Téléphone accompagnateur', value: b.monitor_phone || '—', icon: <Phone size={15} /> },
            ],
          },
          {
            title: 'Exploitation', fields: [
              { label: 'Trajets', value: String(trajets), icon: <RouteIcon size={15} /> },
              { label: 'Élèves transportés', value: `${riders} / ${b.capacity}`, icon: <GraduationCap size={15} /> },
              { label: 'Places libres', value: String(b.capacity - riders), icon: <Users size={15} /> },
              { label: 'Créé le', value: fmtDate(b.created_at), icon: <CalendarDays size={15} /> },
            ],
          },
        ]}
      />
    );
  }

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      [
        { kind: 'text', name: 'name', label: 'Nom du bus', placeholder: 'Bus A', icon: BusIcon, required: true },
        { kind: 'text', name: 'plate_number', label: "Plaque d'immatriculation", placeholder: '12345-A-6', icon: Hash, required: true },
      ],
      [
        { kind: 'number', name: 'capacity', label: 'Capacité (places)', placeholder: '30', icon: Users, required: true },
        { kind: 'select', name: 'driver', label: 'Chauffeur', options: drivers, searchable: true, placeholder: 'Optionnel…' },
      ],
      [
        { kind: 'text', name: 'monitor_name', label: 'Accompagnateur (nom)', placeholder: 'Optionnel', icon: User },
        { kind: 'tel', name: 'monitor_phone', label: 'Accompagnateur (tél.)', placeholder: 'Optionnel', icon: Phone },
      ],
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'En service' }, { value: 'false', label: 'Hors service' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier le bus' : 'Nouveau bus'} subtitle="Un véhicule du parc de transport scolaire." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? { name: editing.name, plate_number: editing.plate_number, capacity: String(editing.capacity), driver: editing.driver ? String(editing.driver) : '', monitor_name: editing.monitor_name, monitor_phone: editing.monitor_phone, is_active: String(editing.is_active) } : { is_active: 'true' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le bus'} successMessage={editing ? 'Bus mis à jour.' : 'Bus créé.'}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { name: String(v.name), plate_number: String(v.plate_number), capacity: Number(v.capacity || 0), driver: v.driver ? Number(v.driver) : null, monitor_name: String(v.monitor_name || ''), monitor_phone: String(v.monitor_phone || ''), is_active: v.is_active === 'true' };
            if (editing) await updateBus(editing.id, body); else await createBus(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<Bus>[] = [
    { key: 'name', header: 'Bus', width: '1.4fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom, plaque…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><BusIcon size={15} /></span><span className="t-text truncate text-[13px] font-medium">{r.name}</span></span> },
    { key: 'plate', header: 'Plaque', width: '1fr', render: (r) => <span className="num t-text-2 text-[12px]">{r.plate_number}</span> },
    { key: 'capacity', header: 'Capacité', width: '0.9fr', sort: 'capacity', filter: { type: 'numberRange', keyMin: 'capacity_min', keyMax: 'capacity_max' }, render: (r) => <span className="num t-text-2 text-[12px]">{r.capacity}</span> },
    { key: 'driver', header: 'Chauffeur', width: '1.3fr', filter: { type: 'select', key: 'driver', options: drivers.map((d) => ({ value: String(d.value), label: d.label })), searchable: true }, render: (r) => r.driver_name ? <span className="t-text-2 truncate text-[12px]">{r.driver_name}</span> : <Pill tone="rose">Sans chauffeur</Pill> },
    { key: 'routes', header: 'Trajets', width: '0.8fr', sortClient: (a, b) => (routeCount[a.id] ?? 0) - (routeCount[b.id] ?? 0), render: (r) => <span className="num t-text-2 text-[12px]">{routeCount[r.id] ?? 0}</span> },
    { key: 'riders', header: 'Élèves', width: '0.9fr', sortClient: (a, b) => (riderCount[a.id] ?? 0) - (riderCount[b.id] ?? 0), render: (r) => { const n = riderCount[r.id] ?? 0; const full = n >= r.capacity; return <span className="num text-[12px] font-medium" style={{ color: full ? 'var(--rose)' : 'var(--text-secondary)' }}>{n} / {r.capacity}</span>; } },
    { key: 'state', header: 'État', width: '1fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'En service' }, { value: 'false', label: 'Hors service' }] }, render: (r) => <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'En service' : 'Hors service'}</Pill> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
    {
      key: 'actions', header: '', width: '120px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail du bus" onClick={() => setDetailBus(r)}><Eye size={15} /></IconBtn>
          <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn>
          <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <div data-route="transport-bus" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Parc de bus</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Vos véhicules. Ouvrez un bus pour gérer ses trajets et ses élèves.</p>
        </div>
        <AddButton label="Nouveau bus" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Bus" value={kpis.buses} tone="navy" />
        <KpiCard label="Places totales" value={kpis.seats} tone="role" />
        <KpiCard label="Élèves transportés" value={kpis.riders} tone="teal" />
        <KpiCard label="Sans chauffeur" value={kpis.noDriver} tone={kpis.noDriver > 0 ? 'rose' : 'teal'} />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => onOpenBus(r)} filters={filters} onFiltersChange={setFilters} minWidth={1160} emptyMessage={error ?? 'Aucun bus.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le bus" message={`Supprimer « ${confirm?.name} » ? Ses trajets et affectations seront impactés.`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

/* ===================== 2 · Bus detail (routes of the bus) ===================== */
function BusDetailView({ bus, onBack, onOpenRoute, onBusChange }: { bus: Bus; onBack: () => void; onOpenRoute: (r: BusRoute) => void; onBusChange: (b: Bus) => void }) {
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [riders, setRiders] = useState<TransportAssignment[]>([]);
  const [years, setYears] = useState<Option[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: BusRoute }>('list');
  const [confirm, setConfirm] = useState<BusRoute | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();
  const [addingStop, setAddingStop] = useState(false);
  const [detailRoute, setDetailRoute] = useState<BusRoute | null>(null);
  const [routeFilters, setRouteFilters] = useState<FilterValues>({});

  useEffect(() => { fetchYearOptions().then(setYears).catch(() => {}); }, []);
  useEffect(() => {
    setLoading(true);
    fetchRoutesByBus(bus.id).then((r) => setRoutes(r.results)).catch(() => setRoutes([])).finally(() => setLoading(false));
    fetchAllAssignments().then((r) => setRiders(r.results.filter((a) => a.bus === bus.id))).catch(() => {});
  }, [bus.id, bump]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteRoute(confirm.id); fire('success', 'Trajet supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  const filteredRoutes = useMemo(() => {
    const f = routeFilters;
    return routes.filter((x) =>
      (!f.search || x.name.toLowerCase().includes(String(f.search).toLowerCase())) &&
      (!f.direction || x.direction === f.direction) &&
      (!f.is_active || String(x.is_active) === f.is_active));
  }, [routes, routeFilters]);

  if (addingStop) {
    return <RouteStopForm routes={routes} onCancel={() => setAddingStop(false)} onSuccess={() => setAddingStop(false)} />;
  }

  if (detailRoute) {
    const r = detailRoute;
    return (
      <DetailView
        title={r.name}
        subtitle={`${bus.name} · ${bus.plate_number}`}
        onBack={() => setDetailRoute(null)}
        avatar={{ name: r.name }}
        badge={<>
          <Pill tone={DIR_TONE[r.direction] ?? 'slate'}>{r.direction === 'PICKUP' ? <ArrowRight size={11} /> : <ArrowLeft size={11} />} {directionLabel(r.direction)}</Pill>
          <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'Actif' : 'Archivé'}</Pill>
        </>}
        actions={<>
          <button type="button" onClick={() => { setDetailRoute(null); onOpenRoute(r); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--accent)' }}><GraduationCap size={13} /> Voir les élèves</button>
          <button type="button" onClick={() => { setDetailRoute(null); setMode({ edit: r }); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
          <button type="button" onClick={() => { setConfirm(r); setDetailRoute(null); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
        </>}
        sections={[
          {
            title: 'Trajet', fields: [
              { label: 'Sens', value: directionLabel(r.direction), icon: r.direction === 'PICKUP' ? <ArrowRight size={15} /> : <ArrowLeft size={15} /> },
              { label: 'Horaires', value: `${(r.start_time ?? '—').slice(0, 5)} – ${(r.end_time ?? '—').slice(0, 5)}`, icon: <Clock size={15} /> },
              { label: 'Année scolaire', value: r.academic_year_name, icon: <CalendarDays size={15} /> },
              { label: 'État', value: r.is_active ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
            ],
          },
          {
            title: 'Bus', fields: [
              { label: 'Bus', value: bus.name, icon: <BusIcon size={15} /> },
              { label: 'Plaque', value: bus.plate_number, icon: <Hash size={15} /> },
              { label: 'Chauffeur', value: bus.driver_name || '—', icon: <User size={15} /> },
              { label: 'Capacité', value: `${bus.capacity} places`, icon: <Users size={15} /> },
            ],
          },
          { title: 'Méta', fields: [{ label: 'Créé le', value: fmtDate(r.created_at), icon: <CalendarDays size={15} /> }] },
        ]}
      />
    );
  }

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'text', name: 'name', label: 'Nom du trajet', placeholder: 'Tournée Centre-ville', icon: RouteIcon, required: true },
      [
        { kind: 'select', name: 'direction', label: 'Sens', options: DIRECTIONS, required: true },
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
      ],
      [
        { kind: 'time', name: 'start_time', label: 'Heure de début', placeholder: '07:30' },
        { kind: 'time', name: 'end_time', label: 'Heure de fin', placeholder: '08:30' },
      ],
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier le trajet' : 'Nouveau trajet'} subtitle={`Bus ${bus.name} · ${bus.plate_number}`} onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? { name: editing.name, direction: editing.direction, academic_year: String(editing.academic_year), start_time: (editing.start_time ?? '').slice(0, 5), end_time: (editing.end_time ?? '').slice(0, 5), is_active: String(editing.is_active) } : { is_active: 'true', direction: 'PICKUP', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le trajet'} successMessage={editing ? 'Trajet mis à jour.' : 'Trajet créé.'}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { name: String(v.name), direction: String(v.direction), academic_year: Number(v.academic_year), bus: bus.id, start_time: v.start_time ? String(v.start_time) : null, end_time: v.end_time ? String(v.end_time) : null, is_active: v.is_active === 'true' };
            if (editing) await updateRoute(editing.id, body); else await createRoute(body);
          }}
        />
      </FormShell>
    );
  }

  const freeSeats = bus.capacity - riders.length;
  const columns: Column<BusRoute>[] = [
    { key: 'name', header: 'Trajet', width: '1.7fr', sortClient: (a, b) => a.name.localeCompare(b.name), filter: { type: 'search', key: 'search', placeholder: 'Nom du trajet…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'dir', header: 'Sens', width: '1.2fr', filter: { type: 'select', key: 'direction', options: DIRECTIONS }, render: (r) => <Pill tone={DIR_TONE[r.direction] ?? 'slate'}>{r.direction === 'PICKUP' ? <ArrowRight size={11} /> : <ArrowLeft size={11} />} {directionLabel(r.direction)}</Pill> },
    { key: 'time', header: 'Horaires', width: '1.1fr', render: (r) => <span className="num t-text-2 text-[12px]">{(r.start_time ?? '—').slice(0, 5)} – {(r.end_time ?? '—').slice(0, 5)}</span> },
    { key: 'year', header: 'Année', width: '1fr', render: (r) => <span className="t-text-3 text-[12px]">{r.academic_year_name}</span> },
    { key: 'state', header: 'État', width: '0.9fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (r) => <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'created', header: 'Créé le', width: '1fr', sortClient: (a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''), render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
    {
      key: 'actions', header: '', width: '120px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail du trajet" onClick={() => setDetailRoute(r)}><Eye size={15} /></IconBtn>
          <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn>
          <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <div data-route="transport-bus" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Parc de bus', onClick: onBack }, { label: bus.name }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><BusIcon size={20} /></span>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{bus.name}</h1>
          <p className="t-text-3 text-[12.5px]">{bus.plate_number}{bus.driver_name ? ` · ${bus.driver_name}` : ''}{bus.driver_phone ? ` · ${bus.driver_phone}` : ''}</p>
        </div>
        <Pill tone={bus.is_active ? 'teal' : 'slate'} dot>{bus.is_active ? 'En service' : 'Hors service'}</Pill>
        <div className="flex-1" />
        <button type="button" onClick={() => { onBack(); setTimeout(() => onBusChange(bus), 0); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier le bus</button>
      </section>

      <KpiGrid>
        <KpiCard label="Trajets" value={routes.length} tone="navy" loading={loading} />
        <KpiCard label="Élèves affectés" value={riders.length} tone="teal" />
        <KpiCard label="Capacité" value={bus.capacity} tone="role" />
        <KpiCard label="Places libres" value={freeSeats} tone={freeSeats < 0 ? 'rose' : 'gold'} />
      </KpiGrid>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-text text-[16px] font-semibold">Trajets du bus <span className="t-text-3 ml-1 text-[13px] font-normal">{routes.length}</span></h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setAddingStop(true)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3.5 py-2 text-[12.5px] font-medium transition" style={{ color: 'var(--role)' }}><MapPin size={15} /> Ajouter un arrêt</button>
          <button type="button" onClick={() => setMode('create')} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Ajouter un trajet</button>
        </div>
      </div>

      <GridTable loading={loading} data={filteredRoutes} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => onOpenRoute(r)} filters={routeFilters} onFiltersChange={setRouteFilters} minWidth={980} emptyMessage={routes.length ? 'Aucun trajet ne correspond aux filtres.' : 'Aucun trajet pour ce bus. Ajoutez-en un.'} />

      <ConfirmDialog open={!!confirm} title="Supprimer le trajet" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

/* ===================== 3 · Route detail (students of the bus + quick assign) ===================== */
function RouteDetailView({ bus, route, onBack }: { bus: Bus; route: BusRoute; onBack: () => void }) {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<TransportAssignment[]>([]);
  const [affecting, setAffecting] = useState(false);
  const [studentDetail, setStudentDetail] = useState<StudentProfileFull | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<TransportAssignment | null>(null);
  const [busy, setBusy] = useState(false);
  const [studentFilters, setStudentFilters] = useState<FilterValues>({});
  const { fire, slot } = useToast();
  const isPickup = route.direction === 'PICKUP';

  const load = () => {
    setLoading(true);
    fetchAllAssignments().then((r) => setStudents(r.results.filter((a) => a.bus === bus.id))).catch(() => setStudents([])).finally(() => setLoading(false));
  };
  useEffect(load, [route.id, bus.id]);

  const filteredStudents = useMemo(() => {
    const f = studentFilters;
    return students.filter((a) =>
      (!f.search || a.student_full_name.toLowerCase().includes(String(f.search).toLowerCase())) &&
      (!f.status || a.status === f.status));
  }, [students, studentFilters]);

  const openStudent = (id: number) => { setDetailLoading(true); fetchStudentProfile(id).then(setStudentDetail).catch(() => {}).finally(() => setDetailLoading(false)); };
  const removeStudent = async () => {
    if (!confirmRemove) return; setBusy(true);
    try { await deleteAssignment(confirmRemove.id); fire('success', 'Élève retiré du bus.'); setConfirmRemove(null); load(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  // Reuse the rich student detail page (same as Académique / Utilisateurs).
  if (studentDetail) {
    return <StudentDetailView student={studentDetail} className={studentDetail.current_classroom_name ?? undefined} onBack={() => setStudentDetail(null)} />;
  }

  // Affecter un élève — reuse the standard affectation form, pre-filled from this trajet.
  if (affecting) {
    return (
      <AssignmentForm
        lockBus
        title="Affecter un élève à ce trajet"
        subtitle={`${bus.name} · ${bus.plate_number} · ${route.name} · ${directionLabel(route.direction)}`}
        initial={{ bus: String(bus.id), academic_year: String(route.academic_year), [isPickup ? 'pickup_route' : 'dropoff_route']: String(route.id) }}
        onCancel={() => setAffecting(false)}
        onSuccess={() => { setAffecting(false); load(); }}
      />
    );
  }

  return (
    <div data-route="transport-bus" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Parc de bus' }, { label: bus.name }, { label: route.name }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <div>
          <h1 className="t-text text-[22px] font-semibold">{route.name}</h1>
          <p className="t-text-3 text-[12.5px]">{bus.name} · {bus.plate_number}</p>
        </div>
        <Pill tone={DIR_TONE[route.direction] ?? 'slate'}>{route.direction === 'PICKUP' ? <ArrowRight size={11} /> : <ArrowLeft size={11} />} {directionLabel(route.direction)}</Pill>
        <span className="t-text-3 flex items-center gap-1.5 text-[12.5px]"><Clock size={13} /> {(route.start_time ?? '—').slice(0, 5)} – {(route.end_time ?? '—').slice(0, 5)}</span>
        <Pill tone={route.is_active ? 'teal' : 'slate'} dot>{route.is_active ? 'Actif' : 'Archivé'}</Pill>
      </section>

      <KpiGrid>
        <KpiCard label="Élèves sur ce bus" value={students.length} tone="teal" loading={loading} />
        <KpiCard label="Capacité du bus" value={bus.capacity} tone="navy" />
        <KpiCard label="Sens" value={isPickup ? 'Aller' : 'Retour'} tone="role" />
        <KpiCard label="Créé le" value={fmtDate(route.created_at)} tone="gold" />
      </KpiGrid>

      {/* Students on this bus */}
      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><GraduationCap size={16} className="t-text-3" /> Élèves sur ce bus <span className="t-text-3 text-[13px] font-normal">{students.length}</span></h2>
          {!affecting && <button type="button" onClick={() => setAffecting(true)} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Affecter un élève</button>}
        </div>

        <GridTable
          loading={loading || detailLoading}
          data={filteredStudents}
          rowKey={(r) => r.id}
          onRowClick={(a) => openStudent(a.student)}
          filters={studentFilters}
          onFiltersChange={setStudentFilters}
          columns={[
            { key: 'student', header: 'Élève', width: '1.8fr', sortClient: (a, b) => a.student_full_name.localeCompare(b.student_full_name), filter: { type: 'search', key: 'search', placeholder: 'Élève…' }, render: (a) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={a.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{a.student_full_name}</span></span> },
            { key: 'pickup', header: 'Montée', width: '1.4fr', render: (a) => <span className="t-text-2 truncate text-[12px]">{a.pickup_stop_name || a.pickup_route_name || '—'}</span> },
            { key: 'dropoff', header: 'Descente', width: '1.4fr', render: (a) => <span className="t-text-2 truncate text-[12px]">{a.dropoff_stop_name || a.dropoff_route_name || '—'}</span> },
            { key: 'status', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'status', options: [{ value: 'ACTIVE', label: 'Actif' }, { value: 'PAUSED', label: 'En pause' }, { value: 'CANCELLED', label: 'Annulé' }] }, render: (a) => <Pill tone={a.status === 'ACTIVE' ? 'teal' : a.status === 'PAUSED' ? 'gold' : 'slate'} dot>{a.status === 'ACTIVE' ? 'Actif' : a.status === 'PAUSED' ? 'En pause' : 'Annulé'}</Pill> },
            { key: 'created', header: 'Créée le', width: '1fr', sortClient: (a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''), render: (a) => <span className="num t-text-3 text-[12px]">{fmtDate(a.created_at)}</span> },
            {
              key: 'actions', header: '', width: '92px', align: 'right', render: (a) => (
                <div className="flex items-center justify-end gap-1">
                  <IconBtn title="Détail de l’élève" onClick={() => openStudent(a.student)}><Eye size={15} /></IconBtn>
                  <IconBtn title="Retirer du bus" tone="var(--rose)" onClick={() => setConfirmRemove(a)}><Trash2 size={14} /></IconBtn>
                </div>
              ),
            },
          ]}
          minWidth={900}
          emptyMessage={students.length ? 'Aucun élève ne correspond aux filtres.' : 'Aucun élève sur ce bus. Cliquez « Affecter un élève ».'}
        />
      </div>

      <ConfirmDialog
        open={!!confirmRemove}
        title="Retirer l’élève du bus"
        message={`Retirer ${confirmRemove?.student_full_name} du transport de ce bus ? Son affectation transport sera supprimée.`}
        tone="danger"
        confirmLabel="Retirer"
        loading={busy}
        onConfirm={removeStudent}
        onCancel={() => setConfirmRemove(null)}
      />
      {slot}
    </div>
  );
}

/* Add a stop to one of the bus's trajets — the standard creation form. */
function RouteStopForm({ routes, onCancel, onSuccess }: { routes: BusRoute[]; onCancel: () => void; onSuccess: () => void }) {
  const [stopOpts, setStopOpts] = useState<Option[]>([]);
  useEffect(() => { fetchStopOptions().then(setStopOpts).catch(() => {}); }, []);
  const rows: EntityRow[] = [
    { kind: 'select', name: 'route', label: 'Trajet', options: routes.map((r) => ({ value: String(r.id), label: `${r.name} · ${directionLabel(r.direction)}` })), searchable: true, required: true, placeholder: routes.length ? 'Choisir le trajet…' : 'Aucun trajet — créez-en un d’abord' },
    { kind: 'select', name: 'stop', label: 'Arrêt', options: stopOpts.map((o) => ({ value: String(o.value), label: o.label, ...(o.note ? { note: o.note } : {}) })), searchable: true, required: true, placeholder: stopOpts.length ? 'Choisir l’arrêt…' : 'Aucun arrêt — créez-en dans « Arrêts »' },
    { kind: 'time', name: 'time', label: 'Heure estimée d’arrivée', placeholder: '08:00' },
  ];
  return (
    <FormShell title="Ajouter un arrêt à un trajet" subtitle="Placer un arrêt sur l’itinéraire d’un trajet de ce bus." onBack={onCancel}>
      <EntityForm
        rows={rows}
        initial={{}}
        submitLabel="Ajouter l’arrêt"
        successMessage="Arrêt ajouté au trajet."
        validate={(v) => { if (!v.route) return 'Choisissez le trajet.'; if (!v.stop) return 'Choisissez l’arrêt.'; return null; }}
        onCancel={onCancel}
        onSuccess={onSuccess}
        onSubmit={async (v) => {
          const existing = await fetchRouteStops(Number(v.route));
          const seq = (existing.results[existing.results.length - 1]?.sequence ?? 0) + 1;
          await createRouteStop({ route: Number(v.route), stop: Number(v.stop), sequence: seq, estimated_arrival_time: v.time ? String(v.time) : null });
        }}
      />
    </FormShell>
  );
}
