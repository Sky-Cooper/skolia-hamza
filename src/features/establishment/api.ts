import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';
export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string; note?: string }
export type FilterParams = Record<string, string>;

/* ------------------------------ School configuration ------------------------------ */
export interface SchoolConfig {
  id: number; school: number; school_name: string; current_academic_year: number | null; current_academic_year_name: string | null;
  communication_window_start: string | null; communication_window_end: string | null;
  allow_parent_teacher_direct_messages: boolean; massar_sync_enabled: boolean; transport_enabled: boolean;
  canteen_enabled: boolean; clubs_enabled: boolean; referral_program_enabled: boolean; ai_tutor_enabled: boolean; exit_queue_enabled: boolean;
}
export const fetchSchoolConfig = async (): Promise<SchoolConfig | null> => {
  const r = await api<Paginated<SchoolConfig>>('/school-configurations/?page_size=1', { auth: true });
  return r.results[0] ?? null;
};
export const updateSchoolConfig = (id: number, b: Partial<SchoolConfig>) =>
  api<SchoolConfig>(`/school-configurations/${id}/`, { method: 'PATCH', body: b, auth: true });

/* ------------------------------ Lost & found ------------------------------ */
export const LF_STATUS = [
  { value: 'FOUND', label: 'Trouvé' }, { value: 'CLAIMED', label: 'Récupéré' }, { value: 'ARCHIVED', label: 'Archivé' },
];
export interface LostFoundItem {
  id: number; school: number; reported_by: number | null; reported_by_full_name: string | null;
  student: number | null; student_full_name: string | null; title: string; description: string;
  image: string | null; image_url: string | null; found_location: string; found_at: string | null;
  status: string; claimed_by: number | null; claimed_by_full_name: string | null; claimed_at: string | null; is_active: boolean; created_at?: string;
}
export interface LostFoundInput {
  student?: number | null; title: string; description?: string; found_location?: string; found_at?: string | null; status?: string; is_active?: boolean;
}
export const fetchLostFound = (page = 1, params?: FilterParams) => {
  const q = params ? Object.entries(params).filter(([, v]) => v).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';
  return api<Paginated<LostFoundItem>>(`/lost-found-items/?page_size=15&page=${page}${q}`, { auth: true });
};
export const fetchAllLostFound = () => api<Paginated<LostFoundItem>>('/lost-found-items/?page_size=500&ordering=-created_at', { auth: true });
export const createLostFound = (b: LostFoundInput) => api<LostFoundItem>('/lost-found-items/', { method: 'POST', body: b, auth: true });
export const updateLostFound = (id: number, b: Partial<LostFoundInput>) => api<LostFoundItem>(`/lost-found-items/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteLostFound = (id: number) => api<void>(`/lost-found-items/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------ Behavior summary ------------------------------ */
export interface BehaviorSummary { positive: number; negative: number; count: number }
export const fetchBehaviorSummary = (studentId?: number) =>
  api<BehaviorSummary>(`/behavior-summary/${studentId ? `?student=${studentId}` : ''}`, { auth: true });

/* --------------------------------- Options --------------------------------- */
interface StudentRow { id: number; first_name: string; last_name: string }
export async function fetchStudentOptions(): Promise<Option[]> {
  const r = await api<Paginated<StudentRow>>('/student-profiles/?page_size=300&ordering=last_name', { auth: true });
  return r.results.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name}`.trim() }));
}
