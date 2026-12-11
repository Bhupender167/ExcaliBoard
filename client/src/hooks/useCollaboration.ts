import { useCallback, useEffect, useRef } from 'react';
import { getSocket, RoomStatePayload } from '@/services/socket';
import { useDrawingStore } from '@/store/useDrawingStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Collaborator, ExcaliElement, Point } from '@/types/drawing';
import { COLLABORATOR_COLORS } from '@/lib/utils';

export function useCollaboration(roomId: string | null) {
  const user = useAuthStore((s) => s.user);
  const lastCursorSentAt = useRef<number>(0);
  const myColor = useRef<string>(
    COLLABORATOR_COLORS[Math.floor(Math.random() * COLLABORATOR_COLORS.length)]
  );

  useEffect(() => {
    const store = useDrawingStore.getState();
    store.setRoomId(roomId);

    if (!roomId) {
      store.setCollaborators([]);
      store.setOnElementsChange(undefined);
      const sock = getSocket();
      if (sock.connected) sock.disconnect();
      return;
    }

    const socket = getSocket();
    const displayName = user?.name || `Guest-${Math.floor(100 + Math.random() * 900)}`;

    const handleConnect = () => {
      socket.emit('room:join', {
        roomId,
        name: displayName,
        userId: user?._id,
        color: myColor.current,
        initialElements: useDrawingStore.getState().elements,
      });
    };

    const handleRoomState = (payload: RoomStatePayload) => {
      if (payload.roomId !== roomId) return;
      const st = useDrawingStore.getState();
      if (payload.elements && payload.elements.length > 0) {
        st.mergeRemoteElements(payload.elements);
      }
      st.setCollaborators(
        payload.participants.filter((p) => p.socketId !== socket.id)
      );
    };

    const handleElementsUpdate = (payload: { roomId: string; elements: ExcaliElement[] }) => {
      if (payload.roomId !== roomId) return;
      useDrawingStore.getState().mergeRemoteElements(payload.elements);
    };

    const handleParticipantsUpdate = (participants: Collaborator[]) => {
      useDrawingStore
        .getState()
        .setCollaborators(participants.filter((p) => p.socketId !== socket.id));
    };

    const handleCursorUpdate = (payload: {
      socketId: string;
      pointer: Point;
      button: 'up' | 'down';
    }) => {
      const current = useDrawingStore.getState().collaborators;
      const updated = current.map((c) =>
        c.socketId === payload.socketId
          ? { ...c, pointer: payload.pointer, button: payload.button }
          : c
      );
      useDrawingStore.getState().setCollaborators(updated);
    };

    socket.on('connect', handleConnect);
    socket.on('room:state', handleRoomState);
    socket.on('elements:update', handleElementsUpdate);
    socket.on('participants:update', handleParticipantsUpdate);
    socket.on('cursor:update', handleCursorUpdate);

    store.setOnElementsChange((els) => {
      if (socket.connected) {
        socket.emit('elements:sync', { roomId, elements: els });
      }
    });

    if (!socket.connected) {
      socket.connect();
    } else {
      handleConnect();
    }

    return () => {
      socket.emit('room:leave', { roomId });
      socket.off('connect', handleConnect);
      socket.off('room:state', handleRoomState);
      socket.off('elements:update', handleElementsUpdate);
      socket.off('participants:update', handleParticipantsUpdate);
      socket.off('cursor:update', handleCursorUpdate);
      useDrawingStore.getState().setOnElementsChange(undefined);
    };
  }, [roomId, user?.name, user?._id]);

  const emitCursor = useCallback(
    (pointer: Point, button: 'up' | 'down') => {
      if (!roomId) return;
      const now = performance.now();
      if (now - lastCursorSentAt.current < 32) return;
      lastCursorSentAt.current = now;
      const socket = getSocket();
      if (socket.connected) {
        socket.emit('cursor:move', { roomId, pointer, button });
      }
    },
    [roomId]
  );

  return { emitCursor };
}
