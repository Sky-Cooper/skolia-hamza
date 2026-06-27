import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';

export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string; note?: string }
export type FilterParams = Record<string, string>;

export const PED_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${PED_PAGE_SIZE}&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

/* --------------------------------- Choices --------------------------------- */
export const DAYS = [
  { value: 'MONDAY', label: 'Lundi' }, { value: 'TUESDAY', label: 'Mardi' }, { value: 'WEDNESDAY', label: 'Mercredi' },
  { value: 'THURSDAY', label: 'Jeudi' }, { value: 'FRIDAY', label: 'Vendredi' }, { value: 'SATURDAY', label: 'Samedi' }, { value: 'SUNDAY', label: 'Dimanche' },
];
export const ENROLLMENT_STATUS = [
  { value: 'PENDING', label: 'En attente' }, { value: 'ACTIVE', label: 'Actif' }, { value: 'COMPLETED', label: 'Terminé' },
  { value: 'SUSPENDED', label: 'Suspendu' }, { value: 'WITHDRAWN', label: 'Retiré' },
];

/* ---------------------------------- Clubs ---------------------------------- */
export interface Club {
  id: number; school: number; school_name: string; academic_year: number; academic_year_name: string;
  instructor: number | null; instructor_full_name: string | null; name: string; description: string;
  day_of_week: string; start_time: string | null; end_time: string | null; fee: string; capacity: number | null;
  is_active: boolean; created_at?: string; updated_at?: string;
}
export interface ClubInput {
  academic_year: number; instructor?: number | null; name: string; description?: string;
  day_of_week?: string; start_time?: string | null; end_time?: string | null; fee?: string; capacity?: number | null; is_active?: boolean;
}
export const fetchClubs = (page = 1, params?: FilterParams) =>
  api<Paginated<Club>>(`/clubs/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllClubs = () => api<Paginated<Club>>('/clubs/?page_size=500&ordering=name', { auth: true });
export const createClub = (b: ClubInput) => api<Club>('/clubs/', { method: 'POST', body: b, auth: true });
export const updateClub = (id: number, b: Partial<ClubInput>) => api<Club>(`/clubs/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteClub = (id: number) => api<void>(`/clubs/${id}/`, { method: 'DELETE', auth: true });

export interface ClubEnrollment {
  id: number; club: number; club_name: string; student: number; student_full_name: string;
  enrolled_by: number | null; enrolled_by_full_name: string | null; status: string; created_at?: string;
}
export const fetchClubEnrollments = (clubId: number) =>
  api<Paginated<ClubEnrollment>>(`/club-enrollments/?club=${clubId}&page_size=300&ordering=-created_at`, { auth: true });
export const fetchAllClubEnrollments = () => api<Paginated<ClubEnrollment>>('/club-enrollments/?page_size=1000', { auth: true });
export const createClubEnrollment = (b: { club: number; student: number; status: string }) =>
  api<ClubEnrollment>('/club-enrollments/', { method: 'POST', body: b, auth: true });
export const updateClubEnrollment = (id: number, b: { status: string }) =>
  api<ClubEnrollment>(`/club-enrollments/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteClubEnrollment = (id: number) => api<void>(`/club-enrollments/${id}/`, { method: 'DELETE', auth: true });

/* -------------------------------- Événements -------------------------------- */
export const EVENT_TYPES = [
  { value: 'SCHOOL_EVENT', label: 'Événement' }, { value: 'FIELD_TRIP', label: 'Sortie' }, { value: 'MEETING', label: 'Réunion' },
  { value: 'CAMPAIGN', label: 'Campagne' }, { value: 'EXAM', label: 'Examen' }, { value: 'CLUB_ACTIVITY', label: 'Activité club' },
];
export const CONSENT_STATUS = [
  { value: 'PENDING', label: 'En attente' }, { value: 'APPROVED', label: 'Approuvé' }, { value: 'DECLINED', label: 'Refusé' },
];
export const PAY_STATUS = [
  { value: 'PENDING', label: 'En attente' }, { value: 'SUCCESS', label: 'Payé' }, { value: 'FAILED', label: 'Échec' }, { value: 'REFUNDED', label: 'Remboursé' },
];
export interface SchoolEvent {
  id: number; school: number; academic_year: number; academic_year_name: string;
  created_by: number | null; created_by_full_name: string | null; target_classroom: number | null; target_classroom_name: string | null;
  title: string; description: string; event_type: string; start_at: string | null; end_at: string | null;
  location: string; contribution_amount: string; requires_consent: boolean; is_active: boolean; created_at?: string;
}
export interface EventInput {
  academic_year: number; target_classroom?: number | null; title: string; description?: string; event_type: string;
  start_at?: string | null; end_at?: string | null; location?: string; contribution_amount?: string; requires_consent?: boolean; is_active?: boolean;
}
export const fetchEvents = (page = 1, params?: FilterParams) =>
  api<Paginated<SchoolEvent>>(`/school-events/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllEvents = () => api<Paginated<SchoolEvent>>('/school-events/?page_size=500&ordering=-start_at', { auth: true });
export const createEvent = (b: EventInput) => api<SchoolEvent>('/school-events/', { method: 'POST', body: b, auth: true });
export const updateEvent = (id: number, b: Partial<EventInput>) => api<SchoolEvent>(`/school-events/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteEvent = (id: number) => api<void>(`/school-events/${id}/`, { method: 'DELETE', auth: true });

export interface EventParticipation {
  id: number; event: number; event_title: string; student: number; student_full_name: string;
  parent: number | null; parent_full_name: string | null; consent_status: string; payment_status: string;
  amount_paid: string; note: string; created_at?: string;
}
export const fetchParticipations = (eventId: number) =>
  api<Paginated<EventParticipation>>(`/event-participations/?event=${eventId}&page_size=300&ordering=-created_at`, { auth: true });
export const fetchAllParticipations = () => api<Paginated<EventParticipation>>('/event-participations/?page_size=1000', { auth: true });
export const createParticipation = (b: { event: number; student: number; parent?: number | null; consent_status?: string; payment_status?: string; amount_paid?: string; note?: string }) =>
  api<EventParticipation>('/event-participations/', { method: 'POST', body: b, auth: true });
export const updateParticipation = (id: number, b: Record<string, unknown>) =>
  api<EventParticipation>(`/event-participations/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteParticipation = (id: number) => api<void>(`/event-participations/${id}/`, { method: 'DELETE', auth: true });

/* ---------------------------------- Devoirs ---------------------------------- */
export const SUBMISSION_STATUS = [
  { value: 'SUBMITTED', label: 'Rendu' }, { value: 'LATE', label: 'En retard' }, { value: 'REVIEWED', label: 'Corrigé' },
];
export const ATTACHMENT_POLICY = [
  { value: 'DISABLED', label: 'Désactivée' }, { value: 'OPTIONAL', label: 'Optionnelle' }, { value: 'REQUIRED', label: 'Obligatoire' },
];
export interface Homework {
  id: number; school: number; academic_year: number; academic_year_name: string;
  classroom: number; classroom_name: string; subject: number; subject_name: string;
  created_by: number | null; created_by_full_name: string | null;
  title: string; instructions: string; due_at: string | null; attachment_policy: string; max_file_size_mb: number;
  published_at: string | null; is_active: boolean; created_at?: string;
}
export interface HomeworkInput {
  academic_year: number; classroom: number; subject: number; title: string; instructions?: string;
  due_at?: string | null; attachment_policy?: string; published_at?: string | null; is_active?: boolean;
}
export const fetchHomework = (page = 1, params?: FilterParams) =>
  api<Paginated<Homework>>(`/homework-assignments/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllHomework = () => api<Paginated<Homework>>('/homework-assignments/?page_size=500&ordering=-due_at', { auth: true });
export const createHomework = (b: HomeworkInput) => api<Homework>('/homework-assignments/', { method: 'POST', body: b, auth: true });
export const updateHomework = (id: number, b: Partial<HomeworkInput>) => api<Homework>(`/homework-assignments/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteHomework = (id: number) => api<void>(`/homework-assignments/${id}/`, { method: 'DELETE', auth: true });

export interface Submission {
  id: number; homework: number; homework_title: string; student: number; student_full_name: string;
  status: string; text_response: string; submitted_at: string | null; graded_at: string | null;
  score: string | null; feedback: string; created_at?: string;
}
export const fetchSubmissions = (homeworkId: number) =>
  api<Paginated<Submission>>(`/homework-submissions/?homework=${homeworkId}&page_size=300&ordering=-submitted_at`, { auth: true });
export const fetchAllSubmissions = () => api<Paginated<Submission>>('/homework-submissions/?page_size=1000', { auth: true });
export const updateSubmission = (id: number, b: Record<string, unknown>) =>
  api<Submission>(`/homework-submissions/${id}/`, { method: 'PATCH', body: b, auth: true });

/* -------------------------------- Évaluations -------------------------------- */
export const ASSESSMENT_TYPES = [
  { value: 'QUIZ', label: 'Contrôle' }, { value: 'EXAM', label: 'Examen' }, { value: 'ORAL', label: 'Oral' },
  { value: 'HOMEWORK', label: 'Devoir maison' }, { value: 'PROJECT', label: 'Projet' },
];
export interface Assessment {
  id: number; school: number; academic_year: number; academic_year_name: string; term: number | null; term_name: string | null;
  classroom: number; classroom_name: string; subject: number; subject_name: string;
  created_by: number | null; created_by_full_name: string | null;
  title: string; description: string; topics: string; assessment_type: string; max_score: string; coefficient: string;
  due_date: string | null; published_at: string | null; is_active: boolean; created_at?: string;
}
export interface AssessmentInput {
  academic_year: number; term?: number | null; classroom: number; subject: number; title: string; description?: string; topics?: string;
  assessment_type: string; max_score?: string; coefficient?: string; due_date?: string | null; published_at?: string | null; is_active?: boolean;
}
export const fetchAssessments = (page = 1, params?: FilterParams) =>
  api<Paginated<Assessment>>(`/assessments/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllAssessments = () => api<Paginated<Assessment>>('/assessments/?page_size=500&ordering=-due_date', { auth: true });
export const createAssessment = (b: AssessmentInput) => api<Assessment>('/assessments/', { method: 'POST', body: b, auth: true });
export const updateAssessment = (id: number, b: Partial<AssessmentInput>) => api<Assessment>(`/assessments/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteAssessment = (id: number) => api<void>(`/assessments/${id}/`, { method: 'DELETE', auth: true });

export interface AssessmentResult {
  id: number; assessment: number; assessment_title: string; student: number; student_full_name: string;
  graded_by: number | null; graded_by_full_name: string | null; max_score: string; score: string | null; remarks: string; created_at?: string;
}
export const fetchResults = (assessmentId: number) =>
  api<Paginated<AssessmentResult>>(`/student-assessment-results/?assessment=${assessmentId}&page_size=300&ordering=-score`, { auth: true });
export const fetchAllResults = () => api<Paginated<AssessmentResult>>('/student-assessment-results/?page_size=1000', { auth: true });
export const createResult = (b: { assessment: number; student: number; score?: number | null; remarks?: string }) =>
  api<AssessmentResult>('/student-assessment-results/', { method: 'POST', body: b, auth: true });
export const updateResult = (id: number, b: Record<string, unknown>) =>
  api<AssessmentResult>(`/student-assessment-results/${id}/`, { method: 'PATCH', body: b, auth: true });

interface TermRow { id: number; name: string; academic_year: number }
export interface TermOption extends Option { year: number }
export async function fetchTermOptions(): Promise<TermOption[]> {
  const r = await api<Paginated<TermRow>>('/terms/?page_size=100', { auth: true });
  return r.results.map((t) => ({ value: t.id, label: t.name, year: t.academic_year }));
}

/* --------------------------------- Soutien --------------------------------- */
export interface RemediationGroup {
  id: number; school: number; academic_year: number; academic_year_name: string;
  classroom: number; classroom_name: string; subject: number; subject_name: string;
  teacher: number | null; teacher_full_name: string | null; title: string; reason: string;
  generated_by_ai: boolean; recommended_materials: string; is_active: boolean; members_count: number; created_at?: string;
}
export interface RemediationInput {
  academic_year: number; classroom: number; subject: number; teacher?: number | null; title: string;
  reason?: string; recommended_materials?: string; is_active?: boolean;
}
export const fetchRemediation = (page = 1, params?: FilterParams) =>
  api<Paginated<RemediationGroup>>(`/remediation-groups/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllRemediation = () => api<Paginated<RemediationGroup>>('/remediation-groups/?page_size=500&ordering=-created_at', { auth: true });
export const createRemediation = (b: RemediationInput) => api<RemediationGroup>('/remediation-groups/', { method: 'POST', body: b, auth: true });
export const updateRemediation = (id: number, b: Partial<RemediationInput>) => api<RemediationGroup>(`/remediation-groups/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteRemediation = (id: number) => api<void>(`/remediation-groups/${id}/`, { method: 'DELETE', auth: true });

export interface RemediationMember {
  id: number; group: number; student: number; student_full_name: string; notes: string; created_at?: string;
}
export const fetchRemediationMembers = (groupId: number) =>
  api<Paginated<RemediationMember>>(`/remediation-group-members/?group=${groupId}&page_size=300&ordering=-created_at`, { auth: true });
export const createRemediationMember = (b: { group: number; student: number; notes?: string }) =>
  api<RemediationMember>('/remediation-group-members/', { method: 'POST', body: b, auth: true });
export const deleteRemediationMember = (id: number) => api<void>(`/remediation-group-members/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------ Emploi du temps ------------------------------ */
export interface TimetableEntry {
  id: number; timetable: number; classroom_subject: number; classroom_subject_name: string; teacher_full_name: string | null;
  day_of_week: string; start_time: string | null; end_time: string | null; room_label: string; notes: string; is_active: boolean;
}
export interface Timetable {
  id: number; school: number; academic_year: number; academic_year_name: string; classroom: number; classroom_name: string;
  published_by: number | null; published_by_full_name: string | null; title: string;
  effective_from: string | null; effective_to: string | null; is_published: boolean; notes: string;
  entries: TimetableEntry[]; is_active: boolean; created_at?: string;
}
export interface TimetableInput {
  academic_year: number; classroom: number; title: string; effective_from?: string | null; effective_to?: string | null;
  is_published?: boolean; notes?: string; is_active?: boolean;
}
export const fetchTimetables = (page = 1, params?: FilterParams) =>
  api<Paginated<Timetable>>(`/class-timetables/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllTimetables = () => api<Paginated<Timetable>>('/class-timetables/?page_size=500&ordering=-created_at', { auth: true });
export const createTimetable = (b: TimetableInput) => api<Timetable>('/class-timetables/', { method: 'POST', body: b, auth: true });
export const updateTimetable = (id: number, b: Partial<TimetableInput>) => api<Timetable>(`/class-timetables/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteTimetable = (id: number) => api<void>(`/class-timetables/${id}/`, { method: 'DELETE', auth: true });

export interface EntryInput {
  timetable: number; classroom_subject: number; day_of_week: string; start_time?: string | null; end_time?: string | null; room_label?: string; notes?: string; is_active?: boolean;
}
export const fetchEntries = (timetableId: number) =>
  api<Paginated<TimetableEntry>>(`/timetable-entries/?timetable=${timetableId}&page_size=300`, { auth: true });
export const createEntry = (b: EntryInput) => api<TimetableEntry>('/timetable-entries/', { method: 'POST', body: b, auth: true });
export const updateEntry = (id: number, b: Partial<EntryInput>) => api<TimetableEntry>(`/timetable-entries/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteEntry = (id: number) => api<void>(`/timetable-entries/${id}/`, { method: 'DELETE', auth: true });

export interface CsOption extends Option { classroom: number }
export async function fetchClassroomSubjectsFull(): Promise<CsOption[]> {
  const r = await api<Paginated<{ id: number; classroom: number; subject_name: string; teacher_name: string | null }>>('/classroom-subjects/?page_size=500&is_active=true', { auth: true });
  return r.results.map((cs) => ({ value: cs.id, label: `${cs.subject_name}${cs.teacher_name ? ` · ${cs.teacher_name}` : ''}`, classroom: cs.classroom }));
}

/* --------------------------------- Options --------------------------------- */
export interface SubjectOption extends Option { classroom: number; teacher: number | null; teacher_name: string | null }
export async function fetchClassroomSubjectOptions(): Promise<SubjectOption[]> {
  const r = await api<Paginated<{ id: number; classroom: number; subject: number; subject_name: string; teacher: number | null; teacher_name: string | null }>>('/classroom-subjects/?page_size=500&is_active=true', { auth: true });
  return r.results.map((cs) => ({ value: cs.subject, label: cs.subject_name, classroom: cs.classroom, teacher: cs.teacher, teacher_name: cs.teacher_name }));
}
/* ------------------------------- Inscriptions ------------------------------- */
export interface Enrollment {
  id: number; school: number; student: number; student_full_name: string;
  academic_year: number; academic_year_name: string; classroom: number | null; classroom_name: string | null;
  tuition_plan: number | null; tuition_plan_name: string | null; status: string;
  start_date: string | null; end_date: string | null; notes: string; created_at?: string;
}
export interface EnrollmentInput {
  student: number; academic_year: number; classroom?: number | null; tuition_plan?: number | null;
  status?: string; start_date?: string | null; end_date?: string | null; notes?: string;
}
export const fetchEnrollments = (page = 1, params?: FilterParams) =>
  api<Paginated<Enrollment>>(`/enrollments/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllEnrollments = () => api<Paginated<Enrollment>>('/enrollments/?page_size=1000&ordering=-created_at', { auth: true });
export const createEnrollment = (b: EnrollmentInput) => api<Enrollment>('/enrollments/', { method: 'POST', body: b, auth: true });
export const updateEnrollment = (id: number, b: Partial<EnrollmentInput>) => api<Enrollment>(`/enrollments/${id}/`, { method: 'PATCH', body: b, auth: true });

interface PlanRow { id: number; name: string }
export async function fetchTuitionPlanOptions(): Promise<Option[]> {
  const r = await api<Paginated<PlanRow>>('/tuition-plans/?page_size=200', { auth: true });
  return r.results.map((p) => ({ value: p.id, label: p.name }));
}

interface ClassRow { id: number; name: string }
export async function fetchClassroomOptions(): Promise<Option[]> {
  const r = await api<Paginated<ClassRow>>('/classrooms/?page_size=200', { auth: true });
  return r.results.map((c) => ({ value: c.id, label: c.name }));
}
interface ParentRow { user: number; user_full_name: string | null; user_role: string }
export async function fetchParentOptions(): Promise<Option[]> {
  const r = await api<Paginated<ParentRow>>('/school-memberships/?page_size=400&is_active=true&user_role=PARENT', { auth: true });
  const seen = new Set<number>();
  return r.results.filter((m) => m.user && !seen.has(m.user) && seen.add(m.user)).map((m) => ({ value: m.user, label: m.user_full_name || `Parent #${m.user}` }));
}

// Parents linked to a given student (with the "payer" flag = receives_billing).
export interface ParentRelation { parent: number; parent_full_name: string; relationship_type: string; receives_billing: boolean; is_primary_contact: boolean }
export async function fetchParentsForStudent(studentId: number): Promise<ParentRelation[]> {
  const r = await api<Paginated<ParentRelation>>(`/parent-student-relations/?student=${studentId}&page_size=50`, { auth: true });
  return r.results.map((x) => ({ parent: x.parent, parent_full_name: x.parent_full_name, relationship_type: x.relationship_type, receives_billing: x.receives_billing, is_primary_contact: x.is_primary_contact }));
}

interface YearRow { id: number; name: string; is_current: boolean }
export async function fetchYearOptions(): Promise<Option[]> {
  const r = await api<Paginated<YearRow>>('/academic-years/?page_size=100&ordering=-start_date', { auth: true });
  return r.results.map((y) => ({ value: y.id, label: y.name, note: y.is_current ? 'En cours' : undefined }));
}
interface MembershipRow { user: number; user_full_name: string | null; user_role: string }
export async function fetchInstructorOptions(): Promise<(Option & { role: string })[]> {
  const r = await api<Paginated<MembershipRow>>('/school-memberships/?page_size=400&is_active=true', { auth: true });
  const seen = new Set<number>();
  return r.results
    .filter((m) => m.user && ['TEACHER', 'DIRECTOR', 'ADMINISTRATOR'].includes(m.user_role) && !seen.has(m.user) && seen.add(m.user))
    .map((m) => ({ value: m.user, label: m.user_full_name || `Utilisateur #${m.user}`, role: m.user_role }));
}
interface StudentRow { id: number; first_name: string; last_name: string }
export async function fetchStudentOptions(): Promise<Option[]> {
  const r = await api<Paginated<StudentRow>>('/student-profiles/?page_size=300&ordering=last_name', { auth: true });
  return r.results.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name}`.trim() }));
}
