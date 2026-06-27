import { api } from '../../lib/api';
import type { SchoolDetail } from '../../config/roles';

/** GET /api/schools/{id}/ — full school record (director-scoped). */
export function fetchSchool(id: number): Promise<SchoolDetail> {
  return api<SchoolDetail>(`/schools/${id}/`, { auth: true });
}

/** Writable school fields (SchoolSerializer minus read-only id/slug/timestamps). */
export interface UpdateSchoolRequest {
  name?: string;
  phone_number?: string;
  email?: string;
  legal_name?: string;
  registration_number?: string;
  ice?: string;
  tax_identifier?: string;
  professional_tax_number?: string;
  cnss_number?: string;
  website?: string;
  description?: string;
  logo?: File | null;
  address?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  timezone?: string;
  currency?: string;
}

/** PATCH /api/schools/{id}/ — multipart so the logo upload works. */
export function updateSchool(id: number, payload: UpdateSchoolRequest): Promise<SchoolDetail> {
  const fd = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null) continue;
    if (value instanceof File) fd.append(key, value);
    else if (typeof value === 'string' && value !== '') fd.append(key, value);
  }
  return api<SchoolDetail>(`/schools/${id}/`, { method: 'PATCH', body: fd, auth: true });
}
