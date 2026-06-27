import { api } from '../../lib/api';
import { setTokens } from '../../lib/tokens';
import type { User } from '../../config/roles';

/* ----------------------------- Login ----------------------------- */

export interface LoginRequest {
  email: string;
  password: string;
}

/** `build_auth_response` from the backend. */
export interface AuthResponse {
  access: string;
  refresh: string;
  id: number;
  role: string;
  full_name: string;
  email: string;
  is_active: boolean;
}

export async function login(body: LoginRequest): Promise<AuthResponse> {
  const res = await api<AuthResponse>('/auth/login/', { method: 'POST', body });
  setTokens(res.access, res.refresh);
  return res;
}

/* ------------------------- Current user -------------------------- */

/** Same shape as `User` but `role` is the raw backend string until validated. */
export type MeResponse = Omit<User, 'role'> & { role: string };

export function fetchMe(): Promise<MeResponse> {
  return api<MeResponse>('/auth/me/', { auth: true });
}

/** Fields a staff member may edit on their own profile (MeView.patch). */
export interface UpdateMeRequest {
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  preferred_language?: string;
  gender?: string;
  date_of_birth?: string;
  avatar?: File | null;
}

/** PATCH /auth/me/ — multipart so the avatar upload works. */
export function updateMe(payload: UpdateMeRequest): Promise<MeResponse> {
  const fd = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null) continue;
    if (value instanceof File) fd.append(key, value);
    else if (typeof value === 'string' && value !== '') fd.append(key, value);
  }
  return api<MeResponse>('/auth/me/', { method: 'PATCH', body: fd, auth: true });
}

/* --------------- Director registration (inscription) -------------- */
/* Mirrors DirectorRegistrationSerializer — every field, required & optional. */

export interface DirectorRegisterRequest {
  // Director (required)
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  password_confirm: string;
  // Director (optional)
  phone_number?: string;
  avatar?: File | null;
  // School (required)
  school_name: string;
  school_email: string;
  // School (optional)
  school_phone_number?: string;
  school_address?: string;
  school_city?: string;
  school_state?: string;
  school_postal_code?: string;
  school_country?: string; // backend default: "Morocco"
  school_legal_name?: string;
  school_registration_number?: string;
  school_website?: string;
  school_description?: string;
  school_logo?: File | null;
}

export interface DirectorRegisterResponse {
  message: string;
  user_id: number;
  school_id: number;
  role: string;
  is_active: boolean;
}

/** Builds multipart form-data so avatar / logo uploads work; skips empty fields. */
function toFormData(payload: DirectorRegisterRequest): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null) continue;
    if (value instanceof File) {
      fd.append(key, value);
    } else if (typeof value === 'string') {
      // Keep required fields even if blank validation belongs to the server;
      // drop empty optionals to let backend defaults apply.
      if (value !== '') fd.append(key, value);
    } else {
      fd.append(key, String(value));
    }
  }
  return fd;
}

export function registerDirector(
  payload: DirectorRegisterRequest,
): Promise<DirectorRegisterResponse> {
  return api<DirectorRegisterResponse>('/auth/register/director/', {
    method: 'POST',
    body: toFormData(payload),
  });
}
