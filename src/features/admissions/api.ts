import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';
export type { Paginated } from '../finance/api';
export type FilterParams = Record<string, string>;

export const LEAD_STATUS = [
  { value: 'NEW', label: 'Nouveau' }, { value: 'CONTACTED', label: 'Contacté' }, { value: 'QUALIFIED', label: 'Qualifié' },
  { value: 'REGISTERED', label: 'Inscrit' }, { value: 'LOST', label: 'Perdu' },
];
export const LEAD_LANGS = [
  { value: 'FR', label: 'Français' }, { value: 'AR', label: 'العربية' }, { value: 'EN', label: 'Anglais' },
];

export interface Lead {
  id: number; school: number; school_name: string; parent_name: string; parent_phone: string; parent_email: string;
  child_name: string; desired_grade: string; preferred_language: string; source: string; status: string;
  notes: string; handled_by_ai: boolean; transcript: string; created_at?: string; updated_at?: string;
}
export interface LeadInput {
  parent_name: string; parent_phone?: string; parent_email?: string; child_name?: string; desired_grade?: string;
  preferred_language?: string; source?: string; status?: string; notes?: string;
}

const pageQ = (page: number) => `page_size=15&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

export const fetchLeads = (page = 1, params?: FilterParams) =>
  api<Paginated<Lead>>(`/admission-leads/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllLeads = () => api<Paginated<Lead>>('/admission-leads/?page_size=1000&ordering=-created_at', { auth: true });
export const createLead = (b: LeadInput) => api<Lead>('/admission-leads/', { method: 'POST', body: b, auth: true });
export const updateLead = (id: number, b: Partial<LeadInput>) => api<Lead>(`/admission-leads/${id}/`, { method: 'PATCH', body: b, auth: true });
