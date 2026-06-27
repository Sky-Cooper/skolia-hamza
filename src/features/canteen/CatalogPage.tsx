import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, Layers, Wallet, Users, Tag, FileText, CalendarDays } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type ToastType, type EntityRow,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { Money, fmtDate, num, FormShell, IconBtn } from '../finance/shared';
import {
  fetchCatalogs, fetchAllCatalogs, createCatalog, updateCatalog, deleteCatalog,
  type CanteenCatalog, type FilterParams,
} from './api';

export function CatalogPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [all, setAll] = useState<CanteenCatalog[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: CanteenCatalog }>('list');
  const [detail, setDetail] = useState<CanteenCatalog | null>(null);
  const [confirm, setConfirm] = useState<CanteenCatalog | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<CanteenCatalog>(
    (p) => fetchCatalogs(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchAllCatalogs().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    total: all.length,
    active: all.filter((c) => c.is_active).length,
    avg: all.length ? all.reduce((n, c) => n + Number(c.base_price), 0) / all.length : 0,
    avgCap: all.length ? Math.round(all.reduce((n, c) => n + Number(c.base_capacity || 0), 0) / all.length) : 0,
  }), [all]);

  const del = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await deleteCatalog(confirm.id); fire('success', 'Modèle supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'name', label: 'Nom du modèle', placeholder: 'Menu standard', icon: Layers, required: true },
      [
        { kind: 'number', name: 'base_price', label: 'Prix de base (MAD)', placeholder: '0', icon: Wallet, required: true },
        { kind: 'number', name: 'base_capacity', label: 'Capacité de base', placeholder: '0', icon: Users, required: true },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Optionnel', rows: 2 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier le modèle' : 'Nouveau modèle de repas'} subtitle="Un modèle réutilisable pour créer rapidement des repas." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? { name: editing.name, base_price: editing.base_price, base_capacity: String(editing.base_capacity), description: editing.description, is_active: String(editing.is_active) } : { is_active: 'true' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le modèle'}
          successMessage={editing ? 'Modèle mis à jour.' : 'Modèle créé.'}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { name: String(v.name), base_price: String(v.base_price || '0'), base_capacity: Number(v.base_capacity || 0), description: String(v.description || ''), is_active: v.is_active === 'true' };
            if (editing) await updateCatalog(editing.id, body); else await createCatalog(body);
          }}
        />
      </FormShell>
    );
  }

  if (detail) {
    const c = detail;
    return (
      <>
        <DetailView
          title={c.name} subtitle="Modèle de repas" onBack={() => setDetail(null)} avatar={{ name: c.name }}
          badge={<Pill tone={c.is_active ? 'teal' : 'slate'} dot>{c.is_active ? 'Actif' : 'Archivé'}</Pill>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: c })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(c)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Modèle', fields: [
            { label: 'Prix de base', value: <Money value={c.base_price} />, icon: <Wallet size={15} /> },
            { label: 'Capacité de base', value: `${c.base_capacity} portions`, icon: <Users size={15} /> },
            { label: 'État', value: c.is_active ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
            { label: 'Description', value: c.description || '—', icon: <FileText size={15} /> },
            { label: 'Créé le', value: fmtDate(c.created_at), icon: <CalendarDays size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer le modèle" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<CanteenCatalog>[] = [
    { key: 'name', header: 'Modèle', width: '1.8fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom du modèle…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'price', header: 'Prix de base', width: '1.1fr', sort: 'base_price', filter: { type: 'numberRange', keyMin: 'min_base_price', keyMax: 'max_base_price' }, render: (r) => <Money value={r.base_price} /> },
    { key: 'cap', header: 'Capacité', width: '1fr', render: (r) => <span className="num t-text-2 text-[12px]">{r.base_capacity}</span> },
    { key: 'state', header: 'État', width: '1fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (r) => <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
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
    <div data-route="cantine-catalogue" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Catalogue</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les modèles de repas réutilisables pour créer vite un repas.</p>
        </div>
        <AddButton label="Nouveau modèle" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Modèles" value={kpis.total} tone="navy" />
        <KpiCard label="Actifs" value={kpis.active} tone="teal" />
        <KpiCard label="Prix moyen" value={num(kpis.avg)} sub="MAD" tone="gold" />
        <KpiCard label="Capacité moyenne" value={kpis.avgCap} sub="portions" tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={920} emptyMessage={error ?? 'Aucun modèle.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le modèle" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
