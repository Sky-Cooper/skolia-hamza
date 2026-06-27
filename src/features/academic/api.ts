import { api } from '../../lib/api';
import type { Page } from '../../lib/usePaginatedList';

export interface Option { value: number; label: string }
export const ACADEMIC_PAGE_SIZE = 15;
export type Params = Record<string, string>;
const q = (p?: Params) =>
  p ? Object.entries(p).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

/* ------------------------------ Academic years ------------------------------ */
export interface AcademicYear { id: number; name: string; start_date: string; end_date: string; is_current: boolean; is_active: boolean; created_at: string }
export interface AcademicYearInput { name: string; start_date: string; end_date: string; is_current?: boolean; is_active?: boolean }
export const fetchYears = (page = 1, params?: Params) =>
  api<Page<AcademicYear>>(`/academic-years/?page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });
export const fetchAllYears = () => api<Page<AcademicYear>>('/academic-years/?page_size=500', { auth: true });
export const createYear = (b: AcademicYearInput) => api<AcademicYear>('/academic-years/', { method: 'POST', body: b, auth: true });
export const updateYear = (id: number, b: Partial<AcademicYearInput>) => api<AcademicYear>(`/academic-years/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteYear = (id: number) => api<void>(`/academic-years/${id}/`, { method: 'DELETE', auth: true });
export async function countYears(params?: Params): Promise<number> {
  const r = await api<{ count: number }>(`/academic-years/?page_size=1${q(params)}`, { auth: true });
  return r.count;
}

/* ---------------------------------- Terms ---------------------------------- */
export interface Term { id: number; academic_year: number; name: string; term_type: string; start_date: string; end_date: string; is_active: boolean }
export interface TermInput { academic_year: number; name: string; term_type: string; start_date: string; end_date: string; is_active?: boolean }
export const fetchTerms = (yearId: number) => api<Page<Term>>(`/terms/?academic_year=${yearId}&page_size=100`, { auth: true });
export const fetchTermsList = (yearId: number, page = 1, params?: Params) =>
  api<Page<Term>>(`/terms/?academic_year=${yearId}&page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });
export const fetchAllTerms = () => api<Page<Term>>('/terms/?page_size=500', { auth: true });
export const createTerm = (b: TermInput) => api<Term>('/terms/', { method: 'POST', body: b, auth: true });
export const updateTerm = (id: number, b: Partial<TermInput>) => api<Term>(`/terms/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteTerm = (id: number) => api<void>(`/terms/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------- Grade levels ------------------------------- */
export interface GradeLevel {
  id: number; school: number; school_name: string;
  name: string; code: string; display_order: number;
  is_active: boolean; created_at: string;
}
export interface GradeLevelInput { name: string; code?: string; display_order?: number; is_active?: boolean }
export const fetchGradeLevels = (page = 1, params?: Params) =>
  api<Page<GradeLevel>>(`/grade-levels/?page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });
export const createGradeLevel = (b: GradeLevelInput) => api<GradeLevel>('/grade-levels/', { method: 'POST', body: b, auth: true });
export const updateGradeLevel = (id: number, b: Partial<GradeLevelInput>) => api<GradeLevel>(`/grade-levels/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteGradeLevel = (id: number) => api<void>(`/grade-levels/${id}/`, { method: 'DELETE', auth: true });
export async function countGradeLevels(params?: Params): Promise<number> {
  const r = await api<{ count: number }>(`/grade-levels/?page_size=1${q(params)}`, { auth: true });
  return r.count;
}

/* -------------------------------- Classrooms -------------------------------- */
export interface Classroom {
  id: number; academic_year: number; grade_level: number; grade_level_name: string;
  homeroom_teacher: number | null; homeroom_teacher_name: string | null;
  name: string; building: string; room_number: string; capacity: number; is_active: boolean;
}
export interface ClassroomInput {
  academic_year: number; grade_level: number; homeroom_teacher?: number | null;
  name: string; building?: string; room_number?: string; capacity?: number; is_active?: boolean;
}
export const fetchClassrooms = (yearId: number) => api<Page<Classroom>>(`/classrooms/?academic_year=${yearId}&page_size=100`, { auth: true });
/** All classrooms of the school (to enrich affectations with building/room/prof). */
export const fetchAllClassrooms = () => api<Page<Classroom>>('/classrooms/?page_size=500', { auth: true });
/** Map classroomId → enrolled student count (effectif), from one student fetch. */
export const fetchClassroomCounts = async (): Promise<Record<number, number>> => {
  const r = await api<Page<StudentLite>>('/student-profiles/?page_size=1000', { auth: true });
  const m: Record<number, number> = {};
  r.results.forEach((s) => { if (s.current_classroom) m[s.current_classroom] = (m[s.current_classroom] || 0) + 1; });
  return m;
};
export const fetchClassroomsByNiveau = (yearId: number, gradeLevelId: number) =>
  api<Page<Classroom>>(`/classrooms/?academic_year=${yearId}&grade_level=${gradeLevelId}&page_size=100`, { auth: true });
export const fetchClassroomsList = (yearId: number, gradeLevelId: number, page = 1, params?: Params) =>
  api<Page<Classroom>>(`/classrooms/?academic_year=${yearId}&grade_level=${gradeLevelId}&page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });
export const fetchAllGradeLevels = () => api<Page<GradeLevel>>('/grade-levels/?page_size=200&ordering=display_order', { auth: true });
export const createClassroom = (b: ClassroomInput) => api<Classroom>('/classrooms/', { method: 'POST', body: b, auth: true });
export const updateClassroom = (id: number, b: Partial<ClassroomInput>) => api<Classroom>(`/classrooms/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteClassroom = (id: number) => api<void>(`/classrooms/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------- Subjects (catalog) ------------------------------- */
export interface Subject {
  id: number; school: number; school_name: string;
  name: string; code: string; default_coefficient: string;
  language: string; is_core: boolean; is_active: boolean; created_at: string;
}
export interface SubjectInput { name: string; code?: string; default_coefficient?: string; language?: string; is_core?: boolean; is_active?: boolean }
export const fetchSubjects = (page = 1, params?: Params) =>
  api<Page<Subject>>(`/subjects/?page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });
export const createSubject = (b: SubjectInput) => api<Subject>('/subjects/', { method: 'POST', body: b, auth: true });
export async function countSubjects(params?: Params): Promise<number> {
  const r = await api<{ count: number }>(`/subjects/?page_size=1${q(params)}`, { auth: true });
  return r.count;
}
export const SUBJECT_LANGUAGES = [
  { value: 'AR', label: 'Arabe' }, { value: 'FR', label: 'Français' }, { value: 'EN', label: 'Anglais' },
];
export const subjectLanguageLabel = (v: string) => SUBJECT_LANGUAGES.find((l) => l.value === v)?.label ?? '—';

/* ----------------------------- Classroom subjects ---------------------------- */
export interface ClassroomSubject {
  id: number; classroom: number; classroom_name: string; subject: number; subject_name: string;
  teacher: number | null; teacher_name: string | null; coefficient: string; is_active: boolean;
}
export interface ClassroomSubjectInput { classroom: number; subject: number; teacher?: number | null; coefficient?: string; is_active?: boolean }
export const fetchClassroomSubjects = (classroomId: number) => api<Page<ClassroomSubject>>(`/classroom-subjects/?classroom=${classroomId}&page_size=100`, { auth: true });
export const fetchClassroomSubjectsBySubject = (subjectId: number, page = 1, params?: Params) =>
  api<Page<ClassroomSubject>>(`/classroom-subjects/?subject=${subjectId}&page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });
export const fetchClassroomSubjectsByTeacher = (teacherId: number) =>
  api<Page<ClassroomSubject>>(`/classroom-subjects/?teacher=${teacherId}&page_size=200`, { auth: true });
export const fetchAllClassroomSubjects = () => api<Page<ClassroomSubject>>('/classroom-subjects/?page_size=500', { auth: true });
export const fetchClassroomSubjectsList = (classroomId: number, page = 1, params?: Params) =>
  api<Page<ClassroomSubject>>(`/classroom-subjects/?classroom=${classroomId}&page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });
export const createClassroomSubject = (b: ClassroomSubjectInput) => api<ClassroomSubject>('/classroom-subjects/', { method: 'POST', body: b, auth: true });
export const updateClassroomSubject = (id: number, b: Partial<ClassroomSubjectInput>) => api<ClassroomSubject>(`/classroom-subjects/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteClassroomSubject = (id: number) => api<void>(`/classroom-subjects/${id}/`, { method: 'DELETE', auth: true });

/* --------------------------------- Students --------------------------------- */
export interface StudentLite {
  id: number; first_name: string; last_name: string;
  gender: string; date_of_birth: string | null; current_classroom: number | null;
  preferred_name?: string; birth_place?: string; admission_number?: string;
  transport_required?: boolean; canteen_required?: boolean; special_notes?: string;
  is_active?: boolean; current_academic_year?: number | null;
  points?: number; rank?: string; massar_student_id?: string | null;
}

/* ----- Student-related records for the rich detail (read-only summaries) ----- */
export interface AttendanceRow { id: number; status: string; session_date: string | null; subject_name: string | null; notes: string }
export interface IncidentRow { id: number; title: string; description: string; severity: string; created_at: string }
export interface GoldenRow { id: number; points: number; reason: string; created_at: string }
export const fetchStudentAttendance = (studentId: number) => api<Page<AttendanceRow>>(`/attendance-records/?student=${studentId}&page_size=500`, { auth: true });
export const fetchStudentIncidents = (studentId: number) => api<Page<IncidentRow>>(`/behavior-incidents/?student=${studentId}&page_size=200&ordering=-created_at`, { auth: true });
export const fetchStudentGoldenPoints = (studentId: number) => api<Page<GoldenRow>>(`/golden-point-transactions/?student=${studentId}&page_size=200&ordering=-created_at`, { auth: true });

export interface TransportRow { id: number; bus_name: string | null; pickup_route_name: string | null; dropoff_route_name: string | null; pickup_stop_name: string | null; dropoff_stop_name: string | null; status: string; is_active: boolean }
export const fetchStudentTransport = (studentId: number) => api<Page<TransportRow>>(`/student-transport-assignments/?student=${studentId}&page_size=20`, { auth: true });
export interface ClubRow { id: number; club_name: string; status: string }
export const fetchStudentClubs = (studentId: number) => api<Page<ClubRow>>(`/club-enrollments/?student=${studentId}&page_size=50`, { auth: true });
export interface MealRow { id: number; meal_name: string; meal_date: string; quantity: number; total_amount: string; status: string }
export const fetchStudentMeals = (studentId: number) => api<Page<MealRow>>(`/meal-orders/?student=${studentId}&page_size=50&ordering=-meal_date`, { auth: true });
export interface StudentInput {
  first_name: string; last_name: string;
  current_classroom?: number | null; current_academic_year?: number | null;
  gender?: string; date_of_birth?: string | null; admission_number?: string;
  preferred_name?: string; birth_place?: string;
  transport_required?: boolean; canteen_required?: boolean; special_notes?: string; is_active?: boolean;
}
export const createStudent = (b: StudentInput) => api<StudentLite>('/student-profiles/', { method: 'POST', body: b, auth: true });
export const updateStudent = (id: number, b: Partial<StudentInput>) => api<StudentLite>(`/student-profiles/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteStudent = (id: number) => api<void>(`/student-profiles/${id}/`, { method: 'DELETE', auth: true });
export const fetchStudentsByYear = (yearId: number) =>
  api<Page<StudentLite>>(`/student-profiles/?current_academic_year=${yearId}&page_size=300`, { auth: true });
export const fetchStudentsList = (classId: number, page = 1, params?: Params) =>
  api<Page<StudentLite>>(`/student-profiles/?current_classroom=${classId}&page_size=${ACADEMIC_PAGE_SIZE}&page=${page}${q(params)}`, { auth: true });

/** All students of the school (for the "assign existing student to a class" picker). */
export const fetchStudentOptions = async (): Promise<Array<Option & { current_classroom: number | null }>> => {
  const r = await api<Page<StudentLite>>('/student-profiles/?page_size=500&ordering=last_name', { auth: true });
  return r.results.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name}`, current_classroom: s.current_classroom }));
};

/* ----- Classroom seats: assigning a seat sets the student's current_classroom ----- */
export interface ClassroomSeat { id: number; classroom: number; student: number | null; student_name: string | null; seat_number: number }
export interface ClassroomSeatInput { classroom: number; student: number; seat_number: number; row_number?: number; column_number?: number }
export const fetchClassroomSeats = (classroomId: number) => api<Page<ClassroomSeat>>(`/classroom-seats/?classroom=${classroomId}&page_size=200`, { auth: true });
export const createClassroomSeat = (b: ClassroomSeatInput) => api<ClassroomSeat>('/classroom-seats/', { method: 'POST', body: b, auth: true });
export const fetchStudentsByClass = (classId: number) =>
  api<Page<StudentLite>>(`/student-profiles/?current_classroom=${classId}&page_size=200`, { auth: true });

/* --------------------------------- Options ---------------------------------- */
const listOpts = async (path: string, map: (r: Record<string, unknown>) => Option): Promise<Option[]> => {
  const res = await api<Page<Record<string, unknown>>>(path, { auth: true });
  return res.results.map(map);
};
export const fetchGradeLevelOptions = () => listOpts('/grade-levels/?page_size=100', (r) => ({ value: r.id as number, label: r.name as string }));
export const fetchSubjectOptions = () => listOpts('/subjects/?page_size=100', (r) => ({ value: r.id as number, label: r.name as string }));
export const fetchTeacherOptions = () =>
  listOpts('/contactable-users/?role=TEACHER&page_size=100', (r) => ({ value: r.id as number, label: (r.full_name as string) || `${r.first_name} ${r.last_name}` }));
