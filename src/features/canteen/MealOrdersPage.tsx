import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, UtensilsCrossed, User, Hash, CalendarDays, Wallet, Tag } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { Money, fmtDate, num, FormShell, IconBtn } from '../finance/shared';
import {
  fetchMealOrders, fetchAllMealOrders, createMealOrder, updateMealOrder, deleteMealOrder,
  fetchMealOptions, fetchStudentOptions, MEAL_ORDER_STATUSES,
  type MealOrder, type Option, type FilterParams,
} from './api';

const STATUS_TONE: Record<string, PillTone> = { PENDING: 'gold', CONFIRMED: 'navy', SERVED: 'teal', CANCELLED: 'slate' };
const STATUS_LABEL = Object.fromEntries(MEAL_ORDER_STATUSES.map((s) => [s.value, s.label]));
type MealOpt = Awaited<ReturnType<typeof fetchMealOptions>>[number];

export function MealOrdersPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [meals, setMeals] = useState<MealOpt[]>([]);
  const [students, setStudents] = useState<Option[]>([]);
  const [all, setAll] = useState<MealOrder[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: MealOrder }>('list');
  const [detail, setDetail] = useState<MealOrder | null>(null);
  const [confirm, setConfirm] = useState<MealOrder | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<MealOrder>(
    (p) => fetchMealOrders(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    fetchMealOptions().then(setMeals).catch(() => {});
    fetchStudentOptions().then(setStudents).catch(() => {});
  }, []);
  useEffect(() => { fetchAllMealOrders().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => {
    const billable = all.filter((o) => o.status === 'CONFIRMED' || o.status === 'SERVED');
    const revenue = billable.reduce((n, o) => n + Number(o.total_amount), 0);
    const meals = all.reduce((n, o) => n + (o.quantity || 0), 0);
    const pending = all.filter((o) => o.status === 'PENDING').length;
    return { total: all.length, revenue, meals, pending };
  }, [all]);

  const del = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await deleteMealOrder(confirm.id); fire('success', 'Commande supprimée.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  /* ---------- create / edit ---------- */
  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'select', name: 'meal', label: 'Repas', options: meals.map((m) => ({ value: String(m.value), label: m.label, note: `${m.price} MAD` })), searchable: true, required: true },
      { kind: 'select', name: 'student', label: 'Élève', options: students.map((s) => ({ value: String(s.value), label: s.label })), searchable: true, required: true },
      [
        { kind: 'number', name: 'quantity', label: 'Quantité', placeholder: '1', icon: Hash, required: true },
        { kind: 'select', name: 'status', label: 'Statut', options: MEAL_ORDER_STATUSES, required: true },
      ],
      {
        kind: 'custom', name: '_total', render: ({ values }) => {
          const m = meals.find((x) => String(x.value) === String(values.meal));
          const total = m ? Number(m.price) * Number(values.quantity || 0) : 0;
          return (
            <div className="flex items-center justify-between rounded-xl border t-border px-4 py-3" style={{ background: 'var(--panel)' }}>
              <span className="t-text-2 text-[12.5px]">Total estimé {m ? `(${num(m.price)} × ${num(Number(values.quantity) || 0)})` : ''}</span>
              <span className="num text-[15px] font-semibold" style={{ color: 'var(--teal)' }}>{num(total)} MAD</span>
            </div>
          );
        },
      },
    ];
    return (
      <FormShell title={editing ? 'Modifier la commande' : 'Nouvelle commande'} subtitle="Commande d’un repas pour un élève. Le total est calculé automatiquement." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? { meal: String(editing.meal), student: String(editing.student), quantity: String(editing.quantity), status: editing.status } : { quantity: '1', status: 'PENDING' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer la commande'}
          successMessage={editing ? 'Commande mise à jour.' : 'Commande créée.'}
          validate={(v) => { if (!v.meal) return 'Choisissez un repas.'; if (!v.student) return "Choisissez l'élève."; return null; }}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { meal: Number(v.meal), student: Number(v.student), quantity: Number(v.quantity || 1), status: String(v.status) };
            if (editing) await updateMealOrder(editing.id, body); else await createMealOrder(body);
          }}
        />
      </FormShell>
    );
  }

  /* ---------- detail ---------- */
  if (detail) {
    const o = detail;
    return (
      <>
        <DetailView
          title={o.student_full_name} subtitle={o.meal_name} onBack={() => setDetail(null)} avatar={{ name: o.student_full_name }}
          badge={<>
            <Pill tone="navy">{o.meal_name}</Pill>
            <Pill tone={STATUS_TONE[o.status] ?? 'slate'} dot>{STATUS_LABEL[o.status] ?? o.status}</Pill>
          </>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: o })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(o)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Commande', fields: [
            { label: 'Élève', value: o.student_full_name, icon: <User size={15} /> },
            { label: 'Repas', value: o.meal_name, icon: <UtensilsCrossed size={15} /> },
            { label: 'Date du repas', value: fmtDate(o.meal_date), icon: <CalendarDays size={15} /> },
            { label: 'Quantité', value: o.quantity, icon: <Hash size={15} /> },
            { label: 'Total', value: <Money value={o.total_amount} strong />, icon: <Wallet size={15} /> },
            { label: 'Statut', value: STATUS_LABEL[o.status] ?? o.status, icon: <Tag size={15} /> },
            { label: 'Commandé par', value: o.ordered_by_parent_full_name || '—', icon: <User size={15} /> },
            { label: 'Créée le', value: fmtDate(o.created_at), icon: <CalendarDays size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer la commande" message={`Supprimer la commande de ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  /* ---------- list ---------- */
  const columns: Column<MealOrder>[] = [
    { key: 'student', header: 'Élève', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Élève, repas…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'meal', header: 'Repas', width: '1.5fr', filter: { type: 'select', key: 'meal', options: meals.map((m) => ({ value: String(m.value), label: m.label })), searchable: true }, render: (r) => <span className="t-text-2 truncate text-[12px]">{r.meal_name}</span> },
    { key: 'date', header: 'Date', width: '1fr', filter: { type: 'dateRange', keyFrom: 'meal_date_after', keyTo: 'meal_date_before' }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.meal_date)}</span> },
    { key: 'qty', header: 'Qté', width: '0.6fr', render: (r) => <span className="num t-text-2 text-[12px]">{r.quantity}</span> },
    { key: 'total', header: 'Total', width: '1fr', sort: 'total_amount', filter: { type: 'numberRange', keyMin: 'min_total_amount', keyMax: 'max_total_amount' }, render: (r) => <Money value={r.total_amount} strong /> },
    { key: 'status', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'status', options: MEAL_ORDER_STATUSES }, render: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'slate'} dot>{STATUS_LABEL[r.status] ?? r.status}</Pill> },
    { key: 'created', header: 'Créée le', width: '1fr', sort: 'created_at', render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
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
    <div data-route="cantine-commandes" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Commandes</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les commandes de repas des élèves à la cantine.</p>
        </div>
        <AddButton label="Nouvelle commande" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Commandes" value={kpis.total} tone="navy" />
        <KpiCard label="Repas commandés" value={kpis.meals} tone="teal" />
        <KpiCard label="En attente" value={kpis.pending} tone={kpis.pending > 0 ? 'gold' : 'role'} />
        <KpiCard label="Revenu (confirmé)" value={num(kpis.revenue)} sub="MAD" tone="gold" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1120} emptyMessage={error ?? 'Aucune commande.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer la commande" message={`Supprimer la commande de ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
