import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, Wallet, Percent, Tag, FileText, Building2, Hash, CalendarDays, Receipt } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type ToastType, type EntityRow,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { Money, fmtDate, num, FormShell, IconBtn } from './shared';
import { useAuth } from '../../store/uiStore';
import {
  fetchExpenses, fetchAllExpenses, createExpense, updateExpense, deleteExpense,
  fetchAcademicYearOptions, fetchTaxConfig, EXPENSE_CATEGORIES,
  type Expense, type Option, type FilterParams,
} from './api';

const CAT_LABEL = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.value, c.label]));

export function ExpensesAccountingPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const { user } = useAuth();
  const [years, setYears] = useState<Option[]>([]);
  const [all, setAll] = useState<Expense[]>([]);
  const [defaultTva, setDefaultTva] = useState('20');
  const [mode, setMode] = useState<'list' | 'create' | { edit: Expense }>('list');
  const [detail, setDetail] = useState<Expense | null>(null);
  const [confirm, setConfirm] = useState<Expense | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Expense>(
    (p) => fetchExpenses(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    fetchAcademicYearOptions().then(setYears).catch(() => {});
    const sid = user?.school?.id;
    if (sid) fetchTaxConfig(sid).then((c) => { if (c.tva_rate && !c.is_tva_exempt) setDefaultTva(c.tva_rate); }).catch(() => {});
  }, [user?.school?.id]);
  useEffect(() => { fetchAllExpenses().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => {
    const ttc = all.reduce((n, e) => n + Number(e.amount_ttc), 0);
    const tva = all.reduce((n, e) => n + Number(e.tva_amount), 0);
    const unpaid = all.filter((e) => !e.is_paid);
    const unpaidTtc = unpaid.reduce((n, e) => n + Number(e.amount_ttc), 0);
    return { ttc, tva, unpaidCount: unpaid.length, unpaidTtc };
  }, [all]);

  const del = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await deleteExpense(confirm.id); fire('success', 'Dépense supprimée.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  /* ---------- create / edit ---------- */
  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      [
        { kind: 'select', name: 'category', label: 'Catégorie', options: EXPENSE_CATEGORIES, searchable: true, required: true },
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, placeholder: 'Optionnel…' },
      ],
      { kind: 'text', name: 'description', label: 'Description', placeholder: 'Loyer du local — Juin 2026', icon: FileText, required: true },
      [
        { kind: 'text', name: 'vendor_name', label: 'Fournisseur', placeholder: 'Optionnel', icon: Building2 },
        { kind: 'text', name: 'invoice_reference', label: 'Réf. facture', placeholder: 'Optionnel', icon: Hash },
      ],
      [
        { kind: 'number', name: 'amount_ht', label: 'Montant HT', placeholder: '0', icon: Wallet, required: true },
        { kind: 'number', name: 'tva_rate', label: 'Taux TVA (%)', placeholder: '20', icon: Percent },
      ],
      {
        kind: 'custom', name: '_ttc', render: ({ values }) => {
          const ht = Number(values.amount_ht || 0); const rate = Number(values.tva_rate || 0);
          const tva = ht * rate / 100; const ttc = ht + tva;
          return (
            <div className="grid grid-cols-3 gap-2 rounded-xl border t-border px-4 py-3" style={{ background: 'var(--panel)' }}>
              <div><div className="t-text-3 text-[11px]">Montant HT</div><div className="num t-text mt-0.5 text-[13px] font-medium">{num(ht)} MAD</div></div>
              <div><div className="t-text-3 text-[11px]">TVA</div><div className="num mt-0.5 text-[13px] font-medium" style={{ color: 'var(--gold)' }}>{num(tva)} MAD</div></div>
              <div><div className="t-text-3 text-[11px]">Total TTC</div><div className="num mt-0.5 text-[13px] font-semibold" style={{ color: 'var(--teal)' }}>{num(ttc)} MAD</div></div>
            </div>
          );
        },
      },
      [
        { kind: 'date', name: 'expense_date', label: 'Date de la dépense', required: true },
        { kind: 'date', name: 'payment_date', label: 'Date de paiement' },
      ],
      { kind: 'select', name: 'is_paid', label: 'Statut', options: [{ value: 'false', label: 'Impayée' }, { value: 'true', label: 'Payée' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier la dépense' : 'Nouvelle dépense'} subtitle="Le TTC est calculé automatiquement à partir du HT et de la TVA." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? {
            category: editing.category, academic_year: editing.academic_year ? String(editing.academic_year) : '',
            description: editing.description, vendor_name: editing.vendor_name, invoice_reference: editing.invoice_reference,
            amount_ht: editing.amount_ht, tva_rate: editing.tva_rate, expense_date: editing.expense_date,
            payment_date: editing.payment_date ?? '', is_paid: String(editing.is_paid),
          } : { tva_rate: defaultTva, is_paid: 'false' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer la dépense'}
          successMessage={editing ? 'Dépense mise à jour.' : 'Dépense créée.'}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = {
              category: String(v.category), description: String(v.description),
              vendor_name: String(v.vendor_name || ''), invoice_reference: String(v.invoice_reference || ''),
              amount_ht: String(v.amount_ht || '0'), tva_rate: String(v.tva_rate || '0'),
              expense_date: String(v.expense_date), payment_date: v.payment_date ? String(v.payment_date) : null,
              is_paid: v.is_paid === 'true', ...(v.academic_year ? { academic_year: Number(v.academic_year) } : { academic_year: null }),
            };
            if (editing) await updateExpense(editing.id, body); else await createExpense(body);
          }}
        />
      </FormShell>
    );
  }

  /* ---------- detail ---------- */
  if (detail) {
    const e = detail;
    return (
      <>
        <DetailView
          title={e.description}
          subtitle={CAT_LABEL[e.category] ?? e.category}
          onBack={() => setDetail(null)}
          avatar={{ name: e.vendor_name || e.description }}
          badge={<>
            <Pill tone="navy">{CAT_LABEL[e.category] ?? e.category}</Pill>
            <Pill tone={e.is_paid ? 'teal' : 'rose'} dot>{e.is_paid ? 'Payée' : 'Impayée'}</Pill>
          </>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: e })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(e)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[
            {
              title: 'Montants', fields: [
                { label: 'Montant HT', value: <Money value={e.amount_ht} />, icon: <Wallet size={15} /> },
                { label: `TVA (${num(e.tva_rate)} %)`, value: <Money value={e.tva_amount} tone="var(--gold)" />, icon: <Percent size={15} /> },
                { label: 'Total TTC', value: <Money value={e.amount_ttc} strong tone="var(--teal)" />, icon: <Receipt size={15} /> },
              ],
            },
            {
              title: 'Détails', fields: [
                { label: 'Catégorie', value: CAT_LABEL[e.category] ?? e.category, icon: <Tag size={15} /> },
                { label: 'Fournisseur', value: e.vendor_name || '—', icon: <Building2 size={15} /> },
                { label: 'Réf. facture', value: e.invoice_reference || '—', icon: <Hash size={15} /> },
                { label: 'Date de la dépense', value: fmtDate(e.expense_date), icon: <CalendarDays size={15} /> },
                { label: 'Date de paiement', value: fmtDate(e.payment_date), icon: <CalendarDays size={15} /> },
                { label: 'Justificatif', value: e.receipt ? <a href={e.receipt} target="_blank" rel="noreferrer" className="underline" style={{ color: 'var(--role)' }}>Voir</a> : '—', icon: <FileText size={15} /> },
              ],
            },
          ]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer la dépense" message={`Supprimer « ${confirm?.description} » ? Cette action est définitive.`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  /* ---------- list ---------- */
  const columns: Column<Expense>[] = [
    { key: 'cat', header: 'Catégorie', width: '1.3fr', filter: { type: 'select', key: 'category', options: EXPENSE_CATEGORIES, searchable: true }, render: (r) => <span className="t-text-2 truncate text-[12px]">{CAT_LABEL[r.category] ?? r.category}</span> },
    { key: 'desc', header: 'Description', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Description, fournisseur, réf…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.description}</span> },
    { key: 'vendor', header: 'Fournisseur', width: '1.2fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.vendor_name || '—'}</span> },
    { key: 'ht', header: 'HT', width: '0.9fr', align: 'right', render: (r) => <Money value={r.amount_ht} /> },
    { key: 'tva', header: 'TVA', width: '0.9fr', align: 'right', render: (r) => <span className="num t-text-3 text-[11.5px]">{num(r.tva_amount)} <span className="t-text-3">({num(r.tva_rate)}%)</span></span> },
    { key: 'ttc', header: 'TTC', width: '1fr', align: 'right', headerClassName: 'pr-6', className: 'pr-6', sort: 'amount_ttc', filter: { type: 'numberRange', keyMin: 'min_amount', keyMax: 'max_amount' }, render: (r) => <Money value={r.amount_ttc} strong /> },
    { key: 'date', header: 'Date', width: '1fr', sort: 'expense_date', filter: { type: 'dateRange', keyFrom: 'expense_date_after', keyTo: 'expense_date_before' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.expense_date)}</span> },
    { key: 'paid', header: 'Statut', width: '0.9fr', filter: { type: 'select', key: 'is_paid', options: [{ value: 'true', label: 'Payée' }, { value: 'false', label: 'Impayée' }] }, render: (r) => <Pill tone={r.is_paid ? 'teal' : 'rose'} dot>{r.is_paid ? 'Payée' : 'Impayée'}</Pill> },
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
    <div data-route="finance-accounting" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Dépenses comptables</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Le registre des charges avec TVA (HT / TTC, fournisseur, justificatif).</p>
        </div>
        <AddButton label="Nouvelle dépense" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Total TTC" value={num(kpis.ttc)} sub="MAD" tone="navy" />
        <KpiCard label="TVA cumulée" value={num(kpis.tva)} sub="MAD" tone="gold" />
        <KpiCard label="Impayées" value={kpis.unpaidCount} tone={kpis.unpaidCount > 0 ? 'rose' : 'teal'} />
        <KpiCard label="Reste à payer" value={num(kpis.unpaidTtc)} sub="MAD" tone="rose" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1140} emptyMessage={error ?? 'Aucune dépense enregistrée.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer la dépense" message={`Supprimer « ${confirm?.description} » ? Cette action est définitive.`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
