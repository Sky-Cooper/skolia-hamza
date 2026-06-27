import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';

export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string; note?: string }

export type FilterParams = Record<string, string>;
export const TRANSPORT_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${TRANSPORT_PAGE_SIZE}&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

export const DIRECTIONS: { value: string; label: string }[] = [
  { value: 'PICKUP', label: 'Aller · ramassage' },
  { value: 'DROPOFF', label: 'Retour · dépose' },
];
export const directionLabel = (d: string) => DIRECTIONS.find((x) => x.value === d)?.label ?? d;
export const ASSIGN_STATUSES: { value: string; label: string }[] = [
  { value: 'ACTIVE', label: 'Actif' }, { value: 'PAUSED', label: 'En pause' }, { value: 'CANCELLED', label: 'Annulé' },
];

/* --------------------------------- Buses --------------------------------- */
export interface Bus {
  id: number; name: string; plate_number: string; capacity: number;
  driver: number | null; driver_name: string | null; driver_phone: string | null;
  monitor_name: string; monitor_phone: string; is_active: boolean; created_at?: string;
}
export interface BusInput {
  name: string; plate_number: string; capacity: number; driver?: number | null;
  monitor_name?: string; monitor_phone?: string; is_active?: boolean;
}
export const fetchBuses = (page = 1, params?: FilterParams) => api<Paginated<Bus>>(`/buses/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllBuses = () => api<Paginated<Bus>>('/buses/?page_size=200&ordering=name', { auth: true });
export const createBus = (b: BusInput) => api<Bus>('/buses/', { method: 'POST', body: b, auth: true });
export const updateBus = (id: number, b: Partial<BusInput>) => api<Bus>(`/buses/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteBus = (id: number) => api<void>(`/buses/${id}/`, { method: 'DELETE', auth: true });

/* --------------------------------- Stops --------------------------------- */
export interface BusStop {
  id: number; name: string; address: string; city: string; state: string; postal_code: string; country: string;
  latitude: string | null; longitude: string | null; geo_radius_meters: number | null; is_active: boolean; created_at?: string;
}
export interface BusStopInput {
  name: string; address?: string; city?: string; state?: string; postal_code?: string; country?: string;
  latitude?: string | null; longitude?: string | null; geo_radius_meters?: number | null; is_active?: boolean;
}
export const fetchStops = (page = 1, params?: FilterParams) => api<Paginated<BusStop>>(`/bus-stops/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllStops = () => api<Paginated<BusStop>>('/bus-stops/?page_size=300&ordering=name', { auth: true });
export const createStop = (b: BusStopInput) => api<BusStop>('/bus-stops/', { method: 'POST', body: b, auth: true });
export const updateStop = (id: number, b: Partial<BusStopInput>) => api<BusStop>(`/bus-stops/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteStop = (id: number) => api<void>(`/bus-stops/${id}/`, { method: 'DELETE', auth: true });

/* --------------------------------- Routes --------------------------------- */
export interface BusRoute {
  id: number; academic_year: number; academic_year_name: string; bus: number | null; bus_name: string | null;
  name: string; direction: string; start_time: string | null; end_time: string | null; is_active: boolean; created_at?: string;
}
export interface BusRouteInput {
  academic_year: number; bus?: number | null; name: string; direction: string;
  start_time?: string | null; end_time?: string | null; is_active?: boolean;
}
export const fetchRoutes = (page = 1, params?: FilterParams) => api<Paginated<BusRoute>>(`/bus-routes/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchRoutesByBus = (busId: number) => api<Paginated<BusRoute>>(`/bus-routes/?bus=${busId}&page_size=100&ordering=direction,start_time`, { auth: true });
export const fetchAllRoutes = () => api<Paginated<BusRoute>>('/bus-routes/?page_size=300&ordering=name', { auth: true });
export const createRoute = (b: BusRouteInput) => api<BusRoute>('/bus-routes/', { method: 'POST', body: b, auth: true });
export const updateRoute = (id: number, b: Partial<BusRouteInput>) => api<BusRoute>(`/bus-routes/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteRoute = (id: number) => api<void>(`/bus-routes/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------ Route stops ------------------------------ */
export interface RouteStop {
  id: number; route: number; route_name: string; route_direction: string;
  stop: number; stop_name: string; sequence: number; estimated_arrival_time: string | null; created_at?: string;
}
export interface RouteStopInput { route: number; stop: number; sequence: number; estimated_arrival_time?: string | null }
export const fetchRouteStops = (routeId: number) => api<Paginated<RouteStop>>(`/route-stops/?route=${routeId}&page_size=100&ordering=sequence`, { auth: true });
export const createRouteStop = (b: RouteStopInput) => api<RouteStop>('/route-stops/', { method: 'POST', body: b, auth: true });
export const updateRouteStop = (id: number, b: Partial<RouteStopInput>) => api<RouteStop>(`/route-stops/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteRouteStop = (id: number) => api<void>(`/route-stops/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------- Student assignments ------------------------- */
export interface TransportAssignment {
  id: number; student: number; student_full_name: string; academic_year: number; academic_year_name: string;
  bus: number | null; bus_name: string | null;
  pickup_route: number | null; pickup_route_name: string | null;
  dropoff_route: number | null; dropoff_route_name: string | null;
  pickup_stop: number | null; pickup_stop_name: string | null;
  dropoff_stop: number | null; dropoff_stop_name: string | null;
  status: string; is_active: boolean; created_at?: string;
}
export interface AssignmentInput {
  student: number; academic_year: number; bus?: number | null;
  pickup_route?: number | null; dropoff_route?: number | null;
  pickup_stop?: number | null; dropoff_stop?: number | null; status: string; is_active?: boolean;
}
export const fetchAssignments = (page = 1, params?: FilterParams) => api<Paginated<TransportAssignment>>(`/student-transport-assignments/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllAssignments = () => api<Paginated<TransportAssignment>>('/student-transport-assignments/?page_size=500', { auth: true });
export const createAssignment = (b: AssignmentInput) => api<TransportAssignment>('/student-transport-assignments/', { method: 'POST', body: b, auth: true });
export const updateAssignment = (id: number, b: Partial<AssignmentInput>) => api<TransportAssignment>(`/student-transport-assignments/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteAssignment = (id: number) => api<void>(`/student-transport-assignments/${id}/`, { method: 'DELETE', auth: true });
export async function countAssignments(params?: FilterParams): Promise<number> {
  const r = await api<{ count: number }>(`/student-transport-assignments/?page_size=1${filterQ(params)}`, { auth: true });
  return r.count;
}

/* --------------------------------- Options --------------------------------- */
interface MembershipRow { user: number; user_full_name: string; user_role: string }
export async function fetchDriverOptions(): Promise<Option[]> {
  const r = await api<Paginated<MembershipRow>>('/school-memberships/?user_role=DRIVER&is_active=true&page_size=200', { auth: true });
  const seen = new Set<number>();
  return r.results.filter((m) => !seen.has(m.user) && seen.add(m.user)).map((m) => ({ value: m.user, label: m.user_full_name }));
}
interface NamedRow { id: number; name: string; is_current?: boolean }
export async function fetchYearOptions(): Promise<Option[]> {
  const r = await api<Paginated<NamedRow>>('/academic-years/?page_size=100&ordering=-start_date', { auth: true });
  return r.results.map((y) => ({ value: y.id, label: y.name, ...(y.is_current ? { note: 'En cours' } : {}) }));
}
interface StudentRow { id: number; first_name: string; last_name: string }
export async function fetchStudentOptions(): Promise<Option[]> {
  const r = await api<Paginated<StudentRow>>('/student-profiles/?page_size=300&ordering=last_name', { auth: true });
  return r.results.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name}`.trim() }));
}
export async function fetchStopOptions(): Promise<Option[]> {
  const r = await fetchAllStops();
  return r.results.map((s) => ({ value: s.id, label: s.name, ...(s.city ? { note: s.city } : {}) }));
}
export async function fetchRouteOptions(): Promise<(Option & { direction: string; bus: number | null })[]> {
  const r = await fetchAllRoutes();
  return r.results.map((rt) => ({ value: rt.id, label: rt.name, direction: rt.direction, bus: rt.bus }));
}
export async function fetchBusOptions(): Promise<Option[]> {
  const r = await fetchAllBuses();
  return r.results.map((b) => ({ value: b.id, label: `${b.name} · ${b.plate_number}`, ...(b.driver_name ? { note: b.driver_name } : {}) }));
}

/* ===================== Daily route executions (suivi) ===================== */
export interface RouteExecution {
  id: number; route: number; route_name: string; route_direction: string;
  bus: number | null; bus_name: string | null; bus_plate: string | null;
  date: string; driver: number | null; driver_name: string | null;
  status: string; started_at: string | null; completed_at: string | null; created_at?: string;
}
export const EXEC_STATUSES: { value: string; label: string }[] = [
  { value: 'SCHEDULED', label: 'Programmée' }, { value: 'IN_PROGRESS', label: 'En cours' }, { value: 'COMPLETED', label: 'Terminée' },
];
export const fetchExecutions = (page = 1, params?: FilterParams) => api<Paginated<RouteExecution>>(`/daily-route-executions/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllExecutions = () => api<Paginated<RouteExecution>>('/daily-route-executions/?page_size=300&ordering=-date', { auth: true });

/* ----- Boarding logs (montée / dépose) ----- */
export interface BoardingLog {
  id: number; daily_execution: number; daily_execution_route_name: string;
  stop: number; stop_name: string; student: number; student_name: string; action: string; logged_at: string;
}
export const isDropoff = (a: string) => a === 'BOARD_OUT' || a === 'DROPOFF';
export const boardingLabel = (a: string) => (isDropoff(a) ? 'Dépose' : 'Montée');
export const fetchBoardingLogs = (executionId: number) =>
  api<Paginated<BoardingLog>>(`/boarding-logs/?daily_execution=${executionId}&page_size=300&ordering=logged_at`, { auth: true });

/* ===================== Exit queue (file de sortie / récupération) ===================== */
export interface ExitRequest {
  id: number; student: number; student_full_name: string; parent: number | null; parent_full_name: string | null;
  approved_by: number | null; approved_by_full_name: string | null; dismissed_by: number | null; dismissed_by_full_name: string | null;
  status: string; requested_at: string; approved_at: string | null; dismissed_at: string | null; verification_code: string; notes: string; created_at?: string;
}
export const EXIT_STATUSES: { value: string; label: string }[] = [
  { value: 'WAITING', label: 'En attente' }, { value: 'APPROVED', label: 'Approuvé' },
  { value: 'DISMISSED', label: 'Déposé' }, { value: 'CANCELLED', label: 'Annulé' },
];
export const fetchExitQueue = (page = 1, params?: FilterParams) => api<Paginated<ExitRequest>>(`/exit-queue-requests/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllExitQueue = () => api<Paginated<ExitRequest>>('/exit-queue-requests/?page_size=300&ordering=-requested_at', { auth: true });
export const createExitRequest = (b: { student: number; parent: number; notes?: string }) => api<ExitRequest>('/exit-queue-requests/', { method: 'POST', body: b, auth: true });
export const updateExitRequest = (id: number, b: { status?: string; notes?: string }) => api<ExitRequest>(`/exit-queue-requests/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteExitRequest = (id: number) => api<void>(`/exit-queue-requests/${id}/`, { method: 'DELETE', auth: true });

/* ===================== Carte transport (géo + live) ===================== */
export interface StudentGeocode {
  id: number; student: number; student_name: string; raw_address: string; formatted_address: string;
  latitude: string | null; longitude: string | null; geocode_quality: string; geocode_success: boolean; geocode_error: string; geocoded_at: string | null;
}
export interface GeocodeResponse { total: number; geocoded: number; failed: number; results: StudentGeocode[] }
export const fetchGeocodes = (schoolId: number) => api<GeocodeResponse>(`/schools/${schoolId}/transport/geocodes/`, { auth: true });

export interface LiveLocation {
  daily_execution: { id: number; status: string; started_at: string | null; completed_at: string | null };
  bus_location: { latitude: string; longitude: string; speed_kmh?: string; heading?: string | null; recorded_at?: string } | null;
}
export const fetchLiveLocation = (executionId: number) => api<LiveLocation>(`/mobile/transport/executions/${executionId}/location/read/`, { auth: true });
