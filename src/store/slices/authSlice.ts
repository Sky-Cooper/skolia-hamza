import type { StateCreator } from 'zustand';
import type { UIStore, StoreMiddlewares } from '../types';
import { ROLES, type Role, type User } from '../../config/roles';
import { getDefaultRouteForRole } from '../../config/navigation';
import { clearTokens, getRefreshToken } from '../../lib/tokens';
import {
  login as apiLogin,
  fetchMe,
  registerDirector as apiRegisterDirector,
  type DirectorRegisterRequest,
  type DirectorRegisterResponse,
  type MeResponse,
} from '../../features/auth/api';

export interface AuthSlice {
  currentUser: User | null;
  /** Authenticate; rejects PARENT/STUDENT (mobile-only) and inactive accounts. */
  login: (email: string, password: string) => Promise<void>;
  /** Submit a director + school registration. */
  registerDirector: (payload: DirectorRegisterRequest) => Promise<DirectorRegisterResponse>;
  /** Restore the session from a stored refresh token (called on app start). */
  loadSession: () => Promise<void>;
  /** Re-fetch `/auth/me/` and update the signed-in user (after a profile edit). */
  refreshMe: () => Promise<void>;
  logout: () => void;
  setUser: (user: User | null) => void;
  /** Preview-only: switch role locally (dev tool, not real auth). */
  setRole: (role: Role) => void;
}

const isWebRole = (role: string): role is Role => (ROLES as readonly string[]).includes(role);

/** Enforce "accept all roles but parent & student". */
function gateWebAccess(me: MeResponse): User {
  if (!isWebRole(me.role)) {
    if (me.role === 'PARENT' || me.role === 'STUDENT') {
      throw new Error("Les parents et les élèves utilisent l'application mobile SKOLIA.");
    }
    throw new Error("Ce rôle n'a pas accès à la plateforme web.");
  }
  return { ...me, role: me.role };
}

/* ---- Demo identities for the preview role switcher (not real auth) ---- */
const DEMO_NAMES: Record<Role, string> = {
  SUPERADMIN: 'Système SKOLIA',
  DIRECTOR: 'Yassine Bennani',
  ADMINISTRATOR: 'Salma Idrissi',
  TEACHER: 'Karim Alaoui',
  DRIVER: 'Hassan Benjelloun',
};

export function makeDemoUser(role: Role): User {
  const [first, last] = DEMO_NAMES[role].split(' ');
  return {
    id: 0,
    email: `${first}.${last}`.toLowerCase() + '@skolia.ma',
    first_name: first,
    last_name: last ?? '',
    full_name: DEMO_NAMES[role],
    role,
    phone_number: null,
    preferred_language: 'FR',
    gender: null,
    date_of_birth: null,
    avatar: null,
    is_active: true,
    is_superuser: role === 'SUPERADMIN',
    is_staff: true,
    school: {
      id: 1,
      name: 'Lycée Al Massira',
      logo: null,
      city: 'Casablanca',
      currency: 'MAD',
      timezone: 'Africa/Casablanca',
    },
  };
}

export const createAuthSlice: StateCreator<UIStore, StoreMiddlewares, [], AuthSlice> = (set) => ({
  currentUser: null,

  login: async (email, password) => {
    await apiLogin({ email, password });
    try {
      const me = gateWebAccess(await fetchMe());
      set(
        { currentUser: me, route: getDefaultRouteForRole(me.role) },
        false,
        'auth/login',
      );
    } catch (err) {
      clearTokens();
      throw err;
    }
  },

  registerDirector: (payload) => apiRegisterDirector(payload),

  loadSession: async () => {
    if (!getRefreshToken()) {
      set({ currentUser: null }, false, 'auth/loadSession:none');
      return;
    }
    try {
      const me = gateWebAccess(await fetchMe());
      set({ currentUser: me }, false, 'auth/loadSession');
    } catch {
      clearTokens();
      set({ currentUser: null }, false, 'auth/loadSession:invalid');
    }
  },

  refreshMe: async () => {
    const me = gateWebAccess(await fetchMe());
    set({ currentUser: me }, false, 'auth/refreshMe');
  },

  logout: () => {
    clearTokens();
    set({ currentUser: null }, false, 'auth/logout');
  },

  setUser: (user) => set({ currentUser: user }, false, 'auth/setUser'),

  setRole: (role) =>
    set(
      () => ({ currentUser: makeDemoUser(role), route: getDefaultRouteForRole(role) }),
      false,
      'auth/setRole',
    ),
});
