import { useEffect, useState } from 'react';
import { ArrowRight, ArrowLeft, Plus, Loader2 } from 'lucide-react';
import { EntityForm, FormSelect, Toast, type EntityRow, type ToastType } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { FormShell } from '../finance/shared';
import {
  createAssignment, updateAssignment, createRoute,
  fetchStudentOptions, fetchYearOptions, fetchBusOptions, fetchRouteOptions, fetchRouteStops,
  ASSIGN_STATUSES,
  type TransportAssignment, type Option,
} from './api';

type RouteOpt = Awaited<ReturnType<typeof fetchRouteOptions>>[number];

/**
 * The shared affectation-transport form (élève · bus · trajets aller/retour · arrêts · statut),
 * with bus-aware route selects and inline trajet creation. Used by the Affectations page
 * and pre-filled from a trajet (Parc de bus → bus → trajet → Affecter un élève).
 */
export function AssignmentForm({ editing, initial, lockBus, title, subtitle, onCancel, onSuccess }: {
  editing?: TransportAssignment | null;
  initial?: Record<string, string>;
  lockBus?: boolean;
  title?: string;
  subtitle?: string;
  onCancel: () => void;
  onSuccess: () => void;
}) {
  const [students, setStudents] = useState<Option[]>([]);
  const [years, setYears] = useState<Option[]>([]);
  const [buses, setBuses] = useState<Option[]>([]);
  const [routes, setRoutes] = useState<RouteOpt[]>([]);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  useEffect(() => {
    fetchStudentOptions().then(setStudents).catch(() => {});
    fetchYearOptions().then(setYears).catch(() => {});
    fetchBusOptions().then(setBuses).catch(() => {});
    fetchRouteOptions().then(setRoutes).catch(() => {});
  }, []);

  const createQuickRoute = async (busId: number, direction: 'PICKUP' | 'DROPOFF'): Promise<string | null> => {
    const yr = years.find((y) => y.note === 'En cours') ?? years[0];
    if (!yr) { fire('error', 'Aucune année scolaire disponible.'); return null; }
    const busLabel = buses.find((b) => String(b.value) === String(busId))?.label?.split(' · ')[0] ?? 'Bus';
    try {
      const r = await createRoute({ name: `${direction === 'PICKUP' ? 'Aller' : 'Retour'} · ${busLabel}`, direction, bus: busId, academic_year: Number(yr.value), is_active: true });
      setRoutes((prev) => [...prev, { value: r.id, label: r.name, direction: r.direction, bus: r.bus }]);
      fire('success', 'Trajet créé.');
      return String(r.id);
    } catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Création impossible.'); return null; }
  };

  const currentYear = years.find((y) => y.note === 'En cours');
  const busLocked = !!editing || !!lockBus;
  const rows: EntityRow[] = [
    [
      { kind: 'select', name: 'student', label: 'Élève', options: students.map((o) => ({ value: String(o.value), label: o.label })), searchable: true, required: true, disabled: !!editing },
      { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true, disabled: !!editing || !!initial?.academic_year },
    ],
    { kind: 'select', name: 'bus', label: 'Bus', options: buses, searchable: true, placeholder: 'Choisir un bus…', disabled: busLocked },
    {
      kind: 'custom', name: 'pickup_route', render: ({ values, set }) => (
        <RouteSelect label="Trajet aller · ramassage" icon={<ArrowRight size={13} />} direction="PICKUP" busId={String(values.bus ?? '')} routes={routes} value={String(values.pickup_route ?? '')} onChange={(v) => { set('pickup_route', v); set('pickup_stop', ''); }} onCreate={async () => { const id = values.bus ? await createQuickRoute(Number(values.bus), 'PICKUP') : null; if (id) { set('pickup_route', id); set('pickup_stop', ''); } }} />
      ),
    },
    { kind: 'custom', name: 'pickup_stop', render: ({ values, set }) => <RouteStopSelect label="Arrêt de montée" routeId={String(values.pickup_route ?? '')} value={String(values.pickup_stop ?? '')} onChange={(v) => set('pickup_stop', v)} /> },
    {
      kind: 'custom', name: 'dropoff_route', render: ({ values, set }) => (
        <RouteSelect label="Trajet retour · dépose" icon={<ArrowLeft size={13} />} direction="DROPOFF" busId={String(values.bus ?? '')} routes={routes} value={String(values.dropoff_route ?? '')} onChange={(v) => { set('dropoff_route', v); set('dropoff_stop', ''); }} onCreate={async () => { const id = values.bus ? await createQuickRoute(Number(values.bus), 'DROPOFF') : null; if (id) { set('dropoff_route', id); set('dropoff_stop', ''); } }} />
      ),
    },
    { kind: 'custom', name: 'dropoff_stop', render: ({ values, set }) => <RouteStopSelect label="Arrêt de descente" routeId={String(values.dropoff_route ?? '')} value={String(values.dropoff_stop ?? '')} onChange={(v) => set('dropoff_stop', v)} /> },
    { kind: 'select', name: 'status', label: 'Statut', options: ASSIGN_STATUSES, required: true },
  ];

  return (
    <FormShell title={title ?? (editing ? 'Modifier l’affectation' : 'Nouvelle affectation transport')} subtitle={subtitle ?? 'Affecter un élève à un bus, ses trajets et ses arrêts.'} onBack={onCancel} wide>
      <EntityForm
        rows={rows}
        initial={editing ? {
          student: String(editing.student), academic_year: String(editing.academic_year), bus: editing.bus ? String(editing.bus) : '',
          pickup_route: editing.pickup_route ? String(editing.pickup_route) : '', pickup_stop: editing.pickup_stop ? String(editing.pickup_stop) : '',
          dropoff_route: editing.dropoff_route ? String(editing.dropoff_route) : '', dropoff_stop: editing.dropoff_stop ? String(editing.dropoff_stop) : '',
          status: editing.status,
        } : { status: 'ACTIVE', academic_year: currentYear ? String(currentYear.value) : '', ...initial }}
        submitLabel={editing ? 'Enregistrer' : 'Créer l’affectation'} successMessage={editing ? 'Affectation mise à jour.' : 'Affectation créée.'}
        validate={(v) => { if (!v.student) return "Choisissez l'élève."; if (!v.academic_year) return "Choisissez l'année scolaire."; return null; }}
        onCancel={onCancel} onSuccess={onSuccess}
        onSubmit={async (v) => {
          const body = {
            student: Number(v.student), academic_year: Number(v.academic_year), bus: v.bus ? Number(v.bus) : null,
            pickup_route: v.pickup_route ? Number(v.pickup_route) : null, dropoff_route: v.dropoff_route ? Number(v.dropoff_route) : null,
            pickup_stop: v.pickup_stop ? Number(v.pickup_stop) : null, dropoff_stop: v.dropoff_stop ? Number(v.dropoff_stop) : null,
            status: String(v.status), is_active: v.status !== 'CANCELLED',
          };
          if (editing) await updateAssignment(editing.id, body); else await createAssignment(body);
        }}
      />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </FormShell>
  );
}

/** Stop select limited to the arrêts of the chosen route (route-stops) — the backend
 *  requires the stop to belong to the route. Empty until a route is picked. */
function RouteStopSelect({ label, routeId, value, onChange }: { label: string; routeId: string; value: string; onChange: (v: string) => void }) {
  const [opts, setOpts] = useState<{ value: string; label: string }[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const rid = Number(routeId);
    if (!Number.isFinite(rid) || rid <= 0) { setOpts([]); setLoaded(false); return; }
    let active = true;
    fetchRouteStops(rid)
      .then((r) => { if (!active) return; const o = r.results.map((rs) => ({ value: String(rs.stop), label: rs.stop_name })); setOpts(o); setLoaded(true); })
      .catch(() => { if (active) { setOpts([]); setLoaded(true); } });
    return () => { active = false; };
  }, [routeId]);
  return (
    <FormSelect
      label={label}
      value={value}
      onChange={onChange}
      options={opts}
      searchable
      placeholder={!routeId ? 'Choisissez d’abord un trajet…' : !loaded ? 'Chargement…' : opts.length ? 'Arrêt du trajet…' : 'Ce trajet n’a pas encore d’arrêts'}
    />
  );
}

/** Route select filtered by direction and (when chosen) the selected bus; offers inline create. */
function RouteSelect({ label, icon, direction, busId, routes, value, onChange, onCreate }: { label: string; icon: React.ReactNode; direction: string; busId: string; routes: RouteOpt[]; value: string; onChange: (v: string) => void; onCreate: () => Promise<void> }) {
  const [creating, setCreating] = useState(false);
  const opts = routes.filter((r) => r.direction === direction && (!busId || String(r.bus) === busId)).map((r) => ({ value: String(r.value), label: r.label }));
  const empty = !!busId && opts.length === 0;
  return (
    <div>
      <div className="t-text-3 mb-1 flex items-center justify-between gap-2 text-[11px] font-medium tracking-wide uppercase">
        <span className="flex items-center gap-1.5">{icon} {label}</span>
        {empty && (
          <button type="button" disabled={creating} onClick={async () => { setCreating(true); try { await onCreate(); } finally { setCreating(false); } }} className="ring-focus flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold normal-case transition disabled:opacity-50" style={{ color: 'var(--role)' }}>
            {creating ? <Loader2 size={11} className="animate-spin" /> : <Plus size={11} />} Créer ce trajet
          </button>
        )}
      </div>
      <FormSelect label="" value={value} onChange={onChange} options={opts} searchable placeholder={busId ? (opts.length ? 'Choisir un trajet…' : 'Aucun trajet — cliquez « Créer ce trajet »') : 'Choisir un bus d’abord…'} />
    </div>
  );
}
