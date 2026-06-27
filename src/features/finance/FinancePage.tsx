import { useEffect, useMemo, useState } from 'react';
import { Pencil, Download, Loader2, ChevronLeft, Eye, Trash2, Hash, Tag, CalendarDays, User, Receipt, Wallet, FileText, Layers } from 'lucide-react';
import { GridTable, Pill, Toast, FilterBar, KpiCard, KpiGrid, Panel, AddButton, DetailView, ConfirmDialog, Pagination as UiPagination, type Column, type PillTone, type ToastType, type FilterDef, type FilterValues, type KpiTone } from '../../components/ui';
import { Avatar } from '../../components/icons';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { FinanceFormBody, financeFormTitle, type FinanceEntity } from './FinanceForm';
import {
  fetchInvoices,
  fetchPayments,
  fetchOperationalCosts,
  downloadInvoicePdf,
  deleteInvoice,
  deletePayment,
  deleteOperationalCost,
  fetchAcademicYearOptions,
  fetchClassroomOptions,
  fetchCount,
  FINANCE_PAGE_SIZE,
  type Invoice,
  type Payment,
  type OperationalCost,
  type Paginated,
  type Option,
  type FilterParams,
  type FinanceResource,
} from './api';

export type FinanceView =
  | 'finance-payments'
  | 'finance-expenses'
  | 'finance-invoices';

/* --------------------------------- helpers -------------------------------- */

/** Finance-flavoured wrapper over the shared paginated-list hook. */
function useList<T>(fetcher: (page: number) => Promise<Paginated<T>>, deps: unknown[]) {
  return usePaginatedList<T>(fetcher, deps, {
    forbiddenMessage: 'Accès réservé à la direction / administration.',
  });
}

/** Shared pager bound to the finance page size. */
function Pagination(props: { page: number; count: number; onChange: (p: number) => void }) {
  return <UiPagination {...props} pageSize={FINANCE_PAGE_SIZE} />;
}

const humanize = (s: string) =>
  s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

const fmtDate = (s: string | null) => {
  if (!s) return '—';
  const [y, m, d] = s.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : s;
};

/** Money cell: tabular amount + small currency suffix. */
function Money({ value, currency, tone }: { value: string; currency: string; tone?: string }) {
  const n = Number(value);
  return (
    <span className="num text-[13px] font-medium" style={{ color: tone ?? 'var(--text-primary)' }}>
      {new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n)}{' '}
      <span className="t-text-3 text-[11px] font-normal">{currency}</span>
    </span>
  );
}

const INVOICE_TONE: Record<string, PillTone> = {
  PAID: 'teal', OVERDUE: 'rose', CANCELLED: 'slate', DRAFT: 'slate', SENT: 'navy',
  PARTIAL: 'gold', PARTIALLY_PAID: 'gold', PENDING: 'gold',
};
const PAYMENT_TONE: Record<string, PillTone> = {
  SUCCESS: 'teal', PENDING: 'gold', FAILED: 'rose', REFUNDED: 'slate',
};

/** Avatar + primary name with an optional muted second line. */
const NameCell = ({ name, sub }: { name: string | null; sub?: string | null }) => (
  <div className="flex min-w-0 items-center gap-3">
    <Avatar name={name || '—'} size={28} />
    <div className="min-w-0 leading-tight">
      <div className="t-text truncate text-[13px] font-medium">{name || '—'}</div>
      {sub && <div className="t-text-3 truncate text-[11px]">{sub}</div>}
    </div>
  </div>
);

/** Whole days past a due date (0 if not yet due). */
function daysLate(dueISO: string): number {
  const [y, m, d] = dueISO.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return 0;
  const due = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today.getTime() - due.getTime()) / 86_400_000));
}

/** Row edit pencil. */
const EditBtn = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    aria-label="Modifier"
    className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition"
  >
    <Pencil size={14} />
  </button>
);

/* ----------------------------- view definitions ---------------------------- */

const META: Record<FinanceView, { title: string; subtitle: string }> = {
  'finance-invoices': { title: 'Factures', subtitle: 'Registre de facturation' },
  'finance-payments': { title: 'Paiements', subtitle: 'Encaissements' },
  'finance-expenses': { title: 'Dépenses', subtitle: 'Charges opérationnelles' },
};

const ENTITY: Record<FinanceView, FinanceEntity> = {
  'finance-invoices': 'invoice',
  'finance-payments': 'payment',
  'finance-expenses': 'cost',
};
const ADD_LABEL: Record<FinanceEntity, string> = {
  cost: 'Nouvelle dépense',
  payment: 'Nouveau paiement',
  invoice: 'Nouvelle facture',
};

/* ------------------------------- KPI cards -------------------------------- */
const MONTH_START = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
})();

interface KpiSpec { label: string; resource: FinanceResource; params?: FilterParams; tone?: KpiTone }

const KPI_SPECS: Record<FinanceView, KpiSpec[]> = {
  'finance-invoices': [
    { label: 'Total factures', resource: 'invoices' },
    { label: 'Impayées', resource: 'invoices', params: { status: 'OVERDUE' }, tone: 'rose' },
    { label: 'Payées', resource: 'invoices', params: { status: 'PAID' }, tone: 'teal' },
    { label: 'Brouillons', resource: 'invoices', params: { status: 'DRAFT' }, tone: 'gold' },
  ],
  'finance-payments': [
    { label: 'Total paiements', resource: 'payments' },
    { label: 'Réussis', resource: 'payments', params: { status: 'SUCCESS' }, tone: 'teal' },
    { label: 'En attente', resource: 'payments', params: { status: 'PENDING' }, tone: 'gold' },
    { label: 'Échoués', resource: 'payments', params: { status: 'FAILED' }, tone: 'rose' },
  ],
  'finance-expenses': [
    { label: 'Total dépenses', resource: 'operational-costs' },
    { label: 'Ce mois', resource: 'operational-costs', params: { incurred_on_after: MONTH_START }, tone: 'role' },
    { label: 'Personnel', resource: 'operational-costs', params: { category: 'STAFF' } },
    { label: 'Transport', resource: 'operational-costs', params: { category: 'TRANSPORT' } },
  ],
};

function FinanceKpis({ view, reloadKey }: { view: FinanceView; reloadKey: number }) {
  const specs = KPI_SPECS[view];
  const [counts, setCounts] = useState<(number | null)[]>(() => specs.map(() => null));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCounts(specs.map(() => null));
    Promise.all(specs.map((s) => fetchCount(s.resource, s.params).catch(() => null))).then((res) => {
      if (!active) return;
      setCounts(res);
      setLoading(false);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, reloadKey]);

  return (
    <KpiGrid>
      {specs.map((s, i) => (
        <KpiCard key={s.label} label={s.label} value={counts[i] ?? '—'} tone={s.tone} loading={loading} />
      ))}
    </KpiGrid>
  );
}

export function FinancePage({ view }: { view: FinanceView }) {
  const { user } = useAuth();
  const currency = user?.school?.currency ?? 'MAD';
  const meta = META[view];
  const entity = ENTITY[view];

  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState<{ mode: 'create' | 'edit'; row?: Invoice | Payment | OperationalCost } | null>(null);
  const [detail, setDetail] = useState<Invoice | null>(null);
  const [confirmRow, setConfirmRow] = useState<Invoice | null>(null);
  const [pDetail, setPDetail] = useState<Payment | null>(null);
  const [pConfirm, setPConfirm] = useState<Payment | null>(null);
  const [eDetail, setEDetail] = useState<OperationalCost | null>(null);
  const [eConfirm, setEConfirm] = useState<OperationalCost | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  // Switching subsection should always land on its list, never a leftover form/detail.
  useEffect(() => { setForm(null); setDetail(null); setConfirmRow(null); setPDetail(null); setPConfirm(null); setEDetail(null); setEConfirm(null); }, [view]);

  const onEdit = (row: Invoice | Payment | OperationalCost) => { setDetail(null); setForm({ mode: 'edit', row }); };
  const closeForm = () => setForm(null);
  const onSaved = () => { setForm(null); setReloadKey((k) => k + 1); };
  const addLabel = ADD_LABEL[entity];

  const doDelete = async () => {
    if (!confirmRow) return;
    setBusy(true);
    try {
      await deleteInvoice(confirmRow.id);
      fire('success', 'Facture supprimée.');
      setConfirmRow(null);
      setDetail(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      fire('error', err instanceof ApiError ? err.firstMessage : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const deleteDialog = (
    <ConfirmDialog
      open={!!confirmRow}
      title="Supprimer la facture"
      tone="danger"
      confirmLabel="Supprimer"
      loading={busy}
      onCancel={() => setConfirmRow(null)}
      onConfirm={doDelete}
      message={confirmRow && (
        <>Supprimer la facture <span className="t-text font-semibold">{confirmRow.reference}</span> de <span className="t-text font-semibold">{confirmRow.student_full_name}</span> ? Cette action est irréversible.</>
      )}
    />
  );
  const doDeletePayment = async () => {
    if (!pConfirm) return;
    setBusy(true);
    try {
      await deletePayment(pConfirm.id);
      fire('success', 'Paiement supprimé.');
      setPConfirm(null);
      setPDetail(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      fire('error', err instanceof ApiError ? err.firstMessage : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const paymentDeleteDialog = (
    <ConfirmDialog
      open={!!pConfirm}
      title="Supprimer le paiement"
      tone="danger"
      confirmLabel="Supprimer"
      loading={busy}
      onCancel={() => setPConfirm(null)}
      onConfirm={doDeletePayment}
      message={pConfirm && (
        <>Supprimer ce paiement de <span className="t-text font-semibold">{new Intl.NumberFormat('fr-FR').format(Number(pConfirm.amount))} {currency}</span> sur la facture <span className="t-text font-semibold">{pConfirm.invoice_reference}</span> ? Cette action est irréversible.</>
      )}
    />
  );
  const toastSlot = (
    <div className="fixed top-4 right-4 z-[200]">
      {toast && <Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}
    </div>
  );

  // Invoice detail page — replaces the list entirely (consistent with the form page).
  if (detail) {
    return (
      <>
        <InvoiceDetail
          invoice={detail} currency={currency}
          onBack={() => setDetail(null)}
          onEdit={() => onEdit(detail)}
          onDelete={() => setConfirmRow(detail)}
        />
        {deleteDialog}
        {toastSlot}
      </>
    );
  }

  const doDeleteExpense = async () => {
    if (!eConfirm) return;
    setBusy(true);
    try {
      await deleteOperationalCost(eConfirm.id);
      fire('success', 'Dépense supprimée.');
      setEConfirm(null);
      setEDetail(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      fire('error', err instanceof ApiError ? err.firstMessage : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const expenseDeleteDialog = (
    <ConfirmDialog
      open={!!eConfirm}
      title="Supprimer la dépense"
      tone="danger"
      confirmLabel="Supprimer"
      loading={busy}
      onCancel={() => setEConfirm(null)}
      onConfirm={doDeleteExpense}
      message={eConfirm && (
        <>Supprimer la dépense <span className="t-text font-semibold">{eConfirm.description}</span> de <span className="t-text font-semibold">{new Intl.NumberFormat('fr-FR').format(Number(eConfirm.amount))} {currency}</span> ? Cette action est irréversible.</>
      )}
    />
  );

  // Payment detail page — replaces the list entirely.
  if (pDetail) {
    return (
      <>
        <PaymentDetail
          payment={pDetail} currency={currency}
          onBack={() => setPDetail(null)}
          onEdit={() => { setPDetail(null); onEdit(pDetail); }}
          onDelete={() => setPConfirm(pDetail)}
        />
        {paymentDeleteDialog}
        {toastSlot}
      </>
    );
  }

  // Expense detail page — replaces the list entirely.
  if (eDetail) {
    return (
      <>
        <ExpenseDetail
          expense={eDetail} currency={currency}
          onBack={() => setEDetail(null)}
          onEdit={() => { setEDetail(null); onEdit(eDetail); }}
          onDelete={() => setEConfirm(eDetail)}
        />
        {expenseDeleteDialog}
        {toastSlot}
      </>
    );
  }

  // Form page (same layout as the profile edit page) — replaces the table while open.
  if (form) {
    return (
      <div data-route={`${view}-form`} className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
        <section className="flex items-center gap-3 pt-6 pb-6">
          <button
            type="button"
            onClick={closeForm}
            className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl transition"
            aria-label="Retour"
          >
            <ChevronLeft size={18} />
          </button>
          <h1 className="t-text text-[22px] font-semibold">{financeFormTitle(entity, form.mode)}</h1>
        </section>

        <Panel className="mx-auto max-w-2xl">
          <FinanceFormBody entity={entity} mode={form.mode} initial={form.row} onCancel={closeForm} onSaved={onSaved} />
        </Panel>
      </div>
    );
  }

  return (
    <div data-route={view} className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">{meta.title}</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">{meta.subtitle}</p>
        </div>
        <AddButton label={addLabel} onClick={() => setForm({ mode: 'create' })} />
      </section>

      <FinanceKpis view={view} reloadKey={reloadKey} />

      {view === 'finance-invoices' && <InvoicesTable currency={currency} reloadKey={reloadKey} onEdit={onEdit} onDetail={setDetail} onDeleteRequest={setConfirmRow} />}
      {view === 'finance-payments' && <PaymentsTable currency={currency} reloadKey={reloadKey} onEdit={onEdit} onDetail={setPDetail} onDeleteRequest={setPConfirm} />}
      {view === 'finance-expenses' && <ExpensesTable currency={currency} reloadKey={reloadKey} onEdit={onEdit} onDetail={setEDetail} onDeleteRequest={setEConfirm} />}
      {deleteDialog}
      {paymentDeleteDialog}
      {expenseDeleteDialog}
      {toastSlot}
    </div>
  );
}

interface TableProps<T> {
  currency: string;
  reloadKey: number;
  onEdit: (row: T) => void;
}

/* -------------------------------- tables ---------------------------------- */

/* --------------------------- filter definitions --------------------------- */
const INVOICE_STATUS_OPTS = [
  { value: 'DRAFT', label: 'Brouillon' }, { value: 'SENT', label: 'Envoyée' },
  { value: 'PARTIALLY_PAID', label: 'Partiellement payée' }, { value: 'PAID', label: 'Payée' },
  { value: 'OVERDUE', label: 'En retard' }, { value: 'CANCELLED', label: 'Annulée' },
];
const INVOICE_TYPE_OPTS = [
  { value: 'REGISTRATION', label: 'Inscription' }, { value: 'TUITION', label: 'Scolarité' },
  { value: 'TRANSPORT', label: 'Transport' }, { value: 'CANTEEN', label: 'Cantine' },
  { value: 'EVENT', label: 'Événement' }, { value: 'CLUB', label: 'Club' }, { value: 'OTHER', label: 'Autre' },
];
const PAYMENT_STATUS_OPTS = [
  { value: 'SUCCESS', label: 'Réussi' }, { value: 'PENDING', label: 'En attente' },
  { value: 'FAILED', label: 'Échoué' }, { value: 'REFUNDED', label: 'Remboursé' },
];
const PAYMENT_METHOD_OPTS = [
  { value: 'CASH', label: 'Espèces' }, { value: 'CARD', label: 'Carte' },
  { value: 'BANK_TRANSFER', label: 'Virement' }, { value: 'FATOURATI', label: 'Fatourati' },
  { value: 'CMI', label: 'CMI' }, { value: 'TASHILAT', label: 'Tashilat' },
];
const COST_CATEGORY_OPTS = [
  { value: 'STAFF', label: 'Personnel' }, { value: 'TRANSPORT', label: 'Transport' },
  { value: 'CANTEEN', label: 'Cantine' }, { value: 'FACILITY', label: 'Bâtiment' },
  { value: 'MARKETING', label: 'Marketing' }, { value: 'OTHER', label: 'Autre' },
];

/** Resolve an enum code to its French label (falls back to a humanized code). */
const labelOf = (opts: { value: string; label: string }[], v: string) =>
  opts.find((o) => o.value === v)?.label ?? humanize(v);

/** Lazily load FK option lists (academic years, classrooms) for the filters. */
function useOptions(loader: () => Promise<Option[]>) {
  const [opts, setOpts] = useState<Option[]>([]);
  useEffect(() => { loader().then(setOpts).catch(() => {}); /* eslint-disable-line */ }, []);
  return opts;
}

// Only Année scolaire stays in the slim bar (no column for it); the rest are column filters.
const buildCostFilters = (years: Option[]): FilterDef[] => [
  { type: 'select', key: 'academic_year', label: 'Année scolaire', options: years, primary: true },
];

function PaymentsTable({ currency, reloadKey, onEdit, onDetail, onDeleteRequest }: TableProps<Payment> & { onDetail: (r: Payment) => void; onDeleteRequest: (r: Payment) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const { data, count, page, setPage, loading, error } = useList<Payment>(
    (p) => fetchPayments(p, filters),
    [reloadKey, filters],
  );
  const columns: Column<Payment>[] = [
    { key: 'student', header: 'Élève', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Référence, transaction…' }, render: (r) => <NameCell name={r.invoice_student_full_name} sub={r.invoice_reference} /> },
    {
      key: 'method', header: 'Méthode', width: '1.2fr', filter: { type: 'select', key: 'method', options: PAYMENT_METHOD_OPTS },
      render: (r) => (
        <div className="min-w-0 leading-tight">
          <Pill tone="navy">{labelOf(PAYMENT_METHOD_OPTS, r.method)}</Pill>
          {r.transaction_reference && <div className="t-text-3 num mt-1 truncate text-[10.5px]">{r.transaction_reference}</div>}
        </div>
      ),
    },
    { key: 'status', header: 'Statut', width: '1fr', sort: 'status', filter: { type: 'select', key: 'status', options: PAYMENT_STATUS_OPTS }, render: (r) => <Pill tone={PAYMENT_TONE[r.status] ?? 'slate'} dot>{labelOf(PAYMENT_STATUS_OPTS, r.status)}</Pill> },
    { key: 'received_by', header: 'Encaissé par', width: '1.2fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.received_by_full_name || '—'}</span> },
    { key: 'paid_at', header: 'Date', width: '1fr', sort: 'paid_at', filter: { type: 'dateRange', keyFrom: 'paid_at_after', keyTo: 'paid_at_before', datetime: true }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.paid_at ?? r.created_at)}</span> },
    { key: 'created_at', header: 'Créé le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
    {
      key: 'amount', header: 'Montant', width: '1fr', align: 'right', className: 'pr-5', headerClassName: 'pr-5', sort: 'amount', filter: { type: 'numberRange', keyMin: 'min_amount', keyMax: 'max_amount' },
      render: (r) => <Money value={r.amount} currency={currency} tone={r.status === 'SUCCESS' ? 'var(--teal)' : 'var(--text-muted)'} />,
    },
    {
      key: 'actions', header: '', width: '110px', align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail" onClick={() => onDetail(r)}><Eye size={15} /></IconBtn>
          <EditBtn onClick={() => onEdit(r)} />
          <IconBtn title="Supprimer" danger onClick={() => onDeleteRequest(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];
  return (
    <>
      <GridTable
        loading={loading}
        data={data}
        rowKey={(r) => r.id}
        columns={columns}
        filters={filters}
        onFiltersChange={setFilters}
        minWidth={1000}
        emptyMessage={error ?? 'Aucun paiement enregistré.'}
      />
      <Pagination page={page} count={count} onChange={setPage} />
    </>
  );
}

function ExpensesTable({ currency, reloadKey, onEdit, onDetail, onDeleteRequest }: TableProps<OperationalCost> & { onDetail: (r: OperationalCost) => void; onDeleteRequest: (r: OperationalCost) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const years = useOptions(fetchAcademicYearOptions);
  const classes = useOptions(fetchClassroomOptions);
  const filterDefs = useMemo(() => buildCostFilters(years), [years]);
  const { data, count, page, setPage, loading, error } = useList<OperationalCost>(
    (p) => fetchOperationalCosts(p, filters),
    [reloadKey, filters],
  );
  const columns: Column<OperationalCost>[] = [
    {
      key: 'description', header: 'Description', width: '2.2fr', filter: { type: 'search', key: 'search', placeholder: 'Description, classe…' },
      render: (r) => (
        <div className="min-w-0 leading-tight">
          <div className="t-text truncate text-[13px] font-medium">{r.description || '—'}</div>
          {r.academic_year_name && <div className="t-text-3 truncate text-[11px]">{r.academic_year_name}</div>}
        </div>
      ),
    },
    { key: 'category', header: 'Catégorie', width: '1fr', filter: { type: 'select', key: 'category', options: COST_CATEGORY_OPTS }, render: (r) => <Pill tone="gold">{labelOf(COST_CATEGORY_OPTS, r.category)}</Pill> },
    { key: 'classroom', header: 'Affectation', width: '1.1fr', filter: { type: 'select', key: 'classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (r) => <span className="t-text-2 truncate text-[12px]">{r.classroom_name || 'Général'}</span> },
    { key: 'incurred_on', header: 'Date', width: '1fr', sort: 'incurred_on', filter: { type: 'dateRange', keyFrom: 'incurred_on_after', keyTo: 'incurred_on_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.incurred_on)}</span> },
    { key: 'created_at', header: 'Créée le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at ?? null)}</span> },
    { key: 'amount', header: 'Montant', width: '1fr', align: 'right', className: 'pr-5', headerClassName: 'pr-5', sort: 'amount', filter: { type: 'numberRange', keyMin: 'min_amount', keyMax: 'max_amount' }, render: (r) => <Money value={r.amount} currency={currency} /> },
    {
      key: 'actions', header: '', width: '110px', align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail" onClick={() => onDetail(r)}><Eye size={15} /></IconBtn>
          <EditBtn onClick={() => onEdit(r)} />
          <IconBtn title="Supprimer" danger onClick={() => onDeleteRequest(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];
  return (
    <>
      <FilterBar filters={filterDefs} value={filters} onChange={setFilters} />
      <GridTable
        loading={loading}
        data={data}
        rowKey={(r) => r.id}
        columns={columns}
        filters={filters}
        onFiltersChange={setFilters}
        minWidth={940}
        emptyMessage={error ?? 'Aucune dépense enregistrée.'}
      />
      <Pagination page={page} count={count} onChange={setPage} />
    </>
  );
}

function InvoicesTable({ currency, reloadKey, onEdit, onDetail, onDeleteRequest }: TableProps<Invoice> & { onDetail: (r: Invoice) => void; onDeleteRequest: (r: Invoice) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const years = useOptions(fetchAcademicYearOptions);
  const { data, count, page, setPage, loading, error } = useList<Invoice>(
    (p) => fetchInvoices(p, filters),
    [reloadKey, filters],
  );

  const [pdfId, setPdfId] = useState<number | null>(null);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const downloadPdf = async (r: Invoice) => {
    setPdfId(r.id);
    try {
      await downloadInvoicePdf(r.id, r.reference);
    } catch (err) {
      const msg = err instanceof ApiError && err.status === 202
        ? 'PDF en cours de génération — réessayez dans un instant.'
        : 'Téléchargement du PDF impossible.';
      setToast({ type: err instanceof ApiError && err.status === 202 ? 'warning' : 'error', msg, key: Date.now() });
    } finally {
      setPdfId(null);
    }
  };

  const columns: Column<Invoice>[] = [
    { key: 'student', header: 'Famille', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Référence, élève, parent…' }, render: (r) => <NameCell name={r.student_full_name} sub={r.parent_full_name} /> },
    {
      key: 'reference', header: 'Facture', width: '1.3fr', filter: { type: 'select', key: 'invoice_type', options: INVOICE_TYPE_OPTS },
      render: (r) => (
        <div className="min-w-0 leading-tight">
          <div className="num t-text truncate text-[12.5px] font-medium">{r.reference}</div>
          <div className="t-text-3 mt-0.5 truncate text-[11px]">{labelOf(INVOICE_TYPE_OPTS, r.invoice_type)}</div>
        </div>
      ),
    },
    { key: 'issue_date', header: 'Émise', width: '0.9fr', sort: 'issue_date', filter: { type: 'dateRange', keyFrom: 'issue_date_after', keyTo: 'issue_date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.issue_date)}</span> },
    {
      key: 'due_date', header: 'Échéance', width: '1.05fr', sort: 'due_date', filter: { type: 'dateRange', keyFrom: 'due_date_after', keyTo: 'due_date_before' },
      render: (r) => {
        const late = r.status === 'OVERDUE' ? daysLate(r.due_date) : 0;
        return (
          <span className="num text-[12px]" style={{ color: late ? 'var(--rose)' : 'var(--text-secondary)' }}>
            {fmtDate(r.due_date)}
            {late ? <span className="font-semibold"> · {late}j</span> : ''}
          </span>
        );
      },
    },
    { key: 'created_at', header: 'Créée le', width: '0.95fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at ?? null)}</span> },
    { key: 'academic_year', header: 'Année', width: '0.95fr', filter: { type: 'select', key: 'academic_year', options: years.map((y) => ({ value: String(y.value), label: y.label })), searchable: true }, render: (r) => <span className="t-text-3 text-[12px]">{r.academic_year_name || '—'}</span> },
    { key: 'status', header: 'Statut', width: '1.1fr', sort: 'status', filter: { type: 'select', key: 'status', options: INVOICE_STATUS_OPTS }, render: (r) => <Pill tone={INVOICE_TONE[r.status] ?? 'slate'} dot>{labelOf(INVOICE_STATUS_OPTS, r.status)}</Pill> },
    { key: 'subtotal', header: 'Sous-total', width: '1fr', align: 'right', sort: 'subtotal', render: (r) => <Money value={r.subtotal ?? r.total_amount} currency={currency} /> },
    {
      key: 'discount', header: 'Remise', width: '0.9fr', align: 'right', filter: { type: 'numberRange', keyMin: 'min_discount_amount', keyMax: 'max_discount_amount' },
      render: (r) => (Number(r.discount_amount ?? 0) > 0
        ? <span className="num text-[12px]" style={{ color: 'var(--rose)' }}>− <Money value={r.discount_amount ?? '0'} currency={currency} tone="var(--rose)" /></span>
        : <Money value="0" currency={currency} tone="var(--text-muted)" />),
    },
    { key: 'total_amount', header: 'Total', width: '1fr', align: 'right', className: 'pr-5', headerClassName: 'pr-5', sort: 'total_amount', filter: { type: 'numberRange', keyMin: 'min_total_amount', keyMax: 'max_total_amount' }, render: (r) => <span className="font-semibold"><Money value={r.total_amount} currency={currency} /></span> },
    {
      key: 'actions', header: '', width: '150px', align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); downloadPdf(r); }}
            disabled={pdfId === r.id}
            aria-label="Télécharger le PDF"
            title="Télécharger le PDF"
            className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition disabled:opacity-60"
          >
            {pdfId === r.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          </button>
          <IconBtn title="Détail" onClick={() => onDetail(r)}><Eye size={15} /></IconBtn>
          <EditBtn onClick={() => onEdit(r)} />
          <IconBtn title="Supprimer" danger onClick={() => onDeleteRequest(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <>
      <GridTable
        loading={loading}
        data={data}
        rowKey={(r) => r.id}
        columns={columns}
        filters={filters}
        onFiltersChange={setFilters}
        minWidth={1320}
        emptyMessage={error ?? 'Aucune facture.'}
      />
      <Pagination page={page} count={count} onChange={setPage} />
      <div className="fixed top-4 right-4 z-[200]">
        {toast && <Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}
      </div>
    </>
  );
}

/** Small icon action button for the finance tables. */
function IconBtn({ title, onClick, danger, children }: { title: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button" title={title}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition"
      style={danger ? { color: 'var(--rose)' } : undefined}
    >
      {children}
    </button>
  );
}

/** Full-page invoice detail (reuses the branded DetailView). */
function InvoiceDetail({ invoice: r, currency, onBack, onEdit, onDelete }: { invoice: Invoice; currency: string; onBack: () => void; onEdit: () => void; onDelete: () => void }) {
  const money = (v?: string) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(v ?? 0))} ${currency}`;
  const paid = (Number(r.total_amount) - Number(r.balance_due)).toFixed(2);
  const lines = r.lines ?? [];
  return (
    <DetailView
      title={r.reference}
      subtitle={`${r.student_full_name}${r.parent_full_name ? ` · ${r.parent_full_name}` : ''}`}
      onBack={onBack}
      avatar={{ name: r.student_full_name || r.reference }}
      badge={<>
        <Pill tone={INVOICE_TONE[r.status] ?? 'slate'} dot>{labelOf(INVOICE_STATUS_OPTS, r.status)}</Pill>
        <Pill tone="navy">{labelOf(INVOICE_TYPE_OPTS, r.invoice_type)}</Pill>
      </>}
      actions={<>
        <button type="button" onClick={onEdit} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
        <button type="button" onClick={onDelete} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
      </>}
      sections={[
        {
          title: 'Facture',
          fields: [
            { label: 'Référence', value: r.reference, icon: <Hash size={15} /> },
            { label: 'Type', value: labelOf(INVOICE_TYPE_OPTS, r.invoice_type), icon: <Tag size={15} /> },
            { label: 'Statut', value: labelOf(INVOICE_STATUS_OPTS, r.status), icon: <Receipt size={15} /> },
            { label: 'Année scolaire', value: r.academic_year_name || '—', icon: <Layers size={15} /> },
            { label: 'Plan de scolarité', value: r.tuition_plan_name || '—', icon: <FileText size={15} /> },
          ],
        },
        {
          title: 'Montants',
          fields: [
            { label: 'Sous-total', value: money(r.subtotal), icon: <Wallet size={15} /> },
            { label: 'Remise', value: money(r.discount_amount), icon: <Wallet size={15} /> },
            { label: 'Total', value: money(r.total_amount), icon: <Wallet size={15} /> },
            { label: 'Payé', value: money(paid), icon: <Wallet size={15} /> },
            { label: 'Solde dû', value: money(r.balance_due), icon: <Wallet size={15} /> },
          ],
        },
        {
          title: 'Échéancier',
          fields: [
            { label: 'Émise le', value: fmtDate(r.issue_date), icon: <CalendarDays size={15} /> },
            { label: 'Échéance', value: fmtDate(r.due_date), icon: <CalendarDays size={15} /> },
            { label: 'Élève', value: r.student_full_name, icon: <User size={15} /> },
            { label: 'Parent (facturation)', value: r.parent_full_name || '—', icon: <User size={15} /> },
          ],
        },
        {
          title: 'Lignes',
          fields: lines.length
            ? lines.map((l, i) => ({
                label: l.description || `Ligne ${i + 1}`,
                value: `${l.quantity} × ${money(l.unit_price)}${l.line_total ? ` = ${money(l.line_total)}` : ''}`,
                icon: <Receipt size={15} />,
              }))
            : [{ label: 'Lignes', value: 'Aucune ligne.', icon: <Receipt size={15} /> }],
        },
        {
          title: 'Notes',
          fields: [{ label: 'Notes', value: r.notes?.trim() || 'Aucune note.', icon: <FileText size={15} /> }],
        },
      ]}
    />
  );
}

/** Full-page payment detail (reuses the branded DetailView). */
function PaymentDetail({ payment: r, currency, onBack, onEdit, onDelete }: { payment: Payment; currency: string; onBack: () => void; onEdit: () => void; onDelete: () => void }) {
  const money = (v?: string) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(v ?? 0))} ${currency}`;
  return (
    <DetailView
      title={money(r.amount)}
      subtitle={`${r.invoice_student_full_name ?? '—'} · ${r.invoice_reference}`}
      onBack={onBack}
      avatar={{ name: r.invoice_student_full_name || r.invoice_reference }}
      badge={<>
        <Pill tone={PAYMENT_TONE[r.status] ?? 'slate'} dot>{labelOf(PAYMENT_STATUS_OPTS, r.status)}</Pill>
        <Pill tone="navy">{labelOf(PAYMENT_METHOD_OPTS, r.method)}</Pill>
      </>}
      actions={<>
        <button type="button" onClick={onEdit} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
        <button type="button" onClick={onDelete} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
      </>}
      sections={[
        {
          title: 'Paiement',
          fields: [
            { label: 'Montant', value: money(r.amount), icon: <Wallet size={15} /> },
            { label: 'Méthode', value: labelOf(PAYMENT_METHOD_OPTS, r.method), icon: <Wallet size={15} /> },
            { label: 'Statut', value: labelOf(PAYMENT_STATUS_OPTS, r.status), icon: <Receipt size={15} /> },
            { label: 'Réf. transaction', value: r.transaction_reference || '—', icon: <Hash size={15} /> },
          ],
        },
        {
          title: 'Rattachement',
          fields: [
            { label: 'Facture', value: r.invoice_reference, icon: <FileText size={15} /> },
            { label: 'Élève', value: r.invoice_student_full_name || '—', icon: <User size={15} /> },
            { label: 'Encaissé par', value: r.received_by_full_name || '—', icon: <User size={15} /> },
            { label: 'Date de paiement', value: fmtDate(r.paid_at ?? r.created_at), icon: <CalendarDays size={15} /> },
          ],
        },
        {
          title: 'Notes',
          fields: [{ label: 'Notes', value: r.notes?.trim() || 'Aucune note.', icon: <FileText size={15} /> }],
        },
      ]}
    />
  );
}

/** Full-page expense (dépense) detail. */
function ExpenseDetail({ expense: r, currency, onBack, onEdit, onDelete }: { expense: OperationalCost; currency: string; onBack: () => void; onEdit: () => void; onDelete: () => void }) {
  const money = (v?: string) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(v ?? 0))} ${currency}`;
  return (
    <DetailView
      title={r.description || 'Dépense'}
      subtitle={`${labelOf(COST_CATEGORY_OPTS, r.category)} · ${money(r.amount)}`}
      onBack={onBack}
      avatar={{ name: r.description || 'Dépense' }}
      badge={<Pill tone="gold">{labelOf(COST_CATEGORY_OPTS, r.category)}</Pill>}
      actions={<>
        <button type="button" onClick={onEdit} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
        <button type="button" onClick={onDelete} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
      </>}
      sections={[
        {
          title: 'Dépense',
          fields: [
            { label: 'Description', value: r.description || '—', icon: <FileText size={15} /> },
            { label: 'Catégorie', value: labelOf(COST_CATEGORY_OPTS, r.category), icon: <Tag size={15} /> },
            { label: 'Montant', value: money(r.amount), icon: <Wallet size={15} /> },
            { label: 'Date', value: fmtDate(r.incurred_on), icon: <CalendarDays size={15} /> },
          ],
        },
        {
          title: 'Affectation',
          fields: [
            { label: 'Année scolaire', value: r.academic_year_name || '—', icon: <Layers size={15} /> },
            { label: 'Classe', value: r.classroom_name || 'Général', icon: <FileText size={15} /> },
          ],
        },
      ]}
    />
  );
}
