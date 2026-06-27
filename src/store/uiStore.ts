import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';

import type { UIStore } from './types';
import { createThemeSlice, type Theme } from './slices/themeSlice';
import { createSidebarSlice } from './slices/sidebarSlice';
import { createNavSlice } from './slices/navSlice';
import { createAuthSlice } from './slices/authSlice';
import { ROLE_META, type Role } from '../config/roles';

/**
 * Single UI store composed from independent slices, wrapped with:
 *  - persist   → theme, collapsed and the signed-in user survive reloads
 *  - devtools  → named actions show up in the Redux DevTools extension
 */
export const useUIStore = create<UIStore>()(
  devtools(
    persist(
      (...args) => ({
        ...createThemeSlice(...args),
        ...createSidebarSlice(...args),
        ...createNavSlice(...args),
        ...createAuthSlice(...args),
      }),
      {
        name: 'skolia-ui',
        // Auth is restored from the stored JWT via loadSession(), not persisted here.
        partialize: (state) => ({
          theme: state.theme,
          collapsed: state.collapsed,
        }),
      },
    ),
    { name: 'SkoliaUI' },
  ),
);

/* ---------------------------------------------------------------------------
   Selector hooks — components subscribe only to the slice they use.
   useShallow keeps re-renders minimal when selecting multiple fields.
--------------------------------------------------------------------------- */

export const useTheme = () =>
  useUIStore(
    useShallow((s) => ({
      theme: s.theme,
      setTheme: s.setTheme,
      toggleTheme: s.toggleTheme,
    })),
  );

export const useSidebar = () =>
  useUIStore(
    useShallow((s) => ({
      collapsed: s.collapsed,
      mobileOpen: s.mobileOpen,
      toggleCollapsed: s.toggleCollapsed,
      setCollapsed: s.setCollapsed,
      openMobile: s.openMobile,
      closeMobile: s.closeMobile,
    })),
  );

export const useNav = () =>
  useUIStore(
    useShallow((s) => ({
      route: s.route,
      setRoute: s.setRoute,
    })),
  );

export const useAuth = () =>
  useUIStore(
    useShallow((s) => ({
      user: s.currentUser,
      role: s.currentUser?.role,
      isAuthenticated: s.currentUser != null,
      login: s.login,
      registerDirector: s.registerDirector,
      loadSession: s.loadSession,
      refreshMe: s.refreshMe,
      logout: s.logout,
      setUser: s.setUser,
      setRole: s.setRole,
    })),
  );

/** Read-only role of the signed-in user (or undefined). */
export const useRole = (): Role | undefined => useUIStore((s) => s.currentUser?.role);

/** True when the signed-in user's role is in `roles`. */
export const useHasRole = (roles: Role[]): boolean =>
  useUIStore((s) => (s.currentUser ? roles.includes(s.currentUser.role) : false));

/* ---------------------------------------------------------------------------
   Side-effects reflected onto <html>: theme + role accent color.
   Live outside React so they run once and on every relevant change.
--------------------------------------------------------------------------- */
const applyTheme = (theme: Theme) => {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
};

const applyRoleColor = (role: Role | undefined) => {
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty(
      '--role',
      role ? ROLE_META[role].color : 'var(--accent)',
    );
  }
};

const initial = useUIStore.getState();
applyTheme(initial.theme);
applyRoleColor(initial.currentUser?.role);

useUIStore.subscribe((state) => {
  applyTheme(state.theme);
  applyRoleColor(state.currentUser?.role);
});
