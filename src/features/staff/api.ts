import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';

export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string; note?: string }
export type FilterParams = Record<string, string>;

export const STAFF_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${STAFF_PAGE_SIZE}&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

/* --------------------------------- Choices --------------------------------- */
export const ABSENCE_REASONS = [
  { value: 'SICK_LEAVE', label: 'Congé maladie' }, { value: 'PERSONAL', label: 'Personnel' }, { value: 'TRAINING', label: 'Formation' },
  { value: 'OFFICIAL_MISSION', label: 'Mission officielle' }, { value: 'VACATION', label: 'Congé' }, { value: 'OTHER', label: 'Autre' },
];
export const ABSENCE_STATUS = [
  { value: 'PENDING', label: 'En attente' }, { value: 'APPROVED', label: 'Approuvée' }, { value: 'REJECTED', label: 'Rejetée' }, { value: 'CANCELLED', label: 'Annulée' },
];
export const ATTENDANCE_STATUS = [
  { value: 'PRESENT', label: 'Présent' }, { value: 'ABSENT', label: 'Absent' }, { value: 'LATE', label: 'En retard' },
  { value: 'HALF_DAY', label: 'Demi-journée' }, { value: 'EXCUSED', label: 'Excusé' },
];
export const TODO_STATUS = [
  { value: 'TODO', label: 'À faire' }, { value: 'IN_PROGRESS', label: 'En cours' }, { value: 'DONE', label: 'Terminée' }, { value: 'CANCELLED', label: 'Annulée' },
];
export const TODO_PRIORITY = [
  { value: 'LOW', label: 'Basse' }, { value: 'MEDIUM', label: 'Moyenne' }, { value: 'HIGH', label: 'Haute' }, { value: 'URGENT', label: 'Urgente' },
];

/* ------------------------------ Absences ------------------------------ */
export interface AffectedClassroom { id: number; classroom: number; classroom_name: string }
export interface StaffAbsence {
  id: number; school: number; staff_user: number; staff_user_full_name: string | null;
  created_by: number | null; created_by_full_name: string | null; approved_by: number | null; approved_by_full_name: string | null;
  replacement_user: number | null; replacement_user_full_name: string | null; reason_type: string; title: string; description: string;
  start_date: string | null; end_date: string | null; status: string; affects_timetable: boolean; notify_related_users: boolean;
  approved_at: string | null; affected_classrooms: AffectedClassroom[]; is_active: boolean; created_at?: string;
}
export interface AbsenceInput {
  staff_user: number; replacement_user?: number | null; reason_type: string; title: string; description?: string;
  start_date?: string | null; end_date?: string | null; status?: string; affects_timetable?: boolean; notify_related_users?: boolean; classroom_ids?: number[]; is_active?: boolean;
}
export const fetchAbsences = (page = 1, params?: FilterParams) =>
  api<Paginated<StaffAbsence>>(`/staff-absences/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllAbsences = () => api<Paginated<StaffAbsence>>('/staff-absences/?page_size=500&ordering=-start_date', { auth: true });
export const createAbsence = (b: AbsenceInput) => api<StaffAbsence>('/staff-absences/', { method: 'POST', body: b, auth: true });
export const updateAbsence = (id: number, b: Partial<AbsenceInput>) => api<StaffAbsence>(`/staff-absences/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteAbsence = (id: number) => api<void>(`/staff-absences/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------ Pointage ------------------------------ */
export interface StaffAttendance {
  id: number; school: number; staff_user: number; staff_user_full_name: string | null;
  marked_by: number | null; marked_by_full_name: string | null; date: string | null; status: string;
  check_in_time: string | null; check_out_time: string | null; notes: string; created_at?: string;
}
export interface AttendanceInput {
  staff_user: number; date: string; status: string; check_in_time?: string | null; check_out_time?: string | null; notes?: string;
}
export const fetchAttendance = (page = 1, params?: FilterParams) =>
  api<Paginated<StaffAttendance>>(`/staff-attendance-records/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllAttendance = () => api<Paginated<StaffAttendance>>('/staff-attendance-records/?page_size=500&ordering=-date', { auth: true });
export const createAttendance = (b: AttendanceInput) => api<StaffAttendance>('/staff-attendance-records/', { method: 'POST', body: b, auth: true });
export const updateAttendance = (id: number, b: Partial<AttendanceInput>) => api<StaffAttendance>(`/staff-attendance-records/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteAttendance = (id: number) => api<void>(`/staff-attendance-records/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------ Tâches ------------------------------ */
export interface StaffTodo {
  id: number; school: number; owner_user: number | null; owner_user_full_name: string | null;
  created_by: number | null; title: string; description: string; status: string; priority: string;
  start_at: string | null; end_at: string | null; is_all_day: boolean; location: string; color: string; completed_at: string | null; created_at?: string;
}
export interface TodoInput {
  title: string; description?: string; status?: string; priority?: string; start_at: string; end_at: string; is_all_day?: boolean; location?: string; color?: string;
}
export const fetchTodos = (page = 1, params?: FilterParams) =>
  api<Paginated<StaffTodo>>(`/staff-todos/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllTodos = () => api<Paginated<StaffTodo>>('/staff-todos/?page_size=500&ordering=-start_at', { auth: true });
export const createTodo = (b: TodoInput) => api<StaffTodo>('/staff-todos/', { method: 'POST', body: b, auth: true });
export const updateTodo = (id: number, b: Partial<TodoInput>) => api<StaffTodo>(`/staff-todos/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteTodo = (id: number) => api<void>(`/staff-todos/${id}/`, { method: 'DELETE', auth: true });

/* --------------------------------- Options --------------------------------- */
interface MembershipRow { user: number; user_full_name: string | null; user_role: string }
const STAFF_ROLES = ['TEACHER', 'DRIVER', 'ADMINISTRATOR', 'DIRECTOR'];
export const ROLE_LABEL: Record<string, string> = { TEACHER: 'Enseignant', DRIVER: 'Chauffeur', ADMINISTRATOR: 'Administrateur', DIRECTOR: 'Directeur' };
export async function fetchStaffOptions(): Promise<(Option & { role: string })[]> {
  const r = await api<Paginated<MembershipRow>>('/school-memberships/?page_size=400&is_active=true', { auth: true });
  const seen = new Set<number>();
  return r.results
    .filter((m) => m.user && STAFF_ROLES.includes(m.user_role) && !seen.has(m.user) && seen.add(m.user))
    .map((m) => ({ value: m.user, label: m.user_full_name || `Membre #${m.user}`, role: m.user_role, note: ROLE_LABEL[m.user_role] }));
}
