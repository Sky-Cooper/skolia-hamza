import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';

export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string }
export type FilterParams = Record<string, string>;

export const HEALTH_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${HEALTH_PAGE_SIZE}&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((v) => ({ value: v, label: v }));

export interface Vaccination {
  id: number; health_record: number; vaccine_name: string; dose_number: number;
  administered_on: string | null; next_due_on: string | null; notes: string; created_at?: string;
}
export interface HealthRecord {
  id: number; school: number; school_name: string; student: number; student_full_name: string;
  blood_type: string; allergies: string; chronic_conditions: string; medications: string;
  physician_name: string; physician_phone: string; emergency_contact_name: string; emergency_contact_phone: string;
  notes: string; vaccinations: Vaccination[]; created_at?: string; updated_at?: string;
}
export interface HealthInput {
  student: number; blood_type?: string; allergies?: string; chronic_conditions?: string; medications?: string;
  physician_name?: string; physician_phone?: string; emergency_contact_name?: string; emergency_contact_phone?: string; notes?: string;
}

export const fetchHealthRecords = (page = 1, params?: FilterParams) =>
  api<Paginated<HealthRecord>>(`/health-records/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllHealthRecords = () => api<Paginated<HealthRecord>>('/health-records/?page_size=500&ordering=-created_at', { auth: true });
export const fetchHealthRecord = (id: number) => api<HealthRecord>(`/health-records/${id}/`, { auth: true });
export const createHealthRecord = (b: HealthInput) => api<HealthRecord>('/health-records/', { method: 'POST', body: b, auth: true });
export const updateHealthRecord = (id: number, b: Partial<HealthInput>) => api<HealthRecord>(`/health-records/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteHealthRecord = (id: number) => api<void>(`/health-records/${id}/`, { method: 'DELETE', auth: true });

export interface VaccinationInput {
  health_record: number; vaccine_name: string; dose_number?: number; administered_on?: string | null; next_due_on?: string | null; notes?: string;
}
export const createVaccination = (b: VaccinationInput) => api<Vaccination>('/vaccination-records/', { method: 'POST', body: b, auth: true });
export const updateVaccination = (id: number, b: Partial<VaccinationInput>) => api<Vaccination>(`/vaccination-records/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteVaccination = (id: number) => api<void>(`/vaccination-records/${id}/`, { method: 'DELETE', auth: true });

interface StudentRow { id: number; first_name: string; last_name: string }
export async function fetchStudentOptions(): Promise<Option[]> {
  const r = await api<Paginated<StudentRow>>('/student-profiles/?page_size=300&ordering=last_name', { auth: true });
  return r.results.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name}`.trim() }));
}
