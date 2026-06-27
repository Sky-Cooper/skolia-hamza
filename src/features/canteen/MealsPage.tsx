import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, UtensilsCrossed, CalendarDays, Wallet, Users, Tag, FileText, Layers } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm, FormSelect,
  type Column, type FilterValues, type ToastType, type EntityRow,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { Money, fmtDate, num, FormShell, IconBtn } from '../finance/shared';
import {
  fetchMeals, fetchAllMeals, createMeal, updateMeal, deleteMeal, fetchCatalogOptions,
  type CanteenMeal, type FilterParams,
} from './api';

type Catalog = Awaited<ReturnType<typeof fetchCatalogOptions>>[number];

export function MealsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [catalogs, setCatalogs] = useState<Catalog[]>([]);
  const [all, setAll] = useState<CanteenMeal[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: CanteenMeal }>('list');
  const [detail, setDetail] = useState<CanteenMeal | null>(null);
  const [confirm, setConfirm] = useState<CanteenMeal | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<CanteenMeal>(
    (p) => fetchMeals(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchCatalogOptions().then(setCatalogs).catch(() => {}); }, []);
  useEffect(() => { fetchAllMeals().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => {
    const active = all.filter((m) => m.is_active);
    const todayISO = new Date().toISOString().slice(0, 10);
    const upcoming = all.filter((m) => m.date >= todayISO).length;
    const seats = all.reduce((n, m) => n + (m.capacity || 0), 0);
    const avg = all.length ? all.reduce((n, m) => n + Number(m.price), 0) / all.length : 0;
    return { total: all.length, active: active.length, upcoming, seats, avg };
  }, [all]);

  const del = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await deleteMeal(confirm.id); fire('success', 'Repas supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  /* ---------- create / edit ---------- */
  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      ...(!editing && catalogs.length
        ? [{
            kind: 'custom' as const, name: '_model',
            render: ({ set }: { set: (n: string, v: string) => void }) => (
              <ModelPicker catalogs={catalogs} onPick={(c) => { set('name', c.name); set('description', c.description); set('price', c.base_price); set('capacity', String(c.base_capacity)); set('catalog_id', String(c.value)); }} />
            ),
          }]
        : []),
      [
        { kind: 'text', name: 'name', label: 'Nom du repas', placeholder: 'Tajine poulet', icon: UtensilsCrossed, required: true },
        { kind: 'date', name: 'date', label: 'Date', required: true },
      ],
      [
        { kind: 'number', name: 'price', label: 'Prix (MAD)', placeholder: '0', icon: Wallet, required: true },
        { kind: 'number', name: 'capacity', label: 'Capacité (portions)', placeholder: '0', icon: Users, required: true },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Optionnel', rows: 2 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier le repas' : 'Nouveau repas'} subtitle="Un repas proposé à la cantine pour une date donnée." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? {
            name: editing.name, date: editing.date, price: editing.price, capacity: String(editing.capacity),
            description: editing.description, is_active: String(editing.is_active),
          } : { is_active: 'true' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le repas'}
          successMessage={editing ? 'Repas mis à jour.' : 'Repas créé.'}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = {
              name: String(v.name), date: String(v.date), price: String(v.price || '0'),
              capacity: Number(v.capacity || 0), description: String(v.description || ''), is_active: v.is_active === 'true',
              ...(v.catalog_id ? { catalog_id: Number(v.catalog_id) } : {}),
            };
            if (editing) await updateMeal(editing.id, body); else await createMeal(body);
          }}
        />
      </FormShell>
    );
  }

  /* ---------- detail ---------- */
  if (detail) {
    const m = detail;
    return (
      <>
        <DetailView
          title={m.name}
          subtitle={fmtDate(m.date)}
          onBack={() => setDetail(null)}
          avatar={{ name: m.name }}
          badge={<>
            <Pill tone="navy">{fmtDate(m.date)}</Pill>
            <Pill tone={m.is_active ? 'teal' : 'slate'} dot>{m.is_active ? 'Actif' : 'Archivé'}</Pill>
          </>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: m })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(m)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{
            title: 'Repas', fields: [
              { label: 'Date', value: fmtDate(m.date), icon: <CalendarDays size={15} /> },
              { label: 'Prix', value: <Money value={m.price} />, icon: <Wallet size={15} /> },
              { label: 'Capacité', value: `${m.capacity} portions`, icon: <Users size={15} /> },
              { label: 'État', value: m.is_active ? 'Actif' : 'Archivé', icon: <Tag size={15} /> },
              { label: 'Description', value: m.description || '—', icon: <FileText size={15} /> },
              { label: 'Créé le', value: fmtDate(m.created_at), icon: <CalendarDays size={15} /> },
            ],
          }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer le repas" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  /* ---------- list ---------- */
  const columns: Column<CanteenMeal>[] = [
    { key: 'name', header: 'Repas', width: '1.6fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom du repas…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'date', header: 'Date', width: '1fr', sort: 'date', filter: { type: 'dateRange', keyFrom: 'date_after', keyTo: 'date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.date)}</span> },
    { key: 'price', header: 'Prix', width: '1fr', sort: 'price', filter: { type: 'numberRange', keyMin: 'min_price', keyMax: 'max_price' }, render: (r) => <Money value={r.price} /> },
    { key: 'cap', header: 'Capacité', width: '1fr', render: (r) => <span className="num t-text-2 text-[12px]">{r.capacity}</span> },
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
    <div data-route="cantine-repas" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Repas</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les repas proposés à la cantine, par date.</p>
        </div>
        <AddButton label="Nouveau repas" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Repas" value={kpis.total} tone="navy" />
        <KpiCard label="À venir" value={kpis.upcoming} tone="teal" />
        <KpiCard label="Portions (capacité)" value={kpis.seats} tone="role" />
        <KpiCard label="Prix moyen" value={num(kpis.avg)} sub="MAD" tone="gold" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1040} emptyMessage={error ?? 'Aucun repas.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le repas" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

function ModelPicker({ catalogs, onPick }: { catalogs: Catalog[]; onPick: (c: Catalog) => void }) {
  const [v, setV] = useState('');
  return (
    <div className="rounded-xl border px-4 py-3" style={{ borderColor: 'color-mix(in srgb, var(--role) 30%, var(--border))', background: 'color-mix(in srgb, var(--role) 6%, var(--surface))' }}>
      <div className="mb-2 flex items-center gap-2"><Layers size={14} style={{ color: 'var(--role)' }} /><span className="t-text text-[12.5px] font-semibold">Pré-remplir depuis un modèle</span></div>
      <FormSelect label="" placeholder="Choisir un modèle de repas (optionnel)…" value={v} onChange={(val) => { setV(val); const c = catalogs.find((x) => String(x.value) === val); if (c) onPick(c); }} options={catalogs.map((c) => ({ value: String(c.value), label: c.label, note: `${c.base_price} MAD` }))} searchable />
    </div>
  );
}
