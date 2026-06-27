import type { StateCreator } from 'zustand';
import type { UIStore, StoreMiddlewares } from '../types';
import type { RouteId } from '../../config/navigation';

export interface NavSlice {
  route: RouteId;
  setRoute: (route: RouteId) => void;
}

export const createNavSlice: StateCreator<UIStore, StoreMiddlewares, [], NavSlice> = (set) => ({
  route: 'dashboard',
  setRoute: (route) => set({ route }, false, 'nav/setRoute'),
});
