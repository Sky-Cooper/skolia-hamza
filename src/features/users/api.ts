import { api } from '../../lib/api';
import type { Page } from '../../lib/usePaginatedList';

/** Roles a director/administrator can create (each has its own endpoint). */
export type CreatableRole = 'ADMINISTRATOR' | 'TEACHER' | 'PARENT' | 'STUDENT' | 'DRIVER';

const ENDPOINT: Record<CreatableRole, string> = {
  ADMINISTRATOR: '/auth/create-administrator/',
  TEACHER: '/auth/create-teacher/',
  PARENT: '/auth/create-parent/',
  STUDENT: '/auth/create-student/',
  DRIVER: '/auth/create-driver/',
};

/** Mirrors BaseCreatedUserSerializer. */
export interface CreateUserInput {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  password_confirm: string;
  phone_number?: string;
  avatar?: File | null;
}

export interface CreateUserResponse {
  message: string;
  user_id: number;
  role: string;
  is_active: boolean;
}

/** POST /api/auth/create-{role}/ — multipart so the avatar upload works. */
export function createUser(role: CreatableRole, input: CreateUserInput): Promise<CreateUserResponse> {
  const fd = new FormData();
  fd.append('first_name', input.first_name);
  fd.append('last_name', input.last_name);
  fd.append('email', input.email);
  fd.append('password', input.password);
  fd.append('password_confirm', input.password_confirm);
  if (input.phone_number) fd.append('phone_number', input.phone_number);
  if (input.avatar) fd.append('avatar', input.avatar);
  return api<CreateUserResponse>(ENDPOINT[role], { method: 'POST', body: fd, auth: true });
}

/* ----------------------- Student onboarding (full flow) ----------------------- */

export interface Option { value: number; label: string }
interface Paginated<T> { results: T[] }

const listOpts = async (path: string, map: (r: Record<string, unknown>) => Option): Promise<Option[]> => {
  const res = await api<Paginated<Record<string, unknown>>>(path, { auth: true });
  return res.results.map(map);
};

export const fetchAcademicYearOptions = () =>
  listOpts('/academic-years/?page_size=100', (r) => ({ value: r.id as number, label: r.name as string }));
export const fetchClassroomOptions = () =>
  listOpts('/classrooms/?page_size=100', (r) => ({ value: r.id as number, label: r.name as string }));
export const fetchExistingParents = () =>
  listOpts('/contactable-users/?role=PARENT&page_size=100', (r) => ({
    value: r.id as number,
    label: (r.full_name as string) || `${r.first_name} ${r.last_name}`,
  }));

export interface StudentProfileInput {
  first_name: string;
  last_name: string;
  gender?: string;
  date_of_birth?: string;
  birth_place?: string;
  admission_number?: string;
  current_academic_year?: number;
  current_classroom?: number;
  photo?: File | null;
}
export interface StudentProfile { id: number; first_name: string; last_name: string }

/** POST /api/student-profiles/ — multipart (photo). School is auto-set server-side. */
export function createStudentProfile(input: StudentProfileInput): Promise<StudentProfile> {
  const fd = new FormData();
  fd.append('first_name', input.first_name);
  fd.append('last_name', input.last_name);
  if (input.gender) fd.append('gender', input.gender);
  if (input.date_of_birth) fd.append('date_of_birth', input.date_of_birth);
  if (input.birth_place) fd.append('birth_place', input.birth_place);
  if (input.admission_number) fd.append('admission_number', input.admission_number);
  if (input.current_academic_year) fd.append('current_academic_year', String(input.current_academic_year));
  if (input.current_classroom) fd.append('current_classroom', String(input.current_classroom));
  if (input.photo) fd.append('photo', input.photo);
  return api<StudentProfile>('/student-profiles/', { method: 'POST', body: fd, auth: true });
}

export interface ParentLinkInput {
  parent: number;
  student: number;
  relationship_type?: string;
  is_primary_contact?: boolean;
  receives_billing?: boolean;
  pickup_authorized?: boolean;
}
/** POST /api/parent-student-relations/ — links a PARENT user to a student. */
export const linkParentStudent = (body: ParentLinkInput) =>
  api('/parent-student-relations/', { method: 'POST', body, auth: true });

/** A parent⇄student relation (the backend has no DELETE — change via PATCH). */
export interface ParentRelation {
  id: number; parent: number; parent_full_name: string; parent_email?: string | null;
  student: number; student_full_name?: string; relationship_type: string;
  is_primary_contact: boolean; receives_billing: boolean; pickup_authorized: boolean;
}
export const fetchStudentRelations = (studentId: number) =>
  api<{ results: ParentRelation[] }>(`/parent-student-relations/?student=${studentId}&page_size=100`, { auth: true });
/** Relations of a PARENT user → the students (children) linked to them. */
export const fetchParentRelations = (parentUserId: number) =>
  api<{ results: ParentRelation[] }>(`/parent-student-relations/?parent=${parentUserId}&page_size=100`, { auth: true });
/** A single student profile by its id (for opening a child's detail). */
export const fetchStudentProfile = (id: number) =>
  api<StudentProfileFull>(`/student-profiles/${id}/`, { auth: true });
export const updateParentStudent = (id: number, body: Partial<ParentLinkInput>) =>
  api<ParentRelation>(`/parent-student-relations/${id}/`, { method: 'PATCH', body, auth: true });

/** PATCH /api/student-profiles/{id}/ — attach the optional STUDENT login account. */
export const setStudentUser = (profileId: number, userId: number) =>
  api<StudentProfile>(`/student-profiles/${profileId}/`, { method: 'PATCH', body: { user: userId }, auth: true });

/* --------------------------- Users list (memberships) --------------------------- */

/** A school user, via SchoolMembershipSerializer. */
export interface Membership {
  id: number;
  user: number;
  user_full_name: string;
  user_email: string;
  user_role: string;
  job_title: string;
  is_primary: boolean;
  is_active: boolean;
  created_at: string;
}

export type FilterParams = Record<string, string>;
const PAGE_SIZE = 15;
export const USERS_PAGE_SIZE = PAGE_SIZE;

const query = (params?: FilterParams) =>
  params
    ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('')
    : '';

/** GET /api/school-memberships/ — all users of the school (role/active/search filters). */
export const fetchMemberships = (page = 1, params?: FilterParams) =>
  api<Page<Membership>>(`/school-memberships/?page_size=${PAGE_SIZE}&page=${page}${query(params)}`, { auth: true });

/** Matching count for a membership filter (for KPI cards). */
export async function countMemberships(params?: FilterParams): Promise<number> {
  const res = await api<{ count: number }>(`/school-memberships/?page_size=1${query(params)}`, { auth: true });
  return res.count;
}

/** Editable membership fields (the endpoint has no DELETE — deactivate instead). */
export interface MembershipUpdate {
  job_title?: string;
  is_active?: boolean;
  is_primary?: boolean;
  notes?: string;
}
export const updateMembership = (id: number, body: MembershipUpdate) =>
  api<Membership>(`/school-memberships/${id}/`, { method: 'PATCH', body, auth: true });

/** User account (personal info) — editable by director/administrator. */
export interface UserAccount { id: number; first_name: string; last_name: string; email: string; phone_number: string | null; role: string }
export interface UserAccountUpdate { first_name?: string; last_name?: string; email?: string; phone_number?: string }
export const fetchUser = (id: number) => api<UserAccount>(`/users/${id}/`, { auth: true });
export const updateUser = (id: number, body: UserAccountUpdate) =>
  api<UserAccount>(`/users/${id}/`, { method: 'PATCH', body, auth: true });

/** Student profile linked to a user account (for editing student rows). */
export interface StudentProfileFull {
  id: number; first_name: string; last_name: string; gender: string; date_of_birth: string | null; birth_place: string;
  admission_number: string; transport_required: boolean; canteen_required: boolean; special_notes: string; is_active: boolean;
  points?: number; rank?: string; massar_student_id?: string | null; preferred_name?: string; current_classroom_name?: string | null;
}
export const fetchStudentProfileByUser = async (userId: number): Promise<StudentProfileFull | null> => {
  const r = await api<{ results: StudentProfileFull[] }>(`/student-profiles/?user=${userId}&page_size=1`, { auth: true });
  return r.results[0] ?? null;
};
export const updateStudentProfile = (id: number, body: Partial<StudentProfileFull>) =>
  api<StudentProfileFull>(`/student-profiles/${id}/`, { method: 'PATCH', body, auth: true });
