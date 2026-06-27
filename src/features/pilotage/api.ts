import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';
export type { Paginated } from '../finance/api';

/* ------------------------------ Director dashboard ------------------------------ */
export interface DirectorDashboard {
  school: { name?: string; logo?: string | null } & Record<string, unknown>;
  filters: Record<string, unknown>;
  kpis: {
    students_active: number; enrollments_active: number; classrooms_active: number;
    revenue_mtd: number | string; expense_mtd: number | string; net_mtd: number | string;
    outstanding_balance: number | string; overdue_invoices_count: number; overdue_balance: number | string;
    collection_rate_pct: number; attendance_presence_rate_today_pct: number; open_tickets: number;
    staff_absences_today: number; waiting_exit_requests: number; transport_students_active: number;
    routes_in_progress_today: number; new_recommendations: number; open_recommendation_impact_mad: number | string;
    // Period-scoped (follow the ?period=7d|14d|30d|90d selector) — added by the dashboard overhaul.
    revenue_period?: number | string; expense_period?: number | string; net_period?: number | string;
    new_enrollments_period?: number; outstanding_period?: number | string; overdue_period_count?: number;
    tickets_opened_period?: number; collection_rate_period_pct?: number; attendance_presence_rate_period_pct?: number;
  };
  staff: Record<string, number>;
  attendance_today: { presence_rate_pct: number } & Record<string, unknown>;
  finance: {
    current_year_billed: number | string; current_year_collected: number | string; current_year_outstanding: number | string;
    mtd_revenue: number | string; mtd_expense: number | string; mtd_net: number | string;
    expenses_by_category_mtd: Record<string, number | string>; payments_by_method_mtd: Record<string, number | string>;
    trend?: { date: string; revenue: number; expense: number }[];
  };
  growth: { lead_funnel: Record<string, number>; voice_agent_calls: Record<string, number>; lead_trend?: { date: string; total: number; qualified: number; registered: number }[] };
  communications: { tickets: Record<string, number>; delivery: Record<string, number> };
  operations: {
    unsigned_contracts: number; events_upcoming_7_days: number;
    classroom_load?: { id: number; name: string; capacity: number; student_count: number; utilization_pct: number }[];
    attendance_trend?: { date: string; presence_rate_pct: number }[];
  };
  transport: { executions_today: Record<string, number>; active_assignments: number; latest_optimization_job?: Record<string, unknown> | null };
  recommendations: {
    summary: Record<string, number | string>;
    latest?: { id: number; title: string; category: string; status: string; priority: number; estimated_impact_mad: string | null; created_at: string }[];
  };
}
export const DASHBOARD_PERIODS = [
  { value: '7d', label: '7 jours' }, { value: '14d', label: '14 jours' }, { value: '30d', label: '30 jours' }, { value: '90d', label: '90 jours' },
];
export const fetchDirectorDashboard = (period = '30d') => api<DirectorDashboard>(`/dashboard/director/?period=${period}`, { auth: true });

/* ------------------------------ Le Conseiller ------------------------------ */
export const REC_STATUS = [
  { value: 'NEW', label: 'Nouveau' }, { value: 'VIEWED', label: 'Vu' }, { value: 'ACCEPTED', label: 'Accepté' },
  { value: 'DISMISSED', label: 'Écarté' }, { value: 'COMPLETED', label: 'Réalisé' },
];
export const REC_CATEGORY = [
  { value: 'REVENUE', label: 'Revenus' }, { value: 'COST', label: 'Coûts' }, { value: 'RETENTION', label: 'Rétention' },
  { value: 'GROWTH', label: 'Croissance' }, { value: 'OPERATIONAL', label: 'Opérationnel' },
];
export interface Recommendation {
  id: number; title: string; recommendation_text: string; category: string; priority: string;
  estimated_impact_mad: string | null; impact_timeframe: string; status: string;
  viewed_at: string | null; accepted_at: string | null; dismissed_at: string | null; completed_at: string | null;
  dismissal_reason: string; director_notes: string; created_at?: string;
}
export const fetchRecommendations = (schoolId: number, params?: Record<string, string>) => {
  const q = params ? Object.entries(params).filter(([, v]) => v).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';
  return api<Paginated<Recommendation>>(`/schools/${schoolId}/conseiller/recommendations/?page_size=100${q}`, { auth: true });
};
export const recommendationAction = (schoolId: number, id: number, action: 'accept' | 'dismiss' | 'complete', reason?: string, notes?: string) =>
  api<Recommendation>(`/schools/${schoolId}/conseiller/recommendations/${id}/action/`, { method: 'POST', body: { action, reason, notes }, auth: true });
export const generateRecommendations = (schoolId: number) =>
  api<unknown>(`/schools/${schoolId}/conseiller/generate/`, { method: 'POST', body: {}, auth: true });

/* ------------------------------ Profitability ------------------------------ */
export interface ClassroomProfit {
  classroom_id: number; classroom_name: string; grade_level: string; capacity: number; student_count: number;
  fill_rate_pct: number; teacher_count: number; total_revenue: number; revenue_per_student: number;
  total_cost: number; direct_cost: number; allocated_shared_cost: number; cost_per_student: number;
  profit: number; margin_pct: number; total_invoiced: number; total_paid: number; total_overdue: number;
  collection_rate_pct: number; overdue_invoice_count: number;
}
export interface ProfitabilityData {
  school_id: number; academic_year_id: number | null; classrooms: ClassroomProfit[];
  school_totals: { total_students: number; total_revenue: number; total_cost: number; total_profit: number; margin_pct: number; shared_costs: number; classroom_count: number };
}
export const fetchProfitability = (schoolId: number) =>
  api<ProfitabilityData>(`/schools/${schoolId}/profitability/data/`, { auth: true });

/* ------------------------------ Prévisions (daily summary) ------------------------------ */
export interface DailyRow {
  date: string; tuition_revenue: number; registration_revenue: number; transport_revenue: number; canteen_revenue: number;
  event_revenue: number; club_revenue: number; other_revenue: number; total_revenue: number;
  staff_expense: number; transport_expense: number; canteen_expense: number; facility_expense: number;
  marketing_expense: number; other_expense: number; total_expense: number; net: number;
}
export const fetchDailySummary = (schoolId: number, start: string, end: string) =>
  api<{ school_id: number; start_date: string; end_date: string; count: number; results: DailyRow[] }>(
    `/schools/${schoolId}/finance/daily-summary/?start_date=${start}&end_date=${end}`, { auth: true });
