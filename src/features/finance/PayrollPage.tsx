import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, Wallet, Coins, Minus, Shield, HeartPulse, Landmark, User, CalendarDays, FileText, Hash, Sparkles, Check, Settings2 } from 'lucide-react';
import {
  GridTable, Pill, Toast, FilterBar, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterDef, type FilterValues, type ToastType, type EntityRow,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { useAuth, useNav } from '../../store/uiStore';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { Money, fmtDate, num, monthLabel, FormShell, IconBtn } from './shared';
import {
  fetchPayrollRecords, fetchAllPayroll, createPayrollRecord, updatePayrollRecord, deletePayrollRecord,
  fetchStaffOptions, fetchTaxConfig,
  type PayrollRecord, type Option, type FilterParams, type TaxConfig,
} from './api';

const r2 = (n: number) => (Math.round((Number.isFinite(n) ? n : 0) * 100) / 100).toFixed(2);
/** Moroccan social contributions from the school's configured rates + CNSS ceiling. */
function computeContributions(brut: number, tax: TaxConfig) {
  const ceiling = Number(tax.cnss_salary_ceiling) || 0;
  const cnssBase = ceiling > 0 ? Math.min(brut, ceiling) : brut;
  return {
    cnss_employee: r2(cnssBase * Number(tax.cnss_employee_rate || 0) / 100),
    cnss_employer: r2(cnssBase * Number(tax.cnss_employer_rate || 0) / 100),
    amo_employee: r2(brut * Number(tax.amo_employee_rate || 0) / 100),
    amo_employer: r2(brut * Number(tax.amo_employer_rate || 0) / 100),
  };
}

const MONTH_OPTS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: monthLabel(i + 1) }));
const NOW_YEAR = new Date().getFullYear();
/** Net preview = brut + primes − (retenues + CNSS salarié + AMO salarié + IGR). */
const netPreview = (v: Record<string, unknown>) =>
  Number(v.gross_salary || 0) + Number(v.bonuses || 0) - Number(v.deductions_other || 0) - Number(v.cnss_employee || 0) - Number(v.amo_employee || 0) - Number(v.igr_amount || 0);

export function PayrollPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const { user } = useAuth();
  const { setRoute } = useNav();
  const [staff, setStaff] = useState<Option[]>([]);
  const [tax, setTax] = useState<TaxConfig | null>(null);
  const [all, setAll] = useState<PayrollRecord[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: PayrollRecord }>('list');
  const [detail, setDetail] = useState<PayrollRecord | null>(null);
  const [confirm, setConfirm] = useState<PayrollRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<PayrollRecord>(
    (p) => fetchPayrollRecords(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    fetchStaffOptions().then(setStaff).catch(() => {});
    const sid = user?.school?.id;
    if (sid) fetchTaxConfig(sid).then(setTax).catch(() => {});
  }, [user?.school?.id]);
  useEffect(() => { fetchAllPayroll().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => {
    const net = all.reduce((n, r) => n + Number(r.net_salary), 0);
    const gross = all.reduce((n, r) => n + Number(r.gross_salary), 0);
    const employer = all.reduce((n, r) => n + Number(r.cnss_employer) + Number(r.amo_employer), 0);
    const unpaid = all.filter((r) => !r.is_paid).length;
    return { net, gross, employer, unpaid };
  }, [all]);
  const years = useMemo(() => Array.from(new Set(all.map((r) => r.year))).sort((a, b) => b - a), [all]);

  const del = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await deletePayrollRecord(confirm.id); fire('success', 'Bulletin supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  /* ---------- create / edit ---------- */
  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'select', name: 'staff_user', label: 'Employé', options: staff, searchable: true, required: true, disabled: !!editing },
      [
        { kind: 'select', name: 'month', label: 'Mois', options: MONTH_OPTS, required: true },
        { kind: 'number', name: 'year', label: 'Année', placeholder: String(NOW_YEAR), icon: Hash, required: true },
      ],
      [
        { kind: 'number', name: 'gross_salary', label: 'Salaire brut', placeholder: '0', icon: Wallet, required: true },
        { kind: 'number', name: 'bonuses', label: 'Primes', placeholder: '0', icon: Coins },
      ],
      {
        kind: 'custom', name: '_cotis',
        render: ({ values, set }) => (
          <CotisationCalc
            brut={Number(values.gross_salary || 0)}
            tax={tax}
            current={{ cnss_employee: String(values.cnss_employee ?? ''), cnss_employer: String(values.cnss_employer ?? ''), amo_employee: String(values.amo_employee ?? ''), amo_employer: String(values.amo_employer ?? '') }}
            onApply={(c) => { set('cnss_employee', c.cnss_employee); set('cnss_employer', c.cnss_employer); set('amo_employee', c.amo_employee); set('amo_employer', c.amo_employer); }}
            onConfigure={() => setRoute('finance-tax-config')}
          />
        ),
      },
      [
        { kind: 'number', name: 'deductions_other', label: 'Autres retenues', placeholder: '0', icon: Minus },
        { kind: 'number', name: 'igr_amount', label: 'IGR', placeholder: '0', icon: Landmark },
      ],
      [
        { kind: 'number', name: 'cnss_employee', label: 'CNSS salarié', placeholder: '0', icon: Shield },
        { kind: 'number', name: 'cnss_employer', label: 'CNSS employeur', placeholder: '0', icon: Shield },
      ],
      [
        { kind: 'number', name: 'amo_employee', label: 'AMO salarié', placeholder: '0', icon: HeartPulse },
        { kind: 'number', name: 'amo_employer', label: 'AMO employeur', placeholder: '0', icon: HeartPulse },
      ],
      {
        kind: 'custom', name: '_net', render: ({ values }) => (
          <div className="flex items-center justify-between rounded-xl border t-border px-4 py-3" style={{ background: 'var(--panel)' }}>
            <span className="t-text-2 text-[12.5px]">Salaire net estimé</span>
            <span className="num text-[15px] font-semibold" style={{ color: 'var(--teal)' }}>{num(netPreview(values))} MAD</span>
          </div>
        ),
      },
      [
        { kind: 'select', name: 'is_paid', label: 'Statut', options: [{ value: 'false', label: 'À payer' }, { value: 'true', label: 'Payé' }] },
        { kind: 'date', name: 'paid_at', label: 'Date de paiement' },
      ],
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Optionnel', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le bulletin de paie' : 'Nouveau bulletin de paie'} subtitle="Le salaire net est calculé automatiquement." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? {
            staff_user: String(editing.staff_user), month: String(editing.month), year: String(editing.year),
            gross_salary: editing.gross_salary, bonuses: editing.bonuses, deductions_other: editing.deductions_other,
            igr_amount: editing.igr_amount, cnss_employee: editing.cnss_employee, cnss_employer: editing.cnss_employer,
            amo_employee: editing.amo_employee, amo_employer: editing.amo_employer,
            is_paid: String(editing.is_paid), paid_at: editing.paid_at ?? '', notes: editing.notes,
          } : { month: String(new Date().getMonth() + 1), year: String(NOW_YEAR), is_paid: 'false', bonuses: '0', deductions_other: '0', igr_amount: '0', cnss_employee: '0', cnss_employer: '0', amo_employee: '0', amo_employer: '0' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le bulletin'}
          successMessage={editing ? 'Bulletin mis à jour.' : 'Bulletin créé.'}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = {
              month: Number(v.month), year: Number(v.year),
              gross_salary: String(v.gross_salary || '0'), bonuses: String(v.bonuses || '0'), deductions_other: String(v.deductions_other || '0'),
              igr_amount: String(v.igr_amount || '0'), cnss_employee: String(v.cnss_employee || '0'), cnss_employer: String(v.cnss_employer || '0'),
              amo_employee: String(v.amo_employee || '0'), amo_employer: String(v.amo_employer || '0'),
              is_paid: v.is_paid === 'true', paid_at: v.paid_at ? String(v.paid_at) : null, notes: String(v.notes || ''),
            };
            if (editing) await updatePayrollRecord(editing.id, body);
            else await createPayrollRecord({ ...body, staff_user: Number(v.staff_user) });
          }}
        />
      </FormShell>
    );
  }

  /* ---------- detail ---------- */
  if (detail) {
    const r = detail;
    return (
      <>
        <DetailView
          title={r.staff_user_full_name}
          subtitle={`${monthLabel(r.month)} ${r.year}`}
          onBack={() => setDetail(null)}
          avatar={{ name: r.staff_user_full_name }}
          badge={<>
            <Pill tone="navy">{monthLabel(r.month)} {r.year}</Pill>
            <Pill tone={r.is_paid ? 'teal' : 'gold'} dot>{r.is_paid ? 'Payé' : 'À payer'}</Pill>
          </>}
          actions={<>
            <button type="button" onClick={() => setMode({ edit: r })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(r)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[
            {
              title: 'Rémunération', fields: [
                { label: 'Salaire brut', value: <Money value={r.gross_salary} />, icon: <Wallet size={15} /> },
                { label: 'Primes', value: <Money value={r.bonuses} tone="var(--teal)" />, icon: <Coins size={15} /> },
                { label: 'Autres retenues', value: <Money value={r.deductions_other} tone="var(--rose)" />, icon: <Minus size={15} /> },
                { label: 'Salaire net', value: <Money value={r.net_salary} strong tone="var(--teal)" />, icon: <Wallet size={15} /> },
              ],
            },
            {
              title: 'Cotisations & impôt', fields: [
                { label: 'CNSS salarié', value: <Money value={r.cnss_employee} />, icon: <Shield size={15} /> },
                { label: 'CNSS employeur', value: <Money value={r.cnss_employer} />, icon: <Shield size={15} /> },
                { label: 'AMO salarié', value: <Money value={r.amo_employee} />, icon: <HeartPulse size={15} /> },
                { label: 'AMO employeur', value: <Money value={r.amo_employer} />, icon: <HeartPulse size={15} /> },
                { label: 'IGR', value: <Money value={r.igr_amount} />, icon: <Landmark size={15} /> },
              ],
            },
            {
              title: 'Paiement', fields: [
                { label: 'Statut', value: r.is_paid ? 'Payé' : 'À payer', icon: <User size={15} /> },
                { label: 'Date de paiement', value: fmtDate(r.paid_at), icon: <CalendarDays size={15} /> },
                { label: 'Notes', value: r.notes || '—', icon: <FileText size={15} /> },
              ],
            },
          ]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer le bulletin" message={`Supprimer le bulletin de ${confirm?.staff_user_full_name} (${confirm ? monthLabel(confirm.month) : ''} ${confirm?.year}) ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  /* ---------- list ---------- */
  const columns: Column<PayrollRecord>[] = [
    { key: 'staff', header: 'Employé', width: '1.8fr', filter: { type: 'search', key: 'search', placeholder: 'Nom de l’employé…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.staff_user_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.staff_user_full_name}</span></span> },
    { key: 'period', header: 'Période', width: '1.2fr', filter: { type: 'select', key: 'month', options: MONTH_OPTS }, render: (r) => <span className="t-text-2 text-[12px]">{monthLabel(r.month)} {r.year}</span> },
    { key: 'gross', header: 'Brut', width: '1fr', align: 'right', sort: 'gross_salary', render: (r) => <Money value={r.gross_salary} /> },
    { key: 'charges', header: 'Cotisations', width: '1fr', align: 'right', render: (r) => <span className="num t-text-3 text-[11.5px]">{num(Number(r.cnss_employee) + Number(r.amo_employee))}</span> },
    { key: 'igr', header: 'IGR', width: '0.8fr', align: 'right', render: (r) => <span className="num t-text-3 text-[11.5px]">{num(r.igr_amount)}</span> },
    { key: 'net', header: 'Net', width: '1fr', align: 'right', headerClassName: 'pr-6', className: 'pr-6', sort: 'net_salary', filter: { type: 'numberRange', keyMin: 'min_net', keyMax: 'max_net' }, render: (r) => <Money value={r.net_salary} strong /> },
    { key: 'paid', header: 'Statut', width: '0.9fr', filter: { type: 'select', key: 'is_paid', options: [{ value: 'true', label: 'Payé' }, { value: 'false', label: 'À payer' }] }, render: (r) => <Pill tone={r.is_paid ? 'teal' : 'gold'} dot>{r.is_paid ? 'Payé' : 'À payer'}</Pill> },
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

  // Employé & Année have no dedicated column, so they stay in this slim bar.
  const filterDefs: FilterDef[] = [
    { type: 'select', key: 'staff_user', label: 'Employé', options: staff.map((o) => ({ value: String(o.value), label: o.label })), searchable: true, primary: true },
    { type: 'select', key: 'year', label: 'Année', options: years.map((y) => ({ value: String(y), label: String(y) })), primary: true },
  ];

  return (
    <div data-route="finance-payroll" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Paie & salaires</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les bulletins de paie du personnel (CNSS, AMO, IGR).</p>
        </div>
        <AddButton label="Nouveau bulletin" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Masse salariale nette" value={num(kpis.net)} sub="MAD" tone="navy" />
        <KpiCard label="Brut total" value={num(kpis.gross)} sub="MAD" tone="role" />
        <KpiCard label="Charges patronales" value={num(kpis.employer)} sub="MAD" tone="gold" />
        <KpiCard label="Bulletins à payer" value={kpis.unpaid} tone={kpis.unpaid > 0 ? 'rose' : 'teal'} />
      </KpiGrid>

      <FilterBar filters={filterDefs} value={filters} onChange={setFilters} />
      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1080} emptyMessage={error ?? 'Aucun bulletin de paie.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le bulletin" message={`Supprimer le bulletin de ${confirm?.staff_user_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

/* ---- Auto-compute CNSS/AMO from the school's Configuration fiscale (senior UX) ---- */
type Contrib = { cnss_employee: string; cnss_employer: string; amo_employee: string; amo_employer: string };
function CotisationCalc({ brut, tax, current, onApply, onConfigure }: {
  brut: number; tax: TaxConfig | null; current: Contrib;
  onApply: (c: Contrib) => void; onConfigure: () => void;
}) {
  const hasRates = !!tax && [tax.cnss_employee_rate, tax.cnss_employer_rate, tax.amo_employee_rate, tax.amo_employer_rate].some((r) => Number(r) > 0);
  if (!tax || !hasRates) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border t-border px-4 py-3" style={{ background: 'var(--panel)' }}>
        <span className="t-text-3 flex items-center gap-2 text-[12px]"><Sparkles size={14} /> Définissez vos taux CNSS / AMO pour calculer les cotisations automatiquement.</span>
        <button type="button" onClick={onConfigure} className="t-hover ring-focus flex items-center gap-1.5 rounded-lg border t-border px-2.5 py-1.5 text-[11.5px] font-medium transition" style={{ color: 'var(--role)' }}><Settings2 size={12} /> Configuration fiscale</button>
      </div>
    );
  }
  const c = computeContributions(brut, tax);
  const ceiling = Number(tax.cnss_salary_ceiling) || 0;
  const applied = brut > 0 && (['cnss_employee', 'cnss_employer', 'amo_employee', 'amo_employer'] as const).every((k) => Number(current[k]) === Number(c[k]));

  const Cell = ({ label, rate, value }: { label: string; rate: string; value: string }) => (
    <div className="min-w-0">
      <div className="t-text-3 text-[10.5px] font-medium">{label} <span className="num">· {num(rate)}%</span></div>
      <div className="num t-text mt-0.5 text-[12.5px] font-semibold">{num(value)}</div>
    </div>
  );

  return (
    <div className="rounded-xl border px-4 py-3.5" style={{ borderColor: 'color-mix(in srgb, var(--role) 30%, var(--border))', background: 'color-mix(in srgb, var(--role) 6%, var(--surface))' }}>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 14%, transparent)' }}><Sparkles size={13} /></span>
          <span className="t-text text-[12.5px] font-semibold">Cotisations calculées</span>
          <span className="t-text-3 truncate text-[11px]">selon votre configuration fiscale{ceiling > 0 ? ` · plafond CNSS ${num(ceiling)} MAD` : ''}</span>
        </div>
        <button type="button" onClick={() => onApply(c)} disabled={brut <= 0 || applied}
          className="ring-focus flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
          style={{ background: applied ? 'var(--teal)' : 'var(--role)' }}>
          {applied ? <><Check size={13} /> Appliqué</> : 'Appliquer'}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
        <Cell label="CNSS salarié" rate={tax.cnss_employee_rate} value={c.cnss_employee} />
        <Cell label="CNSS employeur" rate={tax.cnss_employer_rate} value={c.cnss_employer} />
        <Cell label="AMO salarié" rate={tax.amo_employee_rate} value={c.amo_employee} />
        <Cell label="AMO employeur" rate={tax.amo_employer_rate} value={c.amo_employer} />
      </div>
      {brut <= 0 && <p className="t-text-3 mt-2 text-[11px]">Saisissez le salaire brut pour calculer les cotisations.</p>}
    </div>
  );
}
