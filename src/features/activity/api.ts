import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';

export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string; note?: string }

export type FilterParams = Record<string, string>;
export const ACTIVITY_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${ACTIVITY_PAGE_SIZE}&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

export const ATTENDANCE_STATUSES: { value: string; label: string }[] = [
  { value: 'PRESENT', label: 'Présent' }, { value: 'ABSENT', label: 'Absent' },
  { value: 'LATE', label: 'En retard' }, { value: 'EXCUSED', label: 'Justifié' },
];
export const SEVERITIES: { value: string; label: string }[] = [
  { value: 'LOW', label: 'Légère' }, { value: 'MEDIUM', label: 'Moyenne' },
  { value: 'HIGH', label: 'Élevée' }, { value: 'CRITICAL', label: 'Critique' },
];

/* ------------------------------ Présence (attendance) ------------------------------ */
export interface AttendanceRecord {
  id: number; student: number; student_full_name: string;
  classroom: number | null; classroom_name: string | null; subject: number | null; subject_name: string | null;
  teacher: number | null; teacher_name: string | null;
  session_date: string | null; start_time: string | null; end_time: string | null;
  status: string; notes: string; marked_by: number | null; marked_by_full_name: string | null;
  academic_year_name?: string | null; term_name?: string | null; created_at?: string;
}
export interface AttendanceInput { lesson_session: number; student: number; status: string; notes?: string }
export const fetchAttendance = (page = 1, params?: FilterParams) =>
  api<Paginated<AttendanceRecord>>(`/attendance-records/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllAttendance = () => api<Paginated<AttendanceRecord>>('/attendance-records/?page_size=500&ordering=-created_at', { auth: true });
export const createAttendance = (b: AttendanceInput) => api<AttendanceRecord>('/attendance-records/', { method: 'POST', body: b, auth: true });

interface SessionRow { id: number; session_date: string | null; start_time: string | null; subject_name: string | null; classroom: number | null; classroom_name: string | null }
export async function fetchSessionOptions(): Promise<(Option & { classroom: number | null })[]> {
  const r = await api<Paginated<SessionRow>>('/lesson-sessions/?page_size=200&ordering=-session_date&is_cancelled=false', { auth: true });
  return r.results.map((s) => ({
    value: s.id,
    label: `${s.session_date ?? '—'}${s.start_time ? ` ${s.start_time.slice(0, 5)}` : ''} · ${s.subject_name ?? '—'} · ${s.classroom_name ?? '—'}`,
    classroom: s.classroom ?? null,
  }));
}

/* ------------------------------ Points d'or (golden) ------------------------------ */
export interface GoldenTransaction {
  id: number; student: number; student_full_name: string; classroom: number | null; classroom_name: string | null;
  awarded_by: number | null; awarded_by_full_name: string | null; behavior_incident: number | null;
  points: number; reason: string; created_at?: string;
}
export interface GoldenInput { student: number; classroom?: number | null; points: number; reason?: string }
export const fetchGolden = (page = 1, params?: FilterParams) =>
  api<Paginated<GoldenTransaction>>(`/golden-point-transactions/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllGolden = () => api<Paginated<GoldenTransaction>>('/golden-point-transactions/?page_size=500&ordering=-created_at', { auth: true });
export const createGolden = (b: GoldenInput) => api<GoldenTransaction>('/golden-point-transactions/', { method: 'POST', body: b, auth: true });
export const updateGolden = (id: number, b: Partial<GoldenInput>) => api<GoldenTransaction>(`/golden-point-transactions/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteGolden = (id: number) => api<void>(`/golden-point-transactions/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------ Incidents (behavior) ------------------------------ */
export interface Incident {
  id: number; student: number; student_full_name: string; classroom: number | null; classroom_name: string | null;
  reported_by: number | null; reported_by_full_name: string | null;
  title: string; description: string; severity: string; occurred_at: string; points_delta: number; created_at?: string;
}
export interface IncidentInput {
  student: number; classroom?: number | null; title: string; description?: string;
  severity: string; occurred_at: string; points_delta?: number;
}
export const fetchIncidents = (page = 1, params?: FilterParams) =>
  api<Paginated<Incident>>(`/behavior-incidents/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllIncidents = () => api<Paginated<Incident>>('/behavior-incidents/?page_size=500&ordering=-occurred_at', { auth: true });
export const createIncident = (b: IncidentInput) => api<Incident>('/behavior-incidents/', { method: 'POST', body: b, auth: true });
export const updateIncident = (id: number, b: Partial<IncidentInput>) => api<Incident>(`/behavior-incidents/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteIncident = (id: number) => api<void>(`/behavior-incidents/${id}/`, { method: 'DELETE', auth: true });

/* --------------------------------- Options --------------------------------- */
interface StudentRow { id: number; first_name: string; last_name: string; current_classroom?: number | null }
export async function fetchStudentOptions(): Promise<(Option & { classroom: number | null })[]> {
  const r = await api<Paginated<StudentRow>>('/student-profiles/?page_size=300&ordering=last_name', { auth: true });
  return r.results.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name}`.trim(), classroom: s.current_classroom ?? null }));
}
interface ClassRow { id: number; name: string }
export async function fetchClassroomOptions(): Promise<Option[]> {
  const r = await api<Paginated<ClassRow>>('/classrooms/?page_size=200', { auth: true });
  return r.results.map((c) => ({ value: c.id, label: c.name }));
}
