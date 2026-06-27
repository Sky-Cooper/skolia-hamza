/**
 * Roles mirror the backend `UserRole` TextChoices (apps/accounts/models.py).
 * Keep these string values in sync with Django.
 */
// Parent & Student live in the mobile app only — the web platform excludes them.
export const ROLES = [
  'SUPERADMIN',
  'DIRECTOR',
  'ADMINISTRATOR',
  'TEACHER',
  'DRIVER',
] as const;

export type Role = (typeof ROLES)[number];

/** School shape from `/api/auth/me/`. */
export interface School {
  id: number;
  name: string;
  logo: string | null;
  city: string;
  currency: string;
  timezone: string;
}

/** Full school detail from `GET /api/schools/{id}/` (SchoolSerializer). */
export interface SchoolDetail {
  id: number;
  name: string;
  slug: string;
  phone_number: string;
  email: string;
  legal_name: string;
  registration_number: string;
  ice: string;
  tax_identifier: string;
  professional_tax_number: string;
  cnss_number: string;
  website: string;
  description: string;
  logo: string | null;
  address: string;
  city: string;
  director: number | null;
  state: string;
  postal_code: string;
  country: string;
  timezone: string;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** User shape returned by `/api/auth/me/`. */
export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: Role;
  phone_number: string | null;
  preferred_language: string;
  gender: string | null;
  date_of_birth: string | null;
  avatar: string | null;
  is_active: boolean;
  is_superuser: boolean;
  is_staff: boolean;
  school: School | null;
}

export interface RoleMeta {
  /** French display label. */
  label: string;
  /** Short tag for the badge pill. */
  short: string;
  /** Signature color that tints the role-aware UI (`--role`). */
  color: string;
}

export const ROLE_META: Record<Role, RoleMeta> = {
  SUPERADMIN: { label: 'Super Admin', short: 'SA', color: '#0B1220' },
  DIRECTOR: { label: 'Directeur', short: 'DIR', color: '#D4A843' },
  ADMINISTRATOR: { label: 'Administrateur', short: 'ADM', color: '#6366F1' },
  TEACHER: { label: 'Enseignant', short: 'ENS', color: '#14B8A6' },
  DRIVER: { label: 'Chauffeur', short: 'CHF', color: '#3B82F6' },
};

/** Convenience role groups for permission checks. */
export const ADMIN_ROLES: Role[] = ['SUPERADMIN', 'DIRECTOR', 'ADMINISTRATOR'];
export const STAFF_ROLES: Role[] = [...ADMIN_ROLES, 'TEACHER'];
export const ALL_ROLES: Role[] = [...ROLES];
