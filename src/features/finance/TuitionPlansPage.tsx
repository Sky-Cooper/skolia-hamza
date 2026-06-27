import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, Coins, Wallet, Bus, UtensilsCrossed, Trophy, Tag, GraduationCap, CalendarDays, Layers } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type ToastType, type EntityRow,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { Money, fmtDate, num, FormShell, IconBtn } from './shared';
import {
  fetchTuitionPlans, fetchAllTuitionPlans, createTuitionPlan, updateTuitionPlan, deleteTuitionPlan,
  fetchAcademicYearOptions, fetchGradeLevelOptions,
  type TuitionPlan, type Option, type FilterParams,
} from './api';

/** Annual total = inscription + 12 mensualités + transport + cantine + club. */
const annualTotal = (p: TuitionPlan) =>
  Number(p.registration_fee) + Number(p.monthly_tuition_fee) * 12 + Number(p.transport_fee) + Number(p.canteen_fee) + Number(p.club_fee);

export function TuitionPlansPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [niveaux, setNiveaux] = useState<Option[]>([]);
  const [all, setAll] = useState<TuitionPlan[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: TuitionPlan }>('list');
  const [detail, setDetail] = useState<TuitionPlan | null>(null);
  const [confirm, setConfirm] = useState<TuitionPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<TuitionPlan>(
    (p) => fetchTuitionPlans(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchAcademicYearOptions().then(setYears).catch(() => {}); fetchGradeLevelOptions().then(setNiveaux).catch(() => {}); }, []);
  useEffect(() => { fetchAllTuitionPlans().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => {
    const active = all.filter((p) => p.is_active);
    const avgMonthly = all.length ? all.reduce((n, p) => n + Number(p.monthly_tuition_fee), 0) / all.length : 0;
    const niveauxCount = new Set(all.map((p) => p.grade_level)).size;
    return { total: all.length, active: active.length, avgMonthly, niveauxCount };
  }, [all]);

  const del = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await deleteTuitionPlan(confirm.id); fire('success', 'Grille tarifaire supprimée.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  /* ---------- create / edit form ---------- */
  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'name', label: 'Nom de la grille', placeholder: 'Scolarité Primaire 2026', icon: Tag, required: true },
      [
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
        { kind: 'select', name: 'grade_level', label: 'Niveau', options: niveaux, searchable: true, required: true },
      ],
      [
        { kind: 'number', name: 'registration_fee', label: "Frais d'inscription", placeholder: '0', icon: Wallet },
        { kind: 'number', name: 'monthly_tuition_fee', label: 'Mensualité', placeholder: '0', icon: Coins },
      ],
      [
        { kind: 'number', name: 'transport_fee', label: 'Frais de transport', placeholder: '0', icon: Bus },
        { kind: 'number', name: 'canteen_fee', label: 'Frais de cantine', placeholder: '0', icon: UtensilsCrossed },
      ],
      [
        { kind: 'number', name: 'club_fee', label: 'Frais de club', placeholder: '0', icon: Trophy },
        { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Archivée' }] },
      ],
    ];
    return (
      <FormShell title={editing ? 'Modifier la grille tarifaire' : 'Nouvelle grille tarifaire'} subtitle="Frais par niveau pour une année scolaire." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? {
            name: editing.name, academic_year: String(editing.academic_year), grade_level: String(editing.grade_level),
            registration_fee: editing.registration_fee, monthly_tuition_fee: editing.monthly_tuition_fee,
            transport_fee: editing.transport_fee, canteen_fee: editing.canteen_fee, club_fee: editing.club_fee,
            is_active: String(editing.is_active),
          } : { is_active: 'true', registration_fee: '0', monthly_tuition_fee: '0', transport_fee: '0', canteen_fee: '0', club_fee: '0' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer la grille'}
          successMessage={editing ? 'Grille mise à jour.' : 'Grille créée.'}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = {
              academic_year: Number(v.academic_year), grade_level: Number(v.grade_level), name: String(v.name),
              registration_fee: String(v.registration_fee || '0'), monthly_tuition_fee: String(v.monthly_tuition_fee || '0'),
              transport_fee: String(v.transport_fee || '0'), canteen_fee: String(v.canteen_fee || '0'), club_fee: String(v.club_fee || '0'),
              is_active: v.is_active === 'true',
            };
            if (editing) await updateTuitionPlan(editing.id, body); else await createTuitionPlan(body);
          }}
        />
      </FormShell>
    );
  }

  /* ---------- detail ---------- */
  if (detail) {
    const p = detail;
    return (
      <>
        <DetailView
          title={p.name}
          subtitle={`${p.grade_level_name} · ${p.academic_year_name}`}
          onBack={() => setDetail(null)}
          avatar={{ name: p.name }}
          badge={<>
            <Pill tone="navy">{p.grade_level_name}</Pill>
            <Pill tone={p.is_active ? 'teal' : 'slate'} dot>{p.is_active ? 'Active' : 'Archivée'}</Pill>
          </>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: p })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(p)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[
            {
              title: 'Frais', fields: [
                { label: "Frais d'inscription", value: <Money value={p.registration_fee} />, icon: <Wallet size={15} /> },
                { label: 'Mensualité', value: <Money value={p.monthly_tuition_fee} />, icon: <Coins size={15} /> },
                { label: 'Transport', value: <Money value={p.transport_fee} />, icon: <Bus size={15} /> },
                { label: 'Cantine', value: <Money value={p.canteen_fee} />, icon: <UtensilsCrossed size={15} /> },
                { label: 'Club', value: <Money value={p.club_fee} />, icon: <Trophy size={15} /> },
                { label: 'Total annuel estimé', value: <Money value={annualTotal(p)} strong tone="var(--teal)" />, icon: <Layers size={15} /> },
              ],
            },
            {
              title: 'Rattachement', fields: [
                { label: 'Niveau', value: p.grade_level_name, icon: <GraduationCap size={15} /> },
                { label: 'Année scolaire', value: p.academic_year_name, icon: <CalendarDays size={15} /> },
                { label: 'Créée le', value: fmtDate(p.created_at), icon: <CalendarDays size={15} /> },
              ],
            },
          ]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer la grille" message={`Supprimer « ${confirm?.name} » ? Cette action est définitive.`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  /* ---------- list ---------- */
  const columns: Column<TuitionPlan>[] = [
    { key: 'name', header: 'Grille', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Nom de la grille…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.name}</span> },
    { key: 'niveau', header: 'Niveau', width: '1.1fr', filter: { type: 'select', key: 'grade_level', options: niveaux.map((o) => ({ value: String(o.value), label: o.label })), searchable: true }, render: (r) => <span className="t-text-2 text-[12px]">{r.grade_level_name}</span> },
    { key: 'year', header: 'Année', width: '1fr', filter: { type: 'select', key: 'academic_year', options: years.map((o) => ({ value: String(o.value), label: o.label })), searchable: true }, render: (r) => <span className="t-text-3 text-[12px]">{r.academic_year_name}</span> },
    { key: 'reg', header: 'Inscription', width: '1fr', align: 'right', headerClassName: 'pr-6', className: 'pr-6', render: (r) => <Money value={r.registration_fee} /> },
    { key: 'monthly', header: 'Mensualité', width: '1fr', align: 'right', headerClassName: 'pr-6', className: 'pr-6', sort: 'monthly_tuition_fee', filter: { type: 'numberRange', keyMin: 'min_monthly_tuition_fee', keyMax: 'max_monthly_tuition_fee' }, render: (r) => <Money value={r.monthly_tuition_fee} /> },
    { key: 'extras', header: 'Transp. / Cantine / Club', width: '1.6fr', align: 'right', render: (r) => <span className="num t-text-3 text-[11.5px]">{num(r.transport_fee)} · {num(r.canteen_fee)} · {num(r.club_fee)}</span> },
    { key: 'annual', header: 'Total annuel', width: '1.1fr', align: 'right', headerClassName: 'pr-6', className: 'pr-6', render: (r) => <Money value={annualTotal(r)} strong /> },
    { key: 'state', header: 'État', width: '0.8fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Archivée' }] }, render: (r) => <Pill tone={r.is_active ? 'teal' : 'slate'} dot>{r.is_active ? 'Active' : 'Archivée'}</Pill> },
    {
      key: 'actions', header: '', width: '110px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail" onClick={() => setDetail(r)}><Eye size={15} /></IconBtn>
          <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn>
          <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <div data-route="finance-tuition" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Grilles tarifaires</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les frais de scolarité par niveau et année scolaire.</p>
        </div>
        <AddButton label="Nouvelle grille" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Grilles" value={kpis.total} tone="navy" />
        <KpiCard label="Actives" value={kpis.active} tone="teal" />
        <KpiCard label="Niveaux couverts" value={kpis.niveauxCount} tone="role" />
        <KpiCard label="Mensualité moyenne" value={num(kpis.avgMonthly)} sub="MAD" tone="gold" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1080} emptyMessage={error ?? 'Aucune grille tarifaire.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer la grille" message={`Supprimer « ${confirm?.name} » ? Cette action est définitive.`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
