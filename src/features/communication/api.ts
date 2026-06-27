import { api } from '../../lib/api';
import type { Paginated } from '../finance/api';

export type { Paginated } from '../finance/api';
export interface Option { value: number; label: string; note?: string }
export type FilterParams = Record<string, string>;

export const COMM_PAGE_SIZE = 15;
const pageQ = (page: number) => `page_size=${COMM_PAGE_SIZE}&page=${page}`;
const filterQ = (params?: FilterParams) =>
  params ? Object.entries(params).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('') : '';

/* --------------------------------- Choices --------------------------------- */
export const TICKET_STATUS = [
  { value: 'OPEN', label: 'Ouvert' }, { value: 'IN_PROGRESS', label: 'En cours' },
  { value: 'RESOLVED', label: 'Résolu' }, { value: 'CLOSED', label: 'Fermé' },
];
export const TICKET_PRIORITY = [
  { value: 'LOW', label: 'Basse' }, { value: 'MEDIUM', label: 'Moyenne' },
  { value: 'HIGH', label: 'Haute' }, { value: 'URGENT', label: 'Urgente' },
];
export const TICKET_TYPE = [
  { value: 'CONVERSATION', label: 'Conversation' }, { value: 'NOTIFICATION', label: 'Notification' },
];
export const DELIVERY_CHANNEL = [
  { value: 'WHATSAPP', label: 'WhatsApp' }, { value: 'EMAIL', label: 'Email' }, { value: 'SMS', label: 'SMS' },
  { value: 'PUSH', label: 'Push' }, { value: 'VOICE', label: 'Voix' },
];
export const DELIVERY_STATUS = [
  { value: 'PENDING', label: 'En attente' }, { value: 'SENT', label: 'Envoyé' }, { value: 'DELIVERED', label: 'Délivré' },
  { value: 'READ', label: 'Lu' }, { value: 'FAILED', label: 'Échec' },
];
export const CHANNEL_TYPE = [
  { value: 'DIRECT', label: 'Direct' }, { value: 'GROUP', label: 'Groupe' }, { value: 'ANNOUNCEMENT', label: 'Annonces' },
];
export const CHANNEL_AUDIENCE = [
  { value: 'STAFF', label: 'Personnel' }, { value: 'TEACHERS', label: 'Enseignants' }, { value: 'ADMINISTRATION', label: 'Administration' },
  { value: 'DRIVERS', label: 'Chauffeurs' }, { value: 'PARENTS', label: 'Parents' }, { value: 'STUDENTS', label: 'Élèves' }, { value: 'MIXED', label: 'Mixte' },
];
export const MEMBER_ROLE = [
  { value: 'MEMBER', label: 'Membre' }, { value: 'MODERATOR', label: 'Modérateur' }, { value: 'OWNER', label: 'Propriétaire' },
];
export const USER_ROLE = [
  { value: 'DIRECTOR', label: 'Directeur' }, { value: 'ADMINISTRATOR', label: 'Administrateur' }, { value: 'TEACHER', label: 'Enseignant' },
  { value: 'DRIVER', label: 'Chauffeur' }, { value: 'PARENT', label: 'Parent' }, { value: 'STUDENT', label: 'Élève' },
];

/* --------------------------------- Tickets --------------------------------- */
export interface Ticket {
  id: number; created_by: number | null; created_by_full_name: string | null;
  related_student: number | null; related_student_full_name: string | null;
  assigned_to: number | null; assigned_to_full_name: string | null;
  recipient_role: string; title: string; message: string; category: string;
  status: string; priority: string; ticket_type: string; is_read: boolean;
  messages_count: number; created_at?: string; updated_at?: string;
}
export interface TicketInput {
  title: string; message: string; recipient_role?: string; related_student?: number | null;
  assigned_to?: number | null; category?: string; status?: string; priority?: string; ticket_type?: string; is_read?: boolean;
}
export const fetchTickets = (page = 1, params?: FilterParams) =>
  api<Paginated<Ticket>>(`/communication-tickets/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllTickets = () => api<Paginated<Ticket>>('/communication-tickets/?page_size=500&ordering=-created_at', { auth: true });
export const createTicket = (b: TicketInput) => api<Ticket>('/communication-tickets/', { method: 'POST', body: b, auth: true });
export const updateTicket = (id: number, b: Partial<TicketInput>) => api<Ticket>(`/communication-tickets/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteTicket = (id: number) => api<void>(`/communication-tickets/${id}/`, { method: 'DELETE', auth: true });

export interface TicketMessage {
  id: number; ticket: number; ticket_title?: string; sender: number | null; sender_full_name: string | null;
  message: string; attachment?: string | null; created_at?: string;
}
export const fetchTicketMessages = (ticket: number) =>
  api<Paginated<TicketMessage>>(`/ticket-messages/?ticket=${ticket}&page_size=200&ordering=created_at`, { auth: true });
export const createTicketMessage = (ticket: number, message: string) =>
  api<TicketMessage>('/ticket-messages/', { method: 'POST', body: { ticket, message }, auth: true });

/* ------------------------------ Journal (logs) ------------------------------ */
export interface CommLog {
  id: number; recipient_user: number | null; recipient_user_full_name: string | null;
  related_invoice: number | null; related_invoice_number: string | null;
  related_ticket: number | null; related_ticket_title: string | null;
  channel: string; purpose: string; recipient_phone: string; recipient_email: string;
  template_name: string; status: string; external_reference: string; sent_at: string | null; created_at?: string;
}
export const fetchLogs = (page = 1, params?: FilterParams) =>
  api<Paginated<CommLog>>(`/communication-logs/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllLogs = () => api<Paginated<CommLog>>('/communication-logs/?page_size=500&ordering=-created_at', { auth: true });

/* --------------------------------- Channels --------------------------------- */
export interface Channel {
  id: number; created_by: number | null; created_by_full_name: string | null;
  channel_type: string; audience: string; name: string; description: string;
  is_private: boolean; allow_only_admin_posts: boolean; is_active: boolean; created_at?: string;
}
export interface ChannelInput {
  channel_type: string; audience: string; name: string; description?: string;
  is_private?: boolean; allow_only_admin_posts?: boolean; is_active?: boolean;
}
export const fetchChannels = (page = 1, params?: FilterParams) =>
  api<Paginated<Channel>>(`/community-channels/?${pageQ(page)}${filterQ(params)}`, { auth: true });
export const fetchAllChannels = () => api<Paginated<Channel>>('/community-channels/?page_size=500&ordering=name', { auth: true });
export const createChannel = (b: ChannelInput) => api<Channel>('/community-channels/', { method: 'POST', body: b, auth: true });
export const updateChannel = (id: number, b: Partial<ChannelInput>) => api<Channel>(`/community-channels/${id}/`, { method: 'PATCH', body: b, auth: true });
export const deleteChannel = (id: number) => api<void>(`/community-channels/${id}/`, { method: 'DELETE', auth: true });

export interface Membership {
  id: number; channel: number; user: number; user_full_name: string | null;
  role: string; joined_by: number | null; muted: boolean; is_active: boolean; created_at?: string;
}
export const fetchMemberships = (channel: number) =>
  api<Paginated<Membership>>(`/community-channel-memberships/?channel=${channel}&page_size=200&ordering=-created_at`, { auth: true });
export const createMembership = (channel: number, user: number, role: string) =>
  api<Membership>('/community-channel-memberships/', { method: 'POST', body: { channel, user, role }, auth: true });
export const deleteMembership = (id: number) => api<void>(`/community-channel-memberships/${id}/`, { method: 'DELETE', auth: true });

export interface CommunityMessage {
  id: number; channel: number; channel_name?: string; sender: number | null; sender_full_name: string | null;
  message: string; parent_message: number | null; edited_at: string | null; is_deleted: boolean; created_at?: string;
}
export const fetchChannelMessages = (channel: number) =>
  api<Paginated<CommunityMessage>>(`/community-messages/?channel=${channel}&is_deleted=false&page_size=200&ordering=created_at`, { auth: true });
export const createChannelMessage = (channel: number, message: string) =>
  api<CommunityMessage>('/community-messages/', { method: 'POST', body: { channel, message }, auth: true });

/* --------------------------------- Options --------------------------------- */
interface MembershipRow { user: number; user_full_name: string | null; user_role: string }
export async function fetchUserOptions(role?: string): Promise<(Option & { role: string })[]> {
  const q = role ? `&user_role=${role}` : '';
  const r = await api<Paginated<MembershipRow>>(`/school-memberships/?page_size=400&is_active=true${q}`, { auth: true });
  const seen = new Set<number>();
  return r.results.filter((m) => m.user && !seen.has(m.user) && seen.add(m.user)).map((m) => ({ value: m.user, label: m.user_full_name || `Utilisateur #${m.user}`, role: m.user_role, note: m.user_role }));
}
interface StudentRow { id: number; first_name: string; last_name: string }
export async function fetchStudentOptions(): Promise<Option[]> {
  const r = await api<Paginated<StudentRow>>('/student-profiles/?page_size=300&ordering=last_name', { auth: true });
  return r.results.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name}`.trim() }));
}
