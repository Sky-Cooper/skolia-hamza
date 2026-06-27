import { useEffect, useMemo, useState } from 'react';
import { Loader2, RefreshCw, MapPin, GraduationCap, Bus as BusIcon, AlertTriangle } from 'lucide-react';
import { KpiCard, KpiGrid, Panel } from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { TransportMap, type MapPoint } from './TransportMap';
import {
  fetchGeocodes, fetchAllStops, fetchAllExecutions, fetchLiveLocation,
  type StudentGeocode, type BusStop, type RouteExecution,
} from './api';

const pt = (lat: string | null, lng: string | null, label: string, sub?: string): MapPoint | null => {
  const la = Number(lat), ln = Number(lng);
  return lat != null && lng != null && Number.isFinite(la) && Number.isFinite(ln) ? { lat: la, lng: ln, label, sub } : null;
};

export function CartePage() {
  const { user } = useAuth();
  const schoolId = user?.school?.id ?? null;
  const [stops, setStops] = useState<BusStop[]>([]);
  const [geo, setGeo] = useState<StudentGeocode[]>([]);
  const [geoStats, setGeoStats] = useState({ total: 0, geocoded: 0, failed: 0 });
  const [buses, setBuses] = useState<MapPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStatic = () => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée à votre compte.'); return; }
    setLoading(true); setError(null);
    Promise.all([
      fetchAllStops().then((r) => setStops(r.results)).catch(() => setStops([])),
      fetchGeocodes(schoolId).then((r) => { setGeo(r.results); setGeoStats({ total: r.total, geocoded: r.geocoded, failed: r.failed }); }).catch((e) => { if (e instanceof ApiError && e.status !== 404) setError(e.firstMessage); }),
    ]).finally(() => setLoading(false));
  };
  const loadLive = async () => {
    setRefreshing(true);
    try {
      const ex = await fetchAllExecutions();
      const running = ex.results.filter((e: RouteExecution) => e.status === 'IN_PROGRESS');
      const locs = await Promise.all(running.map((e) => fetchLiveLocation(e.id).then((l) => ({ e, l })).catch(() => null)));
      const pts: MapPoint[] = [];
      locs.forEach((x) => {
        if (x && x.l.bus_location) {
          const p = pt(x.l.bus_location.latitude, x.l.bus_location.longitude, x.e.bus_name || 'Bus', `${x.e.route_name}${x.l.bus_location.speed_kmh ? ` · ${Math.round(Number(x.l.bus_location.speed_kmh))} km/h` : ''}`);
          if (p) pts.push(p);
        }
      });
      setBuses(pts);
    } catch { /* live is best-effort */ }
    finally { setRefreshing(false); }
  };

  useEffect(() => { loadStatic(); loadLive(); /* eslint-disable-next-line */ }, [schoolId]);
  // Refresh live positions every 25s.
  useEffect(() => { const t = setInterval(loadLive, 25000); return () => clearInterval(t); /* eslint-disable-next-line */ }, [schoolId]);

  const stopPoints = useMemo(() => stops.map((s) => pt(s.latitude, s.longitude, s.name, s.city || s.address)).filter(Boolean) as MapPoint[], [stops]);
  const studentPoints = useMemo(() => geo.filter((g) => g.geocode_success).map((g) => pt(g.latitude, g.longitude, g.student_name, g.formatted_address || g.raw_address)).filter(Boolean) as MapPoint[], [geo]);

  return (
    <div data-route="transport-carte" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Carte transport</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Arrêts, domiciles des élèves géolocalisés et bus en circulation.</p>
        </div>
        <button type="button" onClick={loadLive} disabled={refreshing} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-2 text-[12.5px] font-medium transition disabled:opacity-60" style={{ color: 'var(--role)' }}>
          {refreshing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Actualiser le direct
        </button>
      </section>

      <KpiGrid>
        <KpiCard label="Arrêts géolocalisés" value={stopPoints.length} tone="teal" />
        <KpiCard label="Domiciles géocodés" value={geoStats.geocoded || studentPoints.length} tone="navy" />
        <KpiCard label="Géocodage échoué" value={geoStats.failed} tone={geoStats.failed > 0 ? 'rose' : 'role'} />
        <KpiCard label="Bus en direct" value={buses.length} tone={buses.length > 0 ? 'gold' : 'default'} />
      </KpiGrid>

      {error ? (
        <Panel className="flex flex-col items-center gap-2 py-16"><AlertTriangle size={22} className="t-text-3" /><p className="t-text-2 text-[13px]">{error}</p></Panel>
      ) : loading ? (
        <Panel className="flex items-center justify-center py-24"><Loader2 size={22} className="t-text-3 animate-spin" /></Panel>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-4 text-[12px]">
            <Legend icon={<MapPin size={13} style={{ color: '#1A7A6D' }} />} label="Arrêts" count={stopPoints.length} />
            <Legend icon={<span className="inline-block h-3 w-3 rounded-full" style={{ background: '#1E2A78' }} />} label="Domiciles élèves" count={studentPoints.length} />
            <Legend icon={<BusIcon size={13} style={{ color: '#C99A3B' }} />} label="Bus en direct" count={buses.length} />
          </div>
          <TransportMap stops={stopPoints} students={studentPoints} buses={buses} height={520} />
          {studentPoints.length === 0 && stopPoints.length === 0 && (
            <p className="t-text-3 mt-3 flex items-center gap-1.5 text-[12px]"><GraduationCap size={13} /> Aucun point géolocalisé pour l’instant — géolocalisez vos arrêts et adresses élèves pour les voir ici.</p>
          )}
        </>
      )}
    </div>
  );
}

function Legend({ icon, label, count }: { icon: React.ReactNode; label: string; count: number }) {
  return <span className="t-text-2 flex items-center gap-1.5">{icon} {label} <span className="t-text-3">({count})</span></span>;
}
