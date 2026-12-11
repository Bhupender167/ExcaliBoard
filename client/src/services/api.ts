import { AppState, DrawingRecord, ExcaliElement, UserProfile } from '@/types/drawing';

const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api`;

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('excaliboard_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...getAuthHeaders(),
      ...(options.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  register: (name: string, email: string, password: string) =>
    request<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  login: (email: string, password: string) =>
    request<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: () => request<{ user: UserProfile }>('/auth/me'),

  // Drawings
  listDrawings: (search = '') =>
    request<{ drawings: DrawingRecord[] }>(
      `/drawings${search ? `?q=${encodeURIComponent(search)}` : ''}`
    ),

  getDrawing: (id: string) => request<{ drawing: DrawingRecord }>(`/drawings/${id}`),

  createDrawing: (payload: {
    title?: string;
    elements?: ExcaliElement[];
    appState?: Partial<AppState>;
    thumbnail?: string;
  }) =>
    request<{ drawing: DrawingRecord }>('/drawings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDrawing: (
    id: string,
    payload: {
      title?: string;
      elements?: ExcaliElement[];
      appState?: Partial<AppState>;
      thumbnail?: string;
    }
  ) =>
    request<{ drawing: DrawingRecord }>(`/drawings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  duplicateDrawing: (id: string) =>
    request<{ drawing: DrawingRecord }>(`/drawings/${id}/duplicate`, {
      method: 'POST',
    }),

  deleteDrawing: (id: string) =>
    request<{ ok: boolean }>(`/drawings/${id}`, {
      method: 'DELETE',
    }),

  // Collaboration rooms
  createRoom: (drawingId?: string | null) =>
    request<{ roomId: string; drawingId: string | null }>('/rooms', {
      method: 'POST',
      body: JSON.stringify({ drawingId: drawingId ?? null }),
    }),

  getRoom: (roomId: string) =>
    request<{ roomId: string; drawingId: string | null; elements: ExcaliElement[] }>(
      `/rooms/${roomId}`
    ),
};
