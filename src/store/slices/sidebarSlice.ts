import type { StateCreator } from 'zustand';
import type { UIStore, StoreMiddlewares } from '../types';

export interface SidebarSlice {
  /** Collapsed rail on desktop (persisted). */
  collapsed: boolean;
  /** Drawer open state on mobile (not persisted). */
  mobileOpen: boolean;
  toggleCollapsed: () => void;
  setCollapsed: (collapsed: boolean) => void;
  openMobile: () => void;
  closeMobile: () => void;
}

export const createSidebarSlice: StateCreator<UIStore, StoreMiddlewares, [], SidebarSlice> = (
  set,
) => ({
  collapsed: false,
  mobileOpen: false,
  toggleCollapsed: () =>
    set((state) => ({ collapsed: !state.collapsed }), false, 'sidebar/toggleCollapsed'),
  setCollapsed: (collapsed) => set({ collapsed }, false, 'sidebar/setCollapsed'),
  openMobile: () => set({ mobileOpen: true }, false, 'sidebar/openMobile'),
  closeMobile: () => set({ mobileOpen: false }, false, 'sidebar/closeMobile'),
});
