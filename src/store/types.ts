import type { ThemeSlice } from './slices/themeSlice';
import type { SidebarSlice } from './slices/sidebarSlice';
import type { NavSlice } from './slices/navSlice';
import type { AuthSlice } from './slices/authSlice';

/** Middleware mutator tuple shared by every slice creator. */
export type StoreMiddlewares = [
  ['zustand/devtools', never],
  ['zustand/persist', unknown],
];

/** The complete UI store shape (composition of all slices). */
export type UIStore = ThemeSlice & SidebarSlice & NavSlice & AuthSlice;
