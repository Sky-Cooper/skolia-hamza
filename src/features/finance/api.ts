import { api, apiBlob } from '../../lib/api';

/** DRF page envelope (apps/common/pagination.py). */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/* ------------------------------- Invoices ------------------------------- */
/* InvoiceReadSerializer — only the fields the finance tables render. */
export interface InvoiceLineRead { id?: number; description: string; quantity: string; unit_price: string; line_total?: string }
export interface Invoice {
  id: number;
  reference: string;
  student_full_name: string;
  parent_full_name: string | null;
  invoice_type: string;
  issue_date: string;
  due_date: string;
  status: string;
  total_amount: string;
  balance_due: string;
  academic_year_name?: string;
  tuition_plan_name?: string | null;
  subtotal?: string;
  discount_amount?: string;
  notes?: string;
  created_at?: string;
  lines?: InvoiceLineRead[];
  // FK ids (for the edit form)
  student?: number;
  parent?: number | null;
  academic_year?: number;
  tuition_plan?: number | null;
  external_payment_url?: string;
}

/* ------------------------------- Payments ------------------------------- */
/* PaymentReadSerializer. */
export interface Payment {
  id: number;
  invoice_reference: string;
  invoice_student_full_name: string | null;
  received_by_full_name: string | null;
  amount: string;
  method: string;
  status: string;
  transaction_reference: string | null;
  paid_at: string | null;
  created_at: string;
  notes?: string;
  invoice?: number;
}

/* ---------------------------- Operational costs ---------------------------- */
/* OperationalCostReadSerializer. */
export interface OperationalCost {
  id: number;
  category: string;
  description: string;
  classroom_name: string | null;
  academic_year_name: string | null;
  amount: string;
  incurred_on: string;
  created_at?: string;
  academic_year?: number | null;
  classroom?: number | null;
}

/** Rows per page across the finance tables. */
export const FINANCE_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${FINANCE_PAGE_SIZE}&page=${page}`;

/** Flat filter params → `&key=value` (skips empty values). */
export type FilterParams = Record<string, string>;
const filterQ = (params?: FilterParams) =>
  params
    ? Object.entries(params)
        .filter(([, v]) => v !== '' && v != null)
        .map(([k, v]) => `&${k}=${encodeURIComponent(v)}`)
        .join('')
    : '';

/** Invoice ledger — GET /api/invoices/ (status, type, dates, amounts, search…). */
export const fetchInvoices = (page = 1, params?: FilterParams) =>
  api<Paginated<Invoice>>(`/invoices/?${pageQ(page)}${filterQ(params)}`, { auth: true });

/** Payments — GET /api/payments/ (status, method, dates, amounts, search…). */
export const fetchPayments = (page = 1, params?: FilterParams) =>
  api<Paginated<Payment>>(`/payments/?${pageQ(page)}${filterQ(params)}`, { auth: true });

/** Operational costs — GET /api/operational-costs/ (category, dates, amounts, search…). */
export const fetchOperationalCosts = (page = 1, params?: FilterParams) =>
  api<Paginated<OperationalCost>>(`/operational-costs/?${pageQ(page)}${filterQ(params)}`, { auth: true });

export type FinanceResource = 'invoices' | 'payments' | 'operational-costs';

/** Total matching count for a resource+filter (page_size=1, reads `count`). */
export async function fetchCount(resource: FinanceResource, params?: FilterParams): Promise<number> {
  const res = await api<{ count: number }>(`/${resource}/?page_size=1${filterQ(params)}`, { auth: true });
  return res.count;
}

/* ------------------------------- Mutations ------------------------------ */

export interface OperationalCostInput {
  academic_year?: number | null;
  classroom?: number | null;
  category: string;
  description: string;
  amount: string;
  incurred_on: string;
}
export const createOperationalCost = (body: OperationalCostInput) =>
  api<OperationalCost>('/operational-costs/', { method: 'POST', body, auth: true });
export const updateOperationalCost = (id: number, body: Partial<OperationalCostInput>) =>
  api<OperationalCost>(`/operational-costs/${id}/`, { method: 'PATCH', body, auth: true });
export const deleteOperationalCost = (id: number) =>
  api<void>(`/operational-costs/${id}/`, { method: 'DELETE', auth: true });

export interface PaymentInput {
  invoice: number;
  amount: string;
  method: string;
  status: string;
  transaction_reference?: string;
  paid_at?: string | null;
  notes?: string;
}
export const createPayment = (body: PaymentInput) =>
  api<Payment>('/payments/', { method: 'POST', body, auth: true });
export const updatePayment = (id: number, body: Partial<PaymentInput>) =>
  api<Payment>(`/payments/${id}/`, { method: 'PATCH', body, auth: true });
export const deletePayment = (id: number) =>
  api<void>(`/payments/${id}/`, { method: 'DELETE', auth: true });

export interface InvoiceInput {
  invoice_type: string;
  status: string;
  issue_date: string;
  due_date: string;
  reference?: string;
  parent?: number | null;
  tuition_plan?: number | null;
  discount_amount?: string;
  external_payment_url?: string;
  notes?: string;
}
export const updateInvoice = (id: number, body: Partial<InvoiceInput>) =>
  api<Invoice>(`/invoices/${id}/`, { method: 'PATCH', body, auth: true });
export const deleteInvoice = (id: number) =>
  api<void>(`/invoices/${id}/`, { method: 'DELETE', auth: true });
export const fetchInvoice = (id: number) =>
  api<Invoice>(`/invoices/${id}/`, { auth: true });

export interface InvoiceLineInput {
  description: string;
  quantity: number;
  unit_price: string;
}
export interface InvoiceCreateInput extends InvoiceInput {
  academic_year: number;
  student: number;
  parent?: number;
  tuition_plan?: number;
  reference: string;
  lines: InvoiceLineInput[];
}
export const createInvoice = (body: InvoiceCreateInput) =>
  api<Invoice>('/invoices/', { method: 'POST', body, auth: true });

/**
 * Download an invoice PDF — GET /api/invoices/{id}/pdf/ (generates it on demand).
 * Streams the blob and triggers a browser download as `facture-{reference}.pdf`.
 */
export async function downloadInvoicePdf(id: number, reference: string): Promise<void> {
  const blob = await apiBlob(`/invoices/${id}/pdf/`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `facture-${reference}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ----------------------------- Select options --------------------------- */

export interface Option { value: number; label: string; note?: string }
interface NamedRow { id: number; name: string }

export async function fetchAcademicYearOptions(): Promise<Option[]> {
  const res = await api<Paginated<NamedRow & { is_current?: boolean }>>('/academic-years/?page_size=100&ordering=-start_date', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: r.name, ...(r.is_current ? { note: 'En cours' } : {}) }));
}
export async function fetchClassroomOptions(): Promise<Option[]> {
  const res = await api<Paginated<NamedRow>>('/classrooms/?page_size=100', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: r.name }));
}
export async function fetchInvoiceOptions(): Promise<Option[]> {
  const res = await api<Paginated<Invoice>>('/invoices/?page_size=100', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: `${r.reference} · ${r.student_full_name}` }));
}

/** Invoices with their amounts — for the payment form's live "reste à payer". */
export interface InvoicePayable { value: number; label: string; total: string; balance: string }
export async function fetchInvoicePayables(): Promise<InvoicePayable[]> {
  const res = await api<Paginated<Invoice>>('/invoices/?page_size=100&ordering=-created_at', { auth: true });
  return res.results.map((r) => ({
    value: r.id,
    label: `${r.reference} · ${r.student_full_name}`,
    total: r.total_amount,
    balance: r.balance_due,
  }));
}

interface StudentRow { id: number; first_name: string; last_name: string }
export async function fetchStudentOptions(): Promise<Option[]> {
  const res = await api<Paginated<StudentRow>>('/student-profiles/?page_size=100', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: `${r.first_name} ${r.last_name}`.trim() }));
}
/** Students linked to a given parent (reverse of fetchParentOptions). */
export async function fetchStudentsByParent(parentId: number): Promise<Option[]> {
  const res = await api<Paginated<RelationRow>>(`/parent-student-relations/?parent=${parentId}&page_size=100`, { auth: true });
  return res.results.map((r) => ({ value: (r.student ?? r.student_id) as number, label: r.student_full_name }));
}

export async function fetchTuitionPlanOptions(): Promise<Option[]> {
  const res = await api<Paginated<NamedRow>>('/tuition-plans/?page_size=100', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: r.name }));
}

interface ParentRow { id: number; full_name?: string; first_name: string; last_name: string }
/** All parents of the school (for when no student is chosen yet). */
export async function fetchAllParentOptions(): Promise<Option[]> {
  const res = await api<Paginated<ParentRow>>('/contactable-users/?role=PARENT&page_size=300', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: r.full_name || `${r.first_name} ${r.last_name}`.trim() }));
}

interface NamedRowGL { id: number; name: string }
/** Grade levels (niveaux) — for tuition plans. */
export async function fetchGradeLevelOptions(): Promise<Option[]> {
  const res = await api<Paginated<NamedRowGL>>('/grade-levels/?page_size=200&ordering=display_order', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: r.name }));
}
interface MembershipRow { user: number; user_full_name: string; user_role: string; is_active: boolean }
const STAFF_ROLES = ['DIRECTOR', 'ADMINISTRATOR', 'TEACHER', 'DRIVER'];
const ROLE_FR: Record<string, string> = { DIRECTOR: 'Directeur', ADMINISTRATOR: 'Administrateur', TEACHER: 'Enseignant', DRIVER: 'Chauffeur' };
/**
 * Staff members (employees) — for payroll. Uses school-memberships (the full
 * roster: includes the director themselves and drivers, unlike contactable-users
 * which excludes the current user). Keeps only staff roles, deduped by user id.
 */
export async function fetchStaffOptions(): Promise<Option[]> {
  const res = await api<Paginated<MembershipRow>>('/school-memberships/?page_size=300&is_active=true', { auth: true });
  const seen = new Set<number>();
  return res.results
    .filter((r) => STAFF_ROLES.includes(r.user_role) && !seen.has(r.user) && seen.add(r.user))
    .map((r) => ({ value: r.user, label: r.user_full_name, note: ROLE_FR[r.user_role] }));
}

/* ============================ Expenses (comptabilité) ============================ */
/* ExpenseReadSerializer — accounting expense ledger with TVA. */
export interface Expense {
  id: number;
  category: string;
  category_display: string;
  description: string;
  vendor_name: string;
  invoice_reference: string;
  amount_ht: string;
  tva_rate: string;
  tva_amount: string;
  amount_ttc: string;
  expense_date: string;
  payment_date: string | null;
  is_paid: boolean;
  receipt: string | null;
  academic_year: number | null;
  created_at?: string;
}
export const EXPENSE_CATEGORIES: { value: string; label: string }[] = [
  { value: 'RENT', label: 'Loyer et charges locatives' },
  { value: 'UTILITIES', label: 'Électricité, eau, téléphone' },
  { value: 'SUPPLIES', label: 'Fournitures scolaires et de bureau' },
  { value: 'MAINTENANCE', label: 'Entretien et réparations' },
  { value: 'FLEET', label: 'Transport et carburant' },
  { value: 'CANTEEN_OPS', label: 'Restauration / Cantine' },
  { value: 'MARKETING', label: 'Marketing et publicité' },
  { value: 'INSURANCE', label: 'Assurances' },
  { value: 'PROFESSIONAL_SERVICES', label: 'Services professionnels' },
  { value: 'BANK_FEES', label: 'Frais bancaires' },
  { value: 'DEPRECIATION', label: 'Amortissements' },
  { value: 'OTHER', label: "Autres charges d'exploitation" },
];
export interface ExpenseInput {
  academic_year?: number | null;
  category: string;
  description: string;
  vendor_name?: string;
  invoice_reference?: string;
  amount_ht: string;
  tva_rate: string;
  expense_date: string;
  payment_date?: string | null;
  is_paid?: boolean;
}
export const fetchExpenses = (page = 1, params?: FilterParams) =>
  api<Paginated<Expense>>(`/expenses/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchExpense = (id: number) => api<Expense>(`/expenses/${id}/`, { auth: true });
export const createExpense = (body: ExpenseInput) => api<Expense>('/expenses/', { method: 'POST', body, auth: true });
export const updateExpense = (id: number, body: Partial<ExpenseInput>) => api<Expense>(`/expenses/${id}/`, { method: 'PATCH', body, auth: true });
export const deleteExpense = (id: number) => api<void>(`/expenses/${id}/`, { method: 'DELETE', auth: true });
export async function countExpenses(params?: FilterParams): Promise<number> {
  const res = await api<{ count: number }>(`/expenses/?page_size=1${filterQ(params)}`, { auth: true });
  return res.count;
}
export const fetchAllExpenses = () => api<Paginated<Expense>>('/expenses/?page_size=500', { auth: true });

/* ============================ Tuition plans (grilles tarifaires) ============================ */
export interface TuitionPlan {
  id: number;
  name: string;
  academic_year: number;
  academic_year_name: string;
  grade_level: number;
  grade_level_name: string;
  registration_fee: string;
  monthly_tuition_fee: string;
  transport_fee: string;
  canteen_fee: string;
  club_fee: string;
  is_active: boolean;
  created_at?: string;
}
export interface TuitionPlanInput {
  academic_year: number;
  grade_level: number;
  name: string;
  registration_fee: string;
  monthly_tuition_fee: string;
  transport_fee: string;
  canteen_fee: string;
  club_fee: string;
  is_active?: boolean;
}
export const fetchTuitionPlans = (page = 1, params?: FilterParams) =>
  api<Paginated<TuitionPlan>>(`/tuition-plans/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const createTuitionPlan = (body: TuitionPlanInput) => api<TuitionPlan>('/tuition-plans/', { method: 'POST', body, auth: true });
export const updateTuitionPlan = (id: number, body: Partial<TuitionPlanInput>) => api<TuitionPlan>(`/tuition-plans/${id}/`, { method: 'PATCH', body, auth: true });
export const deleteTuitionPlan = (id: number) => api<void>(`/tuition-plans/${id}/`, { method: 'DELETE', auth: true });
export async function countTuitionPlans(params?: FilterParams): Promise<number> {
  const res = await api<{ count: number }>(`/tuition-plans/?page_size=1${filterQ(params)}`, { auth: true });
  return res.count;
}
export const fetchAllTuitionPlans = () => api<Paginated<TuitionPlan>>('/tuition-plans/?page_size=300', { auth: true });

/* ============================ Payroll (paie / salaires) ============================ */
export interface PayrollRecord {
  id: number;
  staff_user: number;
  staff_user_full_name: string;
  month: number;
  year: number;
  gross_salary: string;
  bonuses: string;
  deductions_other: string;
  cnss_employee: string;
  cnss_employer: string;
  amo_employee: string;
  amo_employer: string;
  igr_amount: string;
  net_salary: string;
  is_paid: boolean;
  paid_at: string | null;
  notes: string;
  created_at?: string;
}
export interface PayrollInput {
  staff_user: number;
  month: number;
  year: number;
  gross_salary: string;
  bonuses?: string;
  deductions_other?: string;
  cnss_employee?: string;
  cnss_employer?: string;
  amo_employee?: string;
  amo_employer?: string;
  igr_amount?: string;
  is_paid?: boolean;
  paid_at?: string | null;
  notes?: string;
}
export const fetchPayrollRecords = (page = 1, params?: FilterParams) =>
  api<Paginated<PayrollRecord>>(`/payroll-records/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const createPayrollRecord = (body: PayrollInput) => api<PayrollRecord>('/payroll-records/', { method: 'POST', body, auth: true });
export const updatePayrollRecord = (id: number, body: Partial<PayrollInput>) => api<PayrollRecord>(`/payroll-records/${id}/`, { method: 'PATCH', body, auth: true });
export const deletePayrollRecord = (id: number) => api<void>(`/payroll-records/${id}/`, { method: 'DELETE', auth: true });
export async function countPayroll(params?: FilterParams): Promise<number> {
  const res = await api<{ count: number }>(`/payroll-records/?page_size=1${filterQ(params)}`, { auth: true });
  return res.count;
}
export const fetchAllPayroll = () => api<Paginated<PayrollRecord>>('/payroll-records/?page_size=500', { auth: true });

/* ============================ Financial analytics (read-only) ============================ */
export interface ProfitabilityClassroom {
  classroom_id: number;
  classroom_name: string;
  grade_level: string;
  capacity: number;
  student_count: number;
  fill_rate_pct: number;
  teacher_count: number;
  total_revenue: number;
  revenue_per_student: number;
  total_cost: number;
  direct_cost: number;
  allocated_shared_cost: number;
  cost_per_student: number;
  profit: number;
  margin_pct: number;
  total_invoiced: number;
  total_paid: number;
  total_overdue: number;
  collection_rate_pct: number;
  overdue_invoice_count: number;
}
export interface ProfitabilityTotals {
  total_students: number; total_revenue: number; total_cost: number;
  total_profit: number; margin_pct: number; shared_costs: number; classroom_count: number;
}
export interface ProfitabilityResponse {
  school_id: number; academic_year_id: number | null;
  classrooms: ProfitabilityClassroom[]; school_totals: ProfitabilityTotals;
}
/** Per-classroom revenue vs cost — GET /schools/{id}/profitability/data/. */
export const fetchClassroomProfitability = (schoolId: number, academicYearId?: number) =>
  api<ProfitabilityResponse>(`/schools/${schoolId}/profitability/data/${academicYearId ? `?academic_year_id=${academicYearId}` : ''}`, { auth: true });

/* ============================ Tax configuration (config fiscale) ============================ */
export interface TaxConfig {
  cnss_employer_rate: string; cnss_employee_rate: string; cnss_salary_ceiling: string;
  amo_employer_rate: string; amo_employee_rate: string;
  tva_rate: string; is_tva_exempt: boolean; professional_tax_annual: string;
}
export const fetchTaxConfig = (schoolId: number) =>
  api<TaxConfig>(`/schools/${schoolId}/accounting/tax-config/`, { auth: true });
export const saveTaxConfig = (schoolId: number, body: TaxConfig) =>
  api<TaxConfig>(`/schools/${schoolId}/accounting/tax-config/`, { method: 'PUT', body, auth: true });

/* ============================ Accounting reports (rapports comptables) ============================ */
export interface AccountingReportSummary {
  total_revenue: string; total_payroll: string; total_expenses: string;
  total_taxes: string; operating_result: string; staff_count: number;
}
export interface AccountingReportListItem {
  id: number; month: number; year: number; period_start: string; period_end: string;
  status: string; summary_data: AccountingReportSummary | null; generated_at: string | null; created_at: string;
}
export interface AccountingReportLine { code: string; label: string; amount: string; highlight?: boolean; is_percentage?: boolean }
export interface AccountingReportSection { section: string; title: string; rows: AccountingReportLine[]; total: AccountingReportLine }
export interface AccountingReportData { school_name: string; sections: AccountingReportSection[] }
export interface AccountingReportDetail extends AccountingReportListItem { report_data: AccountingReportData | null; error_message?: string }

export const fetchAccountingReports = (schoolId: number, page = 1, params?: FilterParams) =>
  api<Paginated<AccountingReportListItem>>(`/schools/${schoolId}/accounting/reports/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAccountingReport = (schoolId: number, id: number) =>
  api<AccountingReportDetail>(`/schools/${schoolId}/accounting/reports/${id}/`, { auth: true });
export const generateAccountingReport = (schoolId: number, month: number, year: number) =>
  api<AccountingReportDetail>(`/schools/${schoolId}/accounting/reports/generate/`, { method: 'POST', body: { month, year }, auth: true });
/** Download the XLSX export of a completed report. */
export async function downloadAccountingReport(schoolId: number, id: number, filename: string): Promise<void> {
  const blob = await apiBlob(`/schools/${schoolId}/accounting/reports/${id}/export/`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

/* ============================ School contracts (contrats) ============================ */
export interface SchoolContract {
  id: number;
  academic_year: number | null; academic_year_name: string | null;
  student: number | null; student_full_name: string | null;
  parent: number | null; parent_full_name: string | null;
  title: string; contract_type: string;
  file: string | null; file_url: string | null;
  status: string; sent_at: string | null; signed_at: string | null;
  notes: string; created_at: string;
}
export interface ContractInput {
  academic_year?: number | null; student?: number | null; parent?: number | null;
  title: string; contract_type: string; status: string;
  sent_at?: string | null; signed_at?: string | null; notes?: string;
}
export const CONTRACT_STATUSES: { value: string; label: string }[] = [
  { value: 'DRAFT', label: 'Brouillon' }, { value: 'SENT', label: 'Envoyé' },
  { value: 'SIGNED', label: 'Signé' }, { value: 'DECLINED', label: 'Refusé' }, { value: 'EXPIRED', label: 'Expiré' },
];
export const fetchContracts = (page = 1, params?: FilterParams) =>
  api<Paginated<SchoolContract>>(`/school-contracts/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const createContract = (body: ContractInput) => api<SchoolContract>('/school-contracts/', { method: 'POST', body, auth: true });
export const updateContract = (id: number, body: Partial<ContractInput>) => api<SchoolContract>(`/school-contracts/${id}/`, { method: 'PATCH', body, auth: true });
export const deleteContract = (id: number) => api<void>(`/school-contracts/${id}/`, { method: 'DELETE', auth: true });
export const fetchAllContracts = () => api<Paginated<SchoolContract>>('/school-contracts/?page_size=500', { auth: true });

interface RelationRow {
  parent?: number; parent_id?: number; parent_full_name: string; student?: number; student_id?: number; student_full_name: string;
  is_primary_contact?: boolean; receives_billing?: boolean;
}
/** Parents linked to a given student (for the invoice's billing parent). The
 *  billing parent (receives_billing, else primary contact) is tagged in green.
 *  Reads `parent_id` (the relation serializer keeps `parent` write-only). */
export async function fetchParentOptions(studentId: number): Promise<Option[]> {
  const res = await api<Paginated<RelationRow>>(`/parent-student-relations/?student=${studentId}&page_size=100`, { auth: true });
  return res.results.map((r) => ({
    value: (r.parent_id ?? r.parent) as number,
    label: r.parent_full_name,
    ...(r.receives_billing ? { note: 'Facturation' } : r.is_primary_contact ? { note: 'Contact principal' } : {}),
  }));
}
