import type { IconName } from '../components/icons';
import { type Role, ADMIN_ROLES, ALL_ROLES } from './roles';

export type RouteId =
  | 'dashboard'
  | 'conseiller'
  | 'academique'
  | 'emploi'
  | 'calendrier'
  | 'absences'
  | 'devoirs'
  | 'evaluations'
  | 'finance'
  | 'finance-invoices'
  | 'finance-payments'
  | 'finance-expenses'
  | 'finance-accounting'
  | 'finance-tuition'
  | 'finance-payroll'
  | 'finance-analytics'
  | 'finance-tax-config'
  | 'finance-reports'
  | 'finance-contracts'
  | 'admissions'
  | 'operations'
  | 'trajets'
  | 'embarquements'
  | 'communications'
  | 'parametres'
  | 'utilisateurs'
  | 'academique-group'
  | 'academique'
  | 'matieres'
  | 'cantine-group'
  | 'cantine-repas'
  | 'cantine-commandes'
  | 'cantine-catalogue'
  | 'transport-group'
  | 'transport-bus'
  | 'transport-arrets'
  | 'transport-affectations'
  | 'transport-suivi'
  | 'transport-sortie'
  | 'transport-carte'
  | 'activite-group'
  | 'activite-presence'
  | 'activite-points'
  | 'activite-incidents'
  | 'comm-group'
  | 'comm-tickets'
  | 'comm-channels'
  | 'comm-journal'
  | 'sante-dossiers'
  | 'export-data'
  | 'ped-group'
  | 'ped-clubs'
  | 'ped-events'
  | 'ped-homework'
  | 'ped-assessments'
  | 'ped-enrollments'
  | 'ped-remediation'
  | 'ped-timetable'
  | 'staff-group'
  | 'staff-absences'
  | 'staff-pointage'
  | 'staff-todos'
  | 'pil-group'
  | 'pil-conseiller'
  | 'pil-rentabilite'
  | 'pil-previsions'
  | 'etab-group'
  | 'etab-parametres'
  | 'etab-objets'
  | 'etab-conduite'
  | 'profile'
  | 'school';

export interface NavItem {
  id: RouteId;
  label: string;
  icon: IconName;
  badge?: string;
  /** Roles allowed to see / access this item. */
  roles: Role[];
  /** Signature dot color for nested sub-items (when active). */
  color?: string;
  /** Expandable group — child items shown nested under this one. */
  children?: NavItem[];
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

/**
 * Sidebar definition — only routes wired to a real backend endpoint are listed.
 * Each item is role-tagged; `getSectionsForRole` filters per signed-in user.
 */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Dashboard',
    items: [
      { id: 'dashboard', label: "Vue d'ensemble", icon: 'Dashboard', roles: ALL_ROLES },
      {
        id: 'finance',
        label: 'Finance',
        icon: 'Wallet',
        roles: ADMIN_ROLES,
        children: [
          { id: 'finance-invoices', label: 'Factures', icon: 'Doc', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'finance-payments', label: 'Paiements', icon: 'Wallet', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'finance-expenses', label: 'Dépenses (classes)', icon: 'Wallet', roles: ADMIN_ROLES, color: '#B83C2F' },
          { id: 'finance-accounting', label: 'Dépenses comptables', icon: 'Wallet', roles: ADMIN_ROLES, color: '#B83C2F' },
          { id: 'finance-tuition', label: 'Grilles tarifaires', icon: 'Doc', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'finance-payroll', label: 'Paie & salaires', icon: 'Wallet', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'finance-contracts', label: 'Contrats', icon: 'Doc', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'finance-reports', label: 'Rapports comptables', icon: 'Doc', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'finance-analytics', label: 'Analytique', icon: 'Dashboard', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'finance-tax-config', label: 'Configuration fiscale', icon: 'Wallet', roles: ADMIN_ROLES, color: '#B83C2F' },
        ],
      },
      {
        id: 'academique-group',
        label: 'Académique',
        icon: 'Cap',
        roles: ADMIN_ROLES,
        children: [
          { id: 'academique', label: 'Années scolaires', icon: 'Cap', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'matieres', label: 'Matières & affectation', icon: 'Book', roles: ADMIN_ROLES, color: '#1A7A6D' },
        ],
      },
    ],
  },
  {
    label: 'Pilotage',
    items: [
      {
        id: 'pil-group',
        label: 'Pilotage',
        icon: 'Dashboard',
        roles: ADMIN_ROLES,
        children: [
          { id: 'admissions', label: 'Admissions', icon: 'Users', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'pil-conseiller', label: 'Le Conseiller', icon: 'Activity', roles: ['DIRECTOR'], color: '#C99A3B' },
          { id: 'pil-rentabilite', label: 'Rentabilité par classe', icon: 'Wallet', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'pil-previsions', label: 'Prévisions financières', icon: 'Wallet', roles: ADMIN_ROLES, color: '#1E2A78' },
        ],
      },
    ],
  },
  {
    label: 'Pédagogie',
    items: [
      {
        id: 'ped-group',
        label: 'Pédagogie',
        icon: 'Book',
        roles: ADMIN_ROLES,
        children: [
          { id: 'ped-clubs', label: 'Clubs', icon: 'Cap', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'ped-events', label: 'Événements', icon: 'Doc', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'ped-homework', label: 'Devoirs', icon: 'Book', roles: ADMIN_ROLES, color: '#B83C2F' },
          { id: 'ped-assessments', label: 'Évaluations', icon: 'Doc', roles: ADMIN_ROLES, color: '#C99A3B' },
          { id: 'ped-enrollments', label: 'Inscriptions', icon: 'Users', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'ped-remediation', label: 'Soutien', icon: 'Cap', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'ped-timetable', label: 'Emploi du temps', icon: 'Dashboard', roles: ADMIN_ROLES, color: '#C99A3B' },
        ],
      },
    ],
  },
  {
    label: 'Cantine',
    items: [
      {
        id: 'cantine-group',
        label: 'Cantine',
        icon: 'Utensils',
        roles: ADMIN_ROLES,
        children: [
          { id: 'cantine-repas', label: 'Repas', icon: 'Utensils', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'cantine-commandes', label: 'Commandes', icon: 'Doc', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'cantine-catalogue', label: 'Catalogue', icon: 'Book', roles: ADMIN_ROLES, color: '#B83C2F' },
        ],
      },
    ],
  },
  {
    label: 'Transport',
    items: [
      {
        id: 'transport-group',
        label: 'Transport',
        icon: 'Bus',
        roles: ADMIN_ROLES,
        children: [
          { id: 'transport-bus', label: 'Parc de bus', icon: 'Bus', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'transport-affectations', label: 'Affectations', icon: 'Users', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'transport-suivi', label: 'Suivi des trajets', icon: 'Dashboard', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'transport-carte', label: 'Carte transport', icon: 'Dashboard', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'transport-sortie', label: 'File de sortie', icon: 'Doc', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'transport-arrets', label: 'Arrêts', icon: 'Doc', roles: ADMIN_ROLES, color: '#B83C2F' },
        ],
      },
    ],
  },
  {
    label: 'Activité',
    items: [
      {
        id: 'activite-group',
        label: 'Activité',
        icon: 'Activity',
        roles: ADMIN_ROLES,
        children: [
          { id: 'activite-presence', label: 'Présence', icon: 'Activity', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'activite-points', label: 'Points d’or', icon: 'Activity', roles: ADMIN_ROLES, color: '#C99A3B' },
          { id: 'activite-incidents', label: 'Incidents', icon: 'Doc', roles: ADMIN_ROLES, color: '#B83C2F' },
        ],
      },
    ],
  },
  {
    label: 'Communication',
    items: [
      {
        id: 'comm-group',
        label: 'Communication',
        icon: 'Chat',
        roles: ADMIN_ROLES,
        children: [
          { id: 'comm-tickets', label: 'Tickets & messages', icon: 'Chat', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'comm-channels', label: 'Canaux', icon: 'Users', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'comm-journal', label: 'Journal d’envois', icon: 'Doc', roles: ADMIN_ROLES, color: '#C99A3B' },
        ],
      },
    ],
  },
  {
    label: 'Personnel',
    items: [
      {
        id: 'staff-group',
        label: 'Personnel',
        icon: 'Users',
        roles: ADMIN_ROLES,
        children: [
          { id: 'staff-absences', label: 'Absences', icon: 'Doc', roles: ADMIN_ROLES, color: '#B83C2F' },
          { id: 'staff-pointage', label: 'Pointage', icon: 'Activity', roles: ADMIN_ROLES, color: '#1A7A6D' },
          { id: 'staff-todos', label: 'Tâches', icon: 'Doc', roles: ADMIN_ROLES, color: '#C99A3B' },
        ],
      },
    ],
  },
  {
    label: 'Santé',
    items: [
      { id: 'sante-dossiers', label: 'Dossiers santé', icon: 'Heart', roles: ADMIN_ROLES },
    ],
  },
  {
    label: 'Établissement',
    items: [
      {
        id: 'etab-group',
        label: 'Établissement',
        icon: 'Settings',
        roles: ADMIN_ROLES,
        children: [
          { id: 'etab-parametres', label: 'Paramètres', icon: 'Settings', roles: ADMIN_ROLES, color: '#1E2A78' },
          { id: 'etab-objets', label: 'Objets trouvés', icon: 'Doc', roles: ADMIN_ROLES, color: '#C99A3B' },
          { id: 'etab-conduite', label: 'Synthèse de conduite', icon: 'Activity', roles: ADMIN_ROLES, color: '#B83C2F' },
        ],
      },
    ],
  },
  {
    label: 'Gestion',
    items: [
      { id: 'utilisateurs', label: 'Utilisateurs', icon: 'Users', roles: ADMIN_ROLES },
      { id: 'export-data', label: 'Export des données', icon: 'Doc', roles: ['DIRECTOR'] },
    ],
  },
];

/** Breadcrumb section + page title per route. */
export const ROUTE_META: Record<RouteId, { title: string; section: string }> = {
  dashboard: { title: "Vue d'ensemble", section: 'Dashboard' },
  conseiller: { title: 'Le Conseiller', section: 'Dashboard' },
  'academique-group': { title: 'Académique', section: 'Académique' },
  academique: { title: 'Années scolaires', section: 'Académique' },
  matieres: { title: 'Matières & affectation', section: 'Académique' },
  'cantine-group': { title: 'Cantine', section: 'Cantine' },
  'cantine-repas': { title: 'Repas', section: 'Cantine' },
  'cantine-commandes': { title: 'Commandes', section: 'Cantine' },
  'cantine-catalogue': { title: 'Catalogue', section: 'Cantine' },
  'transport-group': { title: 'Transport', section: 'Transport' },
  'transport-bus': { title: 'Parc de bus', section: 'Transport' },
  'transport-arrets': { title: 'Arrêts', section: 'Transport' },
  'transport-affectations': { title: 'Affectations transport', section: 'Transport' },
  'transport-suivi': { title: 'Suivi des trajets', section: 'Transport' },
  'transport-sortie': { title: 'File de sortie', section: 'Transport' },
  'transport-carte': { title: 'Carte transport', section: 'Transport' },
  'activite-group': { title: 'Activité', section: 'Activité' },
  'activite-presence': { title: 'Présence', section: 'Activité' },
  'activite-points': { title: 'Points d’or', section: 'Activité' },
  'activite-incidents': { title: 'Incidents', section: 'Activité' },
  'comm-group': { title: 'Communication', section: 'Communication' },
  'comm-tickets': { title: 'Tickets & messages', section: 'Communication' },
  'comm-channels': { title: 'Canaux', section: 'Communication' },
  'comm-journal': { title: 'Journal d’envois', section: 'Communication' },
  'sante-dossiers': { title: 'Dossiers santé', section: 'Santé' },
  'export-data': { title: 'Export des données', section: 'Gestion' },
  'ped-group': { title: 'Pédagogie', section: 'Pédagogie' },
  'ped-clubs': { title: 'Clubs', section: 'Pédagogie' },
  'ped-events': { title: 'Événements', section: 'Pédagogie' },
  'ped-homework': { title: 'Devoirs', section: 'Pédagogie' },
  'ped-assessments': { title: 'Évaluations', section: 'Pédagogie' },
  'ped-enrollments': { title: 'Inscriptions', section: 'Pédagogie' },
  'ped-remediation': { title: 'Soutien', section: 'Pédagogie' },
  'ped-timetable': { title: 'Emploi du temps', section: 'Pédagogie' },
  'staff-group': { title: 'Personnel', section: 'Personnel' },
  'staff-absences': { title: 'Absences du personnel', section: 'Personnel' },
  'staff-pointage': { title: 'Pointage du personnel', section: 'Personnel' },
  'staff-todos': { title: 'Tâches', section: 'Personnel' },
  'pil-group': { title: 'Pilotage', section: 'Pilotage' },
  'pil-conseiller': { title: 'Le Conseiller', section: 'Pilotage' },
  'pil-rentabilite': { title: 'Rentabilité par classe', section: 'Pilotage' },
  'pil-previsions': { title: 'Prévisions financières', section: 'Pilotage' },
  'etab-group': { title: 'Établissement', section: 'Établissement' },
  'etab-parametres': { title: 'Paramètres', section: 'Établissement' },
  'etab-objets': { title: 'Objets trouvés', section: 'Établissement' },
  'etab-conduite': { title: 'Synthèse de conduite', section: 'Établissement' },
  emploi: { title: 'Emploi du temps', section: 'Pédagogie' },
  calendrier: { title: 'Calendrier', section: 'Pédagogie' },
  absences: { title: 'Absences', section: 'Pédagogie' },
  devoirs: { title: 'Devoirs', section: 'Pédagogie' },
  evaluations: { title: 'Évaluations', section: 'Pédagogie' },
  finance: { title: 'Finance', section: 'Dashboard' },
  'finance-invoices': { title: 'Factures', section: 'Finance' },
  'finance-payments': { title: 'Paiements', section: 'Finance' },
  'finance-expenses': { title: 'Dépenses (classes)', section: 'Finance' },
  'finance-accounting': { title: 'Dépenses comptables', section: 'Finance' },
  'finance-tuition': { title: 'Grilles tarifaires', section: 'Finance' },
  'finance-payroll': { title: 'Paie & salaires', section: 'Finance' },
  'finance-analytics': { title: 'Analytique financière', section: 'Finance' },
  'finance-tax-config': { title: 'Configuration fiscale', section: 'Finance' },
  'finance-reports': { title: 'Rapports comptables', section: 'Finance' },
  'finance-contracts': { title: 'Contrats', section: 'Finance' },
  admissions: { title: 'Admissions', section: 'Pilotage' },
  operations: { title: 'Transport', section: 'Transport' },
  trajets: { title: 'Mes Trajets', section: 'Transport' },
  embarquements: { title: 'Embarquements', section: 'Transport' },
  communications: { title: 'Messages', section: 'Communication' },
  parametres: { title: 'Paramètres', section: 'Système' },
  utilisateurs: { title: 'Utilisateurs', section: 'Gestion' },
  // Accessed from the header profile menu — intentionally not in the sidebar.
  profile: { title: 'Mon profil', section: 'Compte' },
  school: { title: 'Mon école', section: 'Compte' },
};

/** Role-filtered copy of an item (drops hidden children; null if not allowed). */
function filterItemForRole(item: NavItem, role: Role): NavItem | null {
  if (!item.roles.includes(role)) return null;
  if (!item.children) return item;
  const children = item.children.filter((c) => c.roles.includes(role));
  return { ...item, children };
}

/** Sections + items the given role is allowed to see (empty sections dropped). */
export function getSectionsForRole(role: Role): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items
      .map((item) => filterItemForRole(item, role))
      .filter((item): item is NavItem => item !== null),
  })).filter((section) => section.items.length > 0);
}

/** Flat set of route ids the role can reach (includes expandable children). */
export function allowedRoutesForRole(role: Role): Set<RouteId> {
  const ids: RouteId[] = [];
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (!item.roles.includes(role)) continue;
      ids.push(item.id);
      for (const child of item.children ?? []) {
        if (child.roles.includes(role)) ids.push(child.id);
      }
    }
  }
  return new Set(ids);
}

export function canAccessRoute(route: RouteId, role: Role): boolean {
  return allowedRoutesForRole(role).has(route);
}

/** Landing route for a role (dashboard if allowed, otherwise its first item). */
export function getDefaultRouteForRole(role: Role): RouteId {
  if (canAccessRoute('dashboard', role)) return 'dashboard';
  const first = getSectionsForRole(role)[0]?.items[0]?.id;
  return first ?? 'dashboard';
}
