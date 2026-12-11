import { Server, Socket } from 'socket.io';
import { CollaborationRoom } from '../models/CollaborationRoom.js';

interface ElementLike {
  id: string;
  version?: number;
  versionNonce?: number;
  [key: string]: unknown;
}

interface Participant {
  socketId: string;
  userId?: string;
  name: string;
  color: string;
}

interface ActiveRoomState {
  elements: ElementLike[];
  participants: Map<string, Participant>;
}

const activeRooms = new Map<string, ActiveRoomState>();

function mergeElements(current: ElementLike[], incoming: ElementLike[]): ElementLike[] {
  const byId = new Map<string, ElementLike>();
  const order: string[] = [];

  for (const el of current) {
    byId.set(el.id, el);
    order.push(el.id);
  }

  for (const inc of incoming) {
    const existing = byId.get(inc.id);
    if (!existing) {
      byId.set(inc.id, inc);
      order.push(inc.id);
    } else {
      const incVer = inc.version ?? 0;
      const curVer = existing.version ?? 0;
      const incNonce = inc.versionNonce ?? 0;
      const curNonce = existing.versionNonce ?? 0;
      if (incVer > curVer || (incVer === curVer && incNonce > curNonce)) {
        byId.set(inc.id, inc);
      }
    }
  }

  return order.map((id) => byId.get(id)!).filter(Boolean);
}

export function setupCollaborationSockets(io: Server): void {
  io.on('connection', (socket: Socket) => {
    const joinedRooms = new Set<string>();

    socket.on(
      'room:join',
      async (payload: {
        roomId: string;
        name: string;
        userId?: string;
        color: string;
        initialElements?: ElementLike[];
      }) => {
        const { roomId, name, userId, color, initialElements = [] } = payload;
        if (!roomId) return;

        socket.join(roomId);
        joinedRooms.add(roomId);

        let roomState = activeRooms.get(roomId);
        if (!roomState) {
          const persisted = await CollaborationRoom.findOne({ roomId }).catch(() => null);
          roomState = {
            elements: (persisted?.elements as ElementLike[]) ?? [],
            participants: new Map(),
          };
          activeRooms.set(roomId, roomState);
        }

        if (initialElements.length > 0 && roomState.elements.length === 0) {
          roomState.elements = mergeElements(roomState.elements, initialElements);
        }

        roomState.participants.set(socket.id, {
          socketId: socket.id,
          userId,
          name: name || 'Anonymous',
          color: color || '#6366f1',
        });

        const participantList = [...roomState.participants.values()];

        socket.emit('room:state', {
          roomId,
          elements: roomState.elements,
          participants: participantList,
        });

        socket.to(roomId).emit('participants:update', participantList);
      }
    );

    socket.on('elements:sync', async (payload: { roomId: string; elements: ElementLike[] }) => {
      const { roomId, elements } = payload;
      if (!roomId || !Array.isArray(elements)) return;

      let roomState = activeRooms.get(roomId);
      if (!roomState) {
        roomState = { elements: [], participants: new Map() };
        activeRooms.set(roomId, roomState);
      }

      roomState.elements = mergeElements(roomState.elements, elements);
      socket.to(roomId).emit('elements:update', {
        roomId,
        elements: roomState.elements,
      });

      // Persist asynchronously
      CollaborationRoom.findOneAndUpdate(
        { roomId },
        { $set: { elements: roomState.elements } },
        { upsert: true }
      ).catch(() => {});
    });

    socket.on(
      'cursor:move',
      (payload: { roomId: string; pointer: { x: number; y: number }; button: 'up' | 'down' }) => {
        if (!payload?.roomId) return;
        socket.to(payload.roomId).emit('cursor:update', {
          socketId: socket.id,
          pointer: payload.pointer,
          button: payload.button,
        });
      }
    );

    const leaveRoom = (roomId: string) => {
      socket.leave(roomId);
      joinedRooms.delete(roomId);
      const roomState = activeRooms.get(roomId);
      if (!roomState) return;
      roomState.participants.delete(socket.id);
      const participantList = [...roomState.participants.values()];
      io.to(roomId).emit('participants:update', participantList);
    };

    socket.on('room:leave', (payload: { roomId: string }) => {
      if (payload?.roomId) leaveRoom(payload.roomId);
    });

    socket.on('disconnect', () => {
      for (const roomId of joinedRooms) {
        leaveRoom(roomId);
      }
    });
  });
}
