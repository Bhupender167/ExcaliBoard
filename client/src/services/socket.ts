import { io, Socket } from 'socket.io-client';
import { Collaborator, ExcaliElement } from '@/types/drawing';

let socket: Socket | null = null;
const SOCKET_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '') || undefined;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_ORIGIN, {
      path: '/socket.io',
      autoConnect: false,
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}

export interface RoomJoinPayload {
  roomId: string;
  name: string;
  userId?: string;
  color: string;
  initialElements?: ExcaliElement[];
}

export interface RoomStatePayload {
  roomId: string;
  elements: ExcaliElement[];
  participants: Collaborator[];
}
