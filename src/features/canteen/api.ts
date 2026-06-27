import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';

export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string; note?: string }

export type FilterParams = Record<string, string>;
export const CANTEEN_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${CANTEEN_PAGE_SIZE}&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

/* ------------------------------- Meals (repas) ------------------------------- */
export interface CanteenMeal {
  id: number; name: string; description: string; date: string;
  price: string; capacity: number; is_active: boolean; school_name?: string; created_at?: string;
}
export interface CanteenMealInput {
  catalog_id?: number | null; name: string; description?: string; date: string;
  price: string; capacity: number; is_active?: boolean;
}
export const fetchMeals = (page = 1, params?: FilterParams) =>
  api<Paginated<CanteenMeal>>(`/canteen-meals/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllMeals = () => api<Paginated<CanteenMeal>>('/canteen-meals/?page_size=300&ordering=-date', { auth: true });
export const createMeal = (b: CanteenMealInput) => api<CanteenMeal>('/canteen-meals/', { method: 'POST', body: b, auth: true });
export const updateMeal = (id: number, b: Partial<CanteenMealInput>) => api<CanteenMeal>(`/canteen-meals/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteMeal = (id: number) => api<void>(`/canteen-meals/${id}/`, { method: 'DELETE', auth: true });

/* --------------------------- Catalog (modèles de repas) --------------------------- */
export interface CanteenCatalog {
  id: number; name: string; description: string; base_price: string; base_capacity: number; is_active: boolean; created_at?: string;
}
export interface CanteenCatalogInput {
  name: string; description?: string; base_price: string; base_capacity: number; is_active?: boolean;
}
export const fetchCatalogs = (page = 1, params?: FilterParams) =>
  api<Paginated<CanteenCatalog>>(`/canteen-catalogs/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllCatalogs = () => api<Paginated<CanteenCatalog>>('/canteen-catalogs/?page_size=200&ordering=name', { auth: true });
export const createCatalog = (b: CanteenCatalogInput) => api<CanteenCatalog>('/canteen-catalogs/', { method: 'POST', body: b, auth: true });
export const updateCatalog = (id: number, b: Partial<CanteenCatalogInput>) => api<CanteenCatalog>(`/canteen-catalogs/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteCatalog = (id: number) => api<void>(`/canteen-catalogs/${id}/`, { method: 'DELETE', auth: true });

/* ------------------------------- Orders (commandes) ------------------------------- */
export interface MealOrder {
  id: number; meal: number; meal_name: string; meal_date: string | null;
  student: number; student_full_name: string;
  ordered_by_parent: number | null; ordered_by_parent_full_name: string | null;
  quantity: number; total_amount: string; status: string; created_at?: string;
}
export interface MealOrderInput { meal: number; student: number; quantity: number; status: string }
export const MEAL_ORDER_STATUSES: { value: string; label: string }[] = [
  { value: 'PENDING', label: 'En attente' }, { value: 'CONFIRMED', label: 'Confirmée' },
  { value: 'SERVED', label: 'Servie' }, { value: 'CANCELLED', label: 'Annulée' },
];
export const fetchMealOrders = (page = 1, params?: FilterParams) =>
  api<Paginated<MealOrder>>(`/meal-orders/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllMealOrders = () => api<Paginated<MealOrder>>('/meal-orders/?page_size=500&ordering=-created_at', { auth: true });
export const createMealOrder = (b: MealOrderInput) => api<MealOrder>('/meal-orders/', { method: 'POST', body: b, auth: true });
export const updateMealOrder = (id: number, b: Partial<MealOrderInput>) => api<MealOrder>(`/meal-orders/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteMealOrder = (id: number) => api<void>(`/meal-orders/${id}/`, { method: 'DELETE', auth: true });

/* ----------------------------- Options ----------------------------- */
export async function fetchMealOptions(): Promise<(Option & { price: string; date: string })[]> {
  const r = await fetchAllMeals();
  return r.results.map((m) => ({ value: m.id, label: `${m.name} · ${m.date}`, price: m.price, date: m.date }));
}
export async function fetchCatalogOptions(): Promise<(Option & { base_price: string; base_capacity: number; name: string; description: string })[]> {
  const r = await fetchAllCatalogs();
  return r.results.map((c) => ({ value: c.id, label: c.name, base_price: c.base_price, base_capacity: c.base_capacity, name: c.name, description: c.description }));
}
interface StudentRow { id: number; first_name: string; last_name: string }
export async function fetchStudentOptions(): Promise<Option[]> {
  const res = await api<Paginated<StudentRow>>('/student-profiles/?page_size=300&ordering=last_name', { auth: true });
  return res.results.map((r) => ({ value: r.id, label: `${r.first_name} ${r.last_name}`.trim() }));
}
