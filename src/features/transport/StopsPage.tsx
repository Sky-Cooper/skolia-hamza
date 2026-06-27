import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, MapPin, Building2, Hash, Navigation, Tag, CalendarDays } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination,
  type Column, type FilterValues, type ToastType,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, IconBtn } from '../finance/shared';
import { StopForm } from './StopForm';
import { fetchStops, fetchAllStops, deleteStop, type BusStop, type FilterParams } from './api';

export function StopsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [all, setAll] = useState<BusStop[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: BusStop }>('list');
  const [detail, setDetail] = useState<BusStop | null>(null);
  const [confirm, setConfirm] = useState<BusStop | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<BusStop>(
    (p) => fetchStops(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });
  useEffect(() => { fetchAllStops().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    total: all.length, active: all.filter((s) => s.is_active).length,
    geo: all.filter((s) => s.latitude && s.longitude).length,
    cities: new Set(all.map((s) => s.city).filter(Boolean)).size,
  }), [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteStop(confirm.id); fire('success', 'Arrêt supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    return <StopForm editing={editing} onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }} />;
  }

  if (detail) {
    const s = detail;
    return (
      <>
        <DetailView
          title={s.name} subtitle={s.city || 'Arrêt'} onBack={() => setDetail(null)} avatar={{ name: s.name }}
          badge={<><Pill tone={s.is_active ? 'teal' : 'slate'} dot>{s.is_active ? 'Actif' : 'Archivé'}</Pill>{s.latitude && s.longitude && <Pill tone="navy">Géolocalisé</Pill>}</>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: s })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(s)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Arrêt', fields: [
            { label: 'Adresse', value: s.address || '—', icon: <Building2 size={15} /> },
            { label: 'Ville', value: s.city || '—', icon: <Building2 size={15} /> },
            { label: 'Code postal', value: s.postal_code || '—', icon: <Hash size={15} /> },
            { label: 'Coordonnées', value: s.latitude && s.longitude ? `${s.latitude}, ${s.longitude}` : '—', icon: <Navigation size={15} /> },
            { label: 'Rayon géo', value: s.geo_radius_meters ? `${s.geo_radius_meters} m` : '—', icon: <Navigation size={15} /> },
            { label: 'État', value: s.is_active ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
            { label: 'Créé le', value: fmtDate(s.created_at), icon: <CalendarDays size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer l’arrêt" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<BusStop>[] = [
    { key: 'name', header: 'Arrêt', width: '1.8fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom, adresse…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><MapPin size={15} className="t-text-3 shrink-0" /><span className="t-text truncate text-[13px] font-medium">{r.name}</span></span> },
    { key: 'city', header: 'Ville', width: '1.2fr', render: (r) => <span className="t-text-2 text-[12px]">{r.city || '—'}</span> },
    { key: 'address', header: 'Adresse', width: '1.8fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.address || '—'}</span> },
    { key: 'geo', header: 'Géo', width: '1fr', render: (r) => r.latitude && r.longitude ? <Pill tone="navy">Oui</Pill> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'state', header: 'État', width: '1fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (r) => <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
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
    <div data-route="transport-arrets" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Arrêts</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">La bibliothèque des arrêts utilisés pour construire les itinéraires.</p>
        </div>
        <AddButton label="Nouvel arrêt" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Arrêts" value={kpis.total} tone="navy" />
        <KpiCard label="Actifs" value={kpis.active} tone="teal" />
        <KpiCard label="Géolocalisés" value={kpis.geo} tone="role" />
        <KpiCard label="Villes" value={kpis.cities} tone="gold" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1040} emptyMessage={error ?? 'Aucun arrêt.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’arrêt" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
