import { useEffect, useState } from 'react';
import { FileText as FileTextIcon, Coins, Hash, Receipt, Link as LinkIcon, Plus, Trash2, User } from 'lucide-react';
import { FormSelect, EntityForm, type FormSelectOption, type EntityRow } from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import {
  createOperationalCost, updateOperationalCost,
  createPayment, updatePayment,
  updateInvoice, createInvoice,
  fetchAcademicYearOptions, fetchClassroomOptions, fetchInvoicePayables, fetchStudentOptions,
  fetchTuitionPlanOptions, fetchParentOptions, fetchStudentsByParent, fetchAllParentOptions,
  type Invoice, type Payment, type OperationalCost, type Option, type InvoiceLineInput, type InvoicePayable,
} from './api';

export type FinanceEntity = 'cost' | 'payment' | 'invoice';
type Row = Invoice | Payment | OperationalCost;

/* -------------------------------- choices --------------------------------- */
const COST_CATEGORIES: FormSelectOption[] = [
  { value: 'STAFF', label: 'Personnel' }, { value: 'TRANSPORT', label: 'Transport' },
  { value: 'CANTEEN', label: 'Cantine' }, { value: 'FACILITY', label: 'Bâtiment' },
  { value: 'MARKETING', label: 'Marketing' }, { value: 'OTHER', label: 'Autre' },
];
const PAY_METHODS: FormSelectOption[] = [
  { value: 'CASH', label: 'Espèces' }, { value: 'CARD', label: 'Carte' },
  { value: 'BANK_TRANSFER', label: 'Virement' }, { value: 'FATOURATI', label: 'Fatourati' },
  { value: 'CMI', label: 'CMI' }, { value: 'TASHILAT', label: 'Tashilat' },
];
const PAY_STATUS: FormSelectOption[] = [
  { value: 'SUCCESS', label: 'Réussi' }, { value: 'PENDING', label: 'En attente' },
  { value: 'FAILED', label: 'Échoué' }, { value: 'REFUNDED', label: 'Remboursé' },
];
const INV_TYPES: FormSelectOption[] = [
  { value: 'REGISTRATION', label: 'Inscription' }, { value: 'TUITION', label: 'Scolarité' },
  { value: 'TRANSPORT', label: 'Transport' }, { value: 'CANTEEN', label: 'Cantine' },
  { value: 'EVENT', label: 'Événement' }, { value: 'CLUB', label: 'Club' }, { value: 'OTHER', label: 'Autre' },
];
const INV_STATUS: FormSelectOption[] = [
  { value: 'DRAFT', label: 'Brouillon' }, { value: 'SENT', label: 'Envoyée' },
  { value: 'PARTIALLY_PAID', label: 'Partiellement payée' }, { value: 'PAID', label: 'Payée' },
  { value: 'OVERDUE', label: 'En retard' }, { value: 'CANCELLED', label: 'Annulée' },
];

const TITLES: Record<FinanceEntity, { create: string; edit: string }> = {
  cost: { create: 'Nouvelle dépense', edit: 'Modifier la dépense' },
  payment: { create: 'Nouveau paiement', edit: 'Modifier le paiement' },
  invoice: { create: 'Nouvelle facture', edit: 'Modifier la facture' },
};
export const financeFormTitle = (entity: FinanceEntity, mode: 'create' | 'edit') => TITLES[entity][mode];

const TODAY = new Date().toLocaleDateString('en-CA');

function useOptionsLocal(loader: () => Promise<Option[]>) {
  const [opts, setOpts] = useState<Option[]>([]);
  useEffect(() => { loader().then(setOpts).catch(() => {}); /* eslint-disable-line */ }, []);
  return opts;
}

/* -------------------------------- form body ------------------------------- */
export function FinanceFormBody({
  entity, mode, initial, onCancel, onSaved,
}: {
  entity: FinanceEntity;
  mode: 'create' | 'edit';
  initial?: Row;
  onCancel: () => void;
  onSaved: () => void;
}) {
  if (entity === 'cost') return <ExpenseForm mode={mode} initial={initial as OperationalCost} onCancel={onCancel} onSaved={onSaved} />;
  if (entity === 'payment') return <PaymentForm mode={mode} initial={initial as Payment} onCancel={onCancel} onSaved={onSaved} />;
  if (mode === 'create') return <InvoiceCreateForm onCancel={onCancel} onSaved={onSaved} />;
  return <InvoiceEditForm initial={initial as Invoice} onCancel={onCancel} onSaved={onSaved} />;
}

/* ------------------------------ Expense form ------------------------------ */
function ExpenseForm({ mode, initial, onCancel, onSaved }: {
  mode: 'create' | 'edit'; initial?: OperationalCost; onCancel: () => void; onSaved: () => void;
}) {
  const years = useOptionsLocal(fetchAcademicYearOptions);
  const classes = useOptionsLocal(fetchClassroomOptions);
  const rows: EntityRow[] = [
    { kind: 'select', name: 'category', label: 'Catégorie', required: true, options: COST_CATEGORIES },
    { kind: 'text', name: 'description', label: 'Description', placeholder: 'Facture électricité…', icon: FileTextIcon },
    { kind: 'number', name: 'amount', label: 'Montant', placeholder: '0.00', icon: Coins },
    { kind: 'date', name: 'incurred_on', label: 'Date' },
    { kind: 'select', name: 'academic_year', label: 'Année scolaire', required: mode === 'create', placeholder: mode === 'edit' ? 'Inchangée' : 'Sélectionner…', options: years },
    { kind: 'select', name: 'classroom', label: 'Classe (optionnel)', placeholder: 'Général / inchangée', options: classes },
  ];
  return (
    <EntityForm
      rows={rows}
      initial={{ category: initial?.category ?? 'OTHER', description: initial?.description ?? '', amount: initial?.amount ?? '', incurred_on: initial?.incurred_on ?? TODAY, academic_year: '', classroom: '' }}
      successMessage="Dépense enregistrée."
      validate={(v) => (mode === 'create' && !v.academic_year ? "Sélectionnez l'année scolaire." : null)}
      onCancel={onCancel}
      onSuccess={onSaved}
      onSubmit={async (v) => {
        const body = {
          category: String(v.category), description: String(v.description), amount: String(v.amount), incurred_on: String(v.incurred_on),
          ...(v.academic_year ? { academic_year: Number(v.academic_year) } : {}),
          ...(v.classroom ? { classroom: Number(v.classroom) } : {}),
        };
        if (mode === 'edit' && initial) await updateOperationalCost(initial.id, body);
        else await createOperationalCost(body);
      }}
    />
  );
}

/* ------------------------------ Payment form ------------------------------ */
function PaymentForm({ mode, initial, onCancel, onSaved }: {
  mode: 'create' | 'edit'; initial?: Payment; onCancel: () => void; onSaved: () => void;
}) {
  const { user } = useAuth();
  const currency = user?.school?.currency ?? 'MAD';
  const [payables, setPayables] = useState<InvoicePayable[]>([]);
  useEffect(() => { fetchInvoicePayables().then(setPayables).catch(() => setPayables([])); }, []);
  const money = (v: string | number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(v) || 0)} ${currency}`;

  const rows: EntityRow[] = [
    { kind: 'custom', name: 'invoice', render: ({ values, set }) => {
      const opts = payables.map((p) => ({ value: p.value, label: p.label, note: `Solde ${money(p.balance)}` }));
      // On edit, keep the current invoice visible even before the list loads.
      const cur = String(values.invoice ?? '');
      if (cur && initial?.invoice && !opts.some((o) => String(o.value) === cur)) {
        opts.unshift({ value: initial.invoice, label: initial.invoice_reference, note: '' });
      }
      return (
        <FormSelect
          label="Facture *" required searchable
          value={cur}
          placeholder="Sélectionner une facture…"
          options={opts}
          onChange={(v) => { set('invoice', v); if (mode === 'create') { const p = payables.find((x) => String(x.value) === v); if (p) set('amount', p.balance); } }}
        />
      );
    } },
    { kind: 'number', name: 'amount', label: 'Montant payé', placeholder: '0.00', icon: Coins },
    ...(mode === 'create' ? [
      { kind: 'custom', name: '_summary', render: ({ values }) => {
        const p = payables.find((x) => String(x.value) === String(values.invoice ?? ''));
        if (!p) return null;
        const balance = Number(p.balance);
        const paid = Number(values.amount || 0);
        const reste = balance - paid;
        const alreadyPaid = Number(p.total) - balance;
        return (
          <div className="rounded-xl border t-border p-3.5" style={{ background: 'var(--panel)' }}>
            <div className="flex items-center justify-between text-[12.5px]"><span className="t-text-3">Total facture</span><span className="num t-text-2">{money(p.total)}</span></div>
            <div className="mt-1 flex items-center justify-between text-[12.5px]"><span className="t-text-3">Déjà payé</span><span className="num t-text-2">{money(alreadyPaid)}</span></div>
            <div className="mt-1 flex items-center justify-between text-[12.5px]"><span className="t-text-3">Solde dû</span><span className="num t-text-2">{money(p.balance)}</span></div>
            <div className="mt-2 flex items-center justify-between border-t t-border pt-2 text-[13px] font-semibold">
              <span className="t-text">Reste après ce paiement</span>
              <span className="num" style={{ color: reste > 0.001 ? 'var(--rose)' : 'var(--teal)' }}>{money(Math.max(0, reste))}{reste < -0.001 ? ` (trop-perçu ${money(-reste)})` : ''}</span>
            </div>
          </div>
        );
      } },
    ] as EntityRow[] : []),
    [
      { kind: 'select', name: 'method', label: 'Méthode', required: true, options: PAY_METHODS },
      { kind: 'select', name: 'status', label: 'Statut', required: true, options: PAY_STATUS },
    ],
    { kind: 'date', name: 'paid_at', label: 'Date de paiement', max: TODAY },
    { kind: 'text', name: 'transaction_reference', label: 'Référence transaction (optionnel)', placeholder: 'TXN-…', icon: Hash },
    { kind: 'textarea', name: 'notes', label: 'Notes (optionnel)', rows: 2 },
  ];
  return (
    <EntityForm
      rows={rows}
      initial={{ invoice: initial?.invoice ? String(initial.invoice) : '', amount: initial?.amount ?? '', method: initial?.method ?? 'CASH', status: initial?.status ?? 'SUCCESS', paid_at: initial?.paid_at?.slice(0, 10) ?? TODAY, transaction_reference: initial?.transaction_reference ?? '', notes: initial?.notes ?? '' }}
      successMessage="Paiement enregistré."
      validate={(v) => (!v.invoice ? 'Sélectionnez la facture.' : null)}
      onCancel={onCancel}
      onSuccess={onSaved}
      onSubmit={async (v) => {
        const base = {
          invoice: Number(v.invoice),
          amount: String(v.amount), method: String(v.method), status: String(v.status),
          ...(v.paid_at ? { paid_at: String(v.paid_at) } : {}),
          ...(v.transaction_reference ? { transaction_reference: String(v.transaction_reference) } : {}),
          ...(v.notes ? { notes: String(v.notes) } : {}),
        };
        if (mode === 'edit' && initial) await updatePayment(initial.id, base);
        else await createPayment(base);
      }}
    />
  );
}

/* ------------------------------ Invoice edit ------------------------------ */
function InvoiceEditForm({ initial, onCancel, onSaved }: {
  initial: Invoice; onCancel: () => void; onSaved: () => void;
}) {
  const plans = useOptionsLocal(fetchTuitionPlanOptions);
  const rows: EntityRow[] = [
    {
      kind: 'info', name: 'header',
      render: () => (
        <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--scholia-ink-500)' }}>
          <Receipt size={14} /> {initial.reference} · {initial.student_full_name}
        </div>
      ),
    },
    { kind: 'text', name: 'reference', label: 'Référence', required: true, placeholder: 'FAC-2026-0001', icon: Hash },
    { kind: 'custom', name: 'parent', render: ({ values, set }) => <ParentField student={String(initial.student ?? '')} value={String(values.parent ?? '')} onChange={(v) => set('parent', v)} seed={initial.parent ? { value: initial.parent, label: initial.parent_full_name || `Parent #${initial.parent}` } : undefined} /> },
    [
      { kind: 'select', name: 'invoice_type', label: 'Type', required: true, options: INV_TYPES },
      { kind: 'select', name: 'status', label: 'Statut', required: true, options: INV_STATUS },
    ],
    [
      { kind: 'date', name: 'issue_date', label: "Date d'émission" },
      { kind: 'date', name: 'due_date', label: 'Échéance' },
    ],
    [
      { kind: 'select', name: 'tuition_plan', label: 'Plan de scolarité (optionnel)', placeholder: 'Aucun…', options: plans },
      { kind: 'number', name: 'discount_amount', label: 'Remise', placeholder: '0', icon: Coins },
    ],
    { kind: 'url', name: 'external_payment_url', label: 'Lien de paiement (optionnel)', placeholder: 'https://…', icon: LinkIcon },
    { kind: 'textarea', name: 'notes', label: 'Notes', rows: 3 },
  ];
  return (
    <EntityForm
      rows={rows}
      initial={{
        reference: initial.reference ?? '',
        parent: initial.parent ? String(initial.parent) : '',
        invoice_type: initial.invoice_type ?? 'TUITION',
        status: initial.status ?? 'SENT',
        issue_date: initial.issue_date?.slice(0, 10) ?? TODAY,
        due_date: initial.due_date?.slice(0, 10) ?? TODAY,
        tuition_plan: initial.tuition_plan ? String(initial.tuition_plan) : '',
        discount_amount: initial.discount_amount ?? '',
        external_payment_url: initial.external_payment_url ?? '',
        notes: initial.notes ?? '',
      }}
      successMessage="Facture mise à jour."
      validate={(v) => (!String(v.reference ?? '').trim() ? 'La référence est requise.' : null)}
      onCancel={onCancel}
      onSuccess={onSaved}
      onSubmit={async (v) => {
        await updateInvoice(initial.id, {
          reference: String(v.reference).trim(),
          invoice_type: String(v.invoice_type), status: String(v.status),
          issue_date: String(v.issue_date), due_date: String(v.due_date),
          parent: v.parent ? Number(v.parent) : null,
          tuition_plan: v.tuition_plan ? Number(v.tuition_plan) : null,
          discount_amount: String(v.discount_amount || '0'),
          external_payment_url: String(v.external_payment_url || ''),
          notes: String(v.notes || ''),
        });
      }}
    />
  );
}

/* ---------------------- Invoice create (line items) ----------------------- */
const labelClass = 'mb-2 block text-[10px] font-black tracking-[0.14em] uppercase';
const lineInputStyle = {
  backgroundColor: 'var(--scholia-surface)', border: '1px solid var(--scholia-border)',
  borderRadius: '10px', color: 'var(--scholia-ink-900)',
} as const;
type Line = { description: string; quantity: string; unit_price: string };
const blankLine = (): Line => ({ description: '', quantity: '1', unit_price: '' });

/** Merge: prefer the filtered list (fall back to all when empty), and always
 *  keep the currently selected option present so it never "vanishes". */
function mergeOptions(all: Option[], filtered: Option[] | null, value: string): Option[] {
  const base = filtered && filtered.length ? filtered : all;
  if (value && !base.some((o) => String(o.value) === value)) {
    const sel = all.find((o) => String(o.value) === value);
    if (sel) return [...base, sel];
  }
  return base;
}

/** Billing-parent select. Follows the chosen student (billing parent tagged
 *  green); falls back to all parents, and keeps the current choice visible.
 *  `seed` is the already-known parent (on edit) so it shows before options load. */
function ParentField({ student, value, onChange, seed }: { student: string; value: string; onChange: (v: string) => void; seed?: Option }) {
  const [all, setAll] = useState<Option[]>([]);
  const [filtered, setFiltered] = useState<Option[] | null>(null);
  useEffect(() => { fetchAllParentOptions().then(setAll).catch(() => setAll([])); }, []);
  useEffect(() => {
    if (!student) { setFiltered(null); return; }
    let active = true;
    fetchParentOptions(Number(student)).then((p) => active && setFiltered(p)).catch(() => active && setFiltered([]));
    return () => { active = false; };
  }, [student]);
  let options = mergeOptions(all, filtered, value);
  if (seed && value === String(seed.value) && !options.some((o) => String(o.value) === value)) {
    options = [seed, ...options];
  }
  return (
    <FormSelect
      label="Parent (facturation)"
      value={value}
      onChange={onChange}
      placeholder={student ? 'Aucun / sélectionner…' : 'Tous les parents…'}
      options={options}
      searchable
    />
  );
}

/** Élève select. Follows the chosen parent; falls back to all students, and
 *  keeps the current choice visible so it never disappears. */
function StudentField({ parent, value, onChange }: { parent: string; value: string; onChange: (v: string) => void }) {
  const [all, setAll] = useState<Option[]>([]);
  const [filtered, setFiltered] = useState<Option[] | null>(null);
  useEffect(() => { fetchStudentOptions().then(setAll).catch(() => setAll([])); }, []);
  useEffect(() => {
    if (!parent) { setFiltered(null); return; }
    let active = true;
    fetchStudentsByParent(Number(parent)).then((s) => active && setFiltered(s)).catch(() => active && setFiltered([]));
    return () => { active = false; };
  }, [parent]);
  return (
    <FormSelect
      label="Élève"
      required
      value={value}
      onChange={onChange}
      placeholder="Sélectionner un élève…"
      options={mergeOptions(all, filtered, value)}
      searchable
    />
  );
}

/** Dynamic line-items editor (description · quantité · prix). */
function LinesField({ value, onChange }: { value: Line[]; onChange: (lines: Line[]) => void }) {
  const lines = value.length ? value : [blankLine()];
  const setLine = (i: number, k: keyof Line, v: string) => onChange(lines.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)));
  return (
    <div>
      <label className={labelClass} style={{ color: 'var(--scholia-ink-400)' }}>Lignes</label>
      <div className="space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="flex items-center gap-2">
            <input placeholder="Description" value={l.description} onChange={(e) => setLine(i, 'description', e.target.value)} className="min-w-0 flex-1 px-3 py-2 text-[12.5px] outline-none" style={lineInputStyle} />
            <input type="number" placeholder="Qté" value={l.quantity} onChange={(e) => setLine(i, 'quantity', e.target.value)} className="w-14 px-2 py-2 text-center text-[12.5px] outline-none" style={lineInputStyle} />
            <input type="number" placeholder="Prix" value={l.unit_price} onChange={(e) => setLine(i, 'unit_price', e.target.value)} className="w-24 px-2 py-2 text-right text-[12.5px] outline-none" style={lineInputStyle} />
            <button type="button" onClick={() => onChange(lines.length > 1 ? lines.filter((_, idx) => idx !== i) : lines)} className="t-text-3 t-hover flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" aria-label="Supprimer">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...lines, blankLine()])} className="t-hover mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-medium" style={{ color: 'var(--role)' }}>
        <Plus size={13} /> Ajouter une ligne
      </button>
    </div>
  );
}

function TotalPreview({ lines, discount, currency }: { lines: Line[]; discount: string; currency: string }) {
  const subtotal = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0), 0);
  const total = Math.max(0, subtotal - (Number(discount) || 0));
  return (
    <div className="pb-1 text-right">
      <div className="t-text-3 text-[10.5px] font-semibold tracking-[0.12em] uppercase">Total</div>
      <div className="num t-text text-[18px] font-semibold">
        {new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(total)} {currency}
      </div>
    </div>
  );
}

function InvoiceCreateForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const currency = user?.school?.currency ?? 'MAD';
  const years = useOptionsLocal(fetchAcademicYearOptions);
  const plans = useOptionsLocal(fetchTuitionPlanOptions);

  const rows: EntityRow[] = [
    { kind: 'custom', name: 'student', render: ({ values, set }) => <StudentField parent={String(values.parent ?? '')} value={String(values.student ?? '')} onChange={(v) => set('student', v)} /> },
    { kind: 'select', name: 'academic_year', label: 'Année scolaire', required: true, placeholder: 'Sélectionner…', options: years },
    { kind: 'custom', name: 'parent', render: ({ values, set }) => <ParentField student={String(values.student ?? '')} value={String(values.parent ?? '')} onChange={(v) => set('parent', v)} /> },
    { kind: 'select', name: 'tuition_plan', label: 'Plan de scolarité (optionnel)', placeholder: 'Aucun…', options: plans },
    { kind: 'text', name: 'reference', label: 'Référence', placeholder: 'FAC-2026-0001', icon: Hash },
    [
      { kind: 'select', name: 'invoice_type', label: 'Type', required: true, options: INV_TYPES },
      { kind: 'select', name: 'status', label: 'Statut', required: true, options: INV_STATUS },
    ],
    [
      { kind: 'date', name: 'issue_date', label: "Date d'émission" },
      { kind: 'date', name: 'due_date', label: 'Échéance' },
    ],
    { kind: 'custom', name: 'lines', render: ({ values, set }) => <LinesField value={(values.lines as Line[]) ?? []} onChange={(l) => set('lines', l)} /> },
    [
      { kind: 'number', name: 'discount_amount', label: 'Remise (optionnel)', placeholder: '0.00', icon: Coins },
      { kind: 'custom', name: 'total', render: ({ values }) => <TotalPreview lines={(values.lines as Line[]) ?? []} discount={String(values.discount_amount ?? '')} currency={currency} /> },
    ],
    { kind: 'url', name: 'external_payment_url', label: 'Lien de paiement (optionnel)', placeholder: 'https://…', icon: LinkIcon },
    { kind: 'textarea', name: 'notes', label: 'Notes (optionnel)', rows: 2 },
    { kind: 'info', name: 'hint', render: () => (
      <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--scholia-ink-400)' }}>
        <User size={12} /> L'élève doit appartenir à l'année scolaire sélectionnée.
      </div>
    ) },
  ];

  return (
    <EntityForm
      rows={rows}
      initial={{ student: '', academic_year: '', parent: '', tuition_plan: '', reference: '', invoice_type: 'TUITION', status: 'DRAFT', issue_date: TODAY, due_date: TODAY, discount_amount: '', external_payment_url: '', notes: '', lines: [blankLine()] }}
      submitLabel="Créer la facture"
      successMessage="Facture créée."
      validate={(v) => (!v.student || !v.academic_year || !String(v.reference ?? '').trim() ? 'Élève, année scolaire et référence sont requis.' : null)}
      onCancel={onCancel}
      onSuccess={onSaved}
      onSubmit={async (v) => {
        const lines: InvoiceLineInput[] = ((v.lines as Line[]) ?? [])
          .filter((l) => l.description.trim() && Number(l.unit_price) >= 0)
          .map((l) => ({ description: l.description.trim(), quantity: Number(l.quantity) || 1, unit_price: l.unit_price || '0' }));
        await createInvoice({
          academic_year: Number(v.academic_year), student: Number(v.student), reference: String(v.reference).trim(),
          invoice_type: String(v.invoice_type), status: String(v.status), issue_date: String(v.issue_date), due_date: String(v.due_date),
          ...(v.parent ? { parent: Number(v.parent) } : {}),
          ...(v.tuition_plan ? { tuition_plan: Number(v.tuition_plan) } : {}),
          ...(v.discount_amount ? { discount_amount: String(v.discount_amount) } : {}),
          ...(v.external_payment_url ? { external_payment_url: String(v.external_payment_url) } : {}),
          ...(v.notes ? { notes: String(v.notes) } : {}),
          lines,
        });
      }}
    />
  );
}
