import { useEffect } from 'react';
import { useDrawingStore } from '@/store/useDrawingStore';
import { useAuthStore } from '@/store/useAuthStore';
import { api } from '@/services/api';
import { generateThumbnailDataUrl } from '@/engine/renderer/svgExporter';

export function useAutosave() {
  const elements = useDrawingStore((s) => s.elements);
  const appState = useDrawingStore((s) => s.appState);
  const drawingId = useDrawingStore((s) => s.drawingId);
  const drawingTitle = useDrawingStore((s) => s.drawingTitle);
  const autosaveStatus = useDrawingStore((s) => s.autosaveStatus);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (autosaveStatus !== 'unsaved') return;

    const timer = setTimeout(async () => {
      const store = useDrawingStore.getState();
      store.setAutosaveStatus('saving');
      store.saveToLocalStorage();

      if (token && drawingId) {
        try {
          const thumbnail = await generateThumbnailDataUrl(store.elements, store.appState);
          await api.updateDrawing(drawingId, {
            title: store.drawingTitle,
            elements: store.elements,
            appState: {
              viewBackgroundColor: store.appState.viewBackgroundColor,
              showGrid: store.appState.showGrid,
              theme: store.appState.theme,
            },
            thumbnail,
          });
          store.setAutosaveStatus('saved', Date.now());
        } catch {
          store.setAutosaveStatus('error');
        }
      } else {
        store.setAutosaveStatus('saved', Date.now());
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [elements, appState.viewBackgroundColor, appState.showGrid, drawingTitle, drawingId, token, autosaveStatus]);
}
