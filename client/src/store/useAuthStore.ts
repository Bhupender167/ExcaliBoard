import { create } from 'zustand';
import { UserProfile } from '@/types/drawing';
import { api } from '@/services/api';

const TOKEN_KEY = 'excaliboard_token';

interface AuthStore {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  initialized: boolean;
  initAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: typeof localStorage !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null,
  loading: false,
  initialized: false,

  initAuth: async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      set({ initialized: true, user: null, token: null });
      return;
    }
    try {
      set({ loading: true });
      const res = await api.getMe();
      set({ user: res.user, token, loading: false, initialized: true });
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ user: null, token: null, loading: false, initialized: true });
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await api.login(email, password);
      localStorage.setItem(TOKEN_KEY, res.token);
      set({ user: res.user, token: res.token, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  register: async (name, email, password) => {
    set({ loading: true });
    try {
      const res = await api.register(name, email, password);
      localStorage.setItem(TOKEN_KEY, res.token);
      set({ user: res.user, token: res.token, loading: false, initialized: true });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    set({ user: null, token: null });
  },
}));
