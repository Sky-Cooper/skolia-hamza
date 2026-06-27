import type { StateCreator } from 'zustand';
import type { UIStore, StoreMiddlewares } from '../types';

export type Theme = 'light' | 'dark';

export interface ThemeSlice {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export const createThemeSlice: StateCreator<UIStore, StoreMiddlewares, [], ThemeSlice> = (set) => ({
  theme: 'light',
  setTheme: (theme) => set({ theme }, false, 'theme/setTheme'),
  toggleTheme: () =>
    set(
      (state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' }),
      false,
      'theme/toggleTheme',
    ),
});
