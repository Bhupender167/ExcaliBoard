import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DrawingCanvas } from '@/components/canvas/DrawingCanvas';
import { TopToolbar } from '@/components/toolbar/TopToolbar';
import { LeftToolbar, MobileBottomToolbar } from '@/components/toolbar/LeftToolbar';
import { PropertiesPanel } from '@/components/properties/PropertiesPanel';
import { ZoomControls } from '@/components/toolbar/ZoomControls';
import { ShareDialog } from '@/components/dialogs/ShareDialog';
import { LibraryDialog } from '@/components/dialogs/LibraryDialog';
import { SettingsDialog } from '@/components/dialogs/SettingsDialog';
import { HelpDialog } from '@/components/dialogs/HelpDialog';
import { MermaidDialog } from '@/components/dialogs/MermaidDialog';
import { useDrawingStore } from '@/store/useDrawingStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useCollaboration } from '@/hooks/useCollaboration';
import { useAutosave } from '@/hooks/useAutosave';
import {
  exportToPngBlob,
  exportToSvgString,
  generateThumbnailDataUrl,
} from '@/engine/renderer/svgExporter';
import { api } from '@/services/api';
import { ExcalidrawDocumentFile } from '@/types/drawing';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const EditorPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const roomParam = searchParams.get('room');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [mermaidOpen, setMermaidOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const user = useAuthStore((s) => s.user);
  const { emitCursor } = useCollaboration(roomParam);
  useAutosave();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const getViewportSize = useCallback(() => {
    const el = containerRef.current;
    return {
      width: el?.clientWidth ?? window.innerWidth,
      height: el?.clientHeight ?? window.innerHeight,
    };
  }, []);

  const getCenterWorld = useCallback(() => {
    const { width, height } = getViewportSize();
    const { zoom, scrollX, scrollY } = useDrawingStore.getState().appState;
    return {
      x: width / (2 * zoom) - scrollX,
      y: height / (2 * zoom) - scrollY,
    };
  }, [getViewportSize]);

  useKeyboardShortcuts(getViewportSize);

  // Load drawing by route :id or restore local autosave
  useEffect(() => {
    let active = true;
    const load = async () => {
      const store = useDrawingStore.getState();
      if (id) {
        try {
          const { drawing } = await api.getDrawing(id);
          if (!active) return;
          store.loadDocument({
            id: drawing._id,
            title: drawing.title,
            elements: drawing.elements ?? [],
            appState: drawing.appState,
          });
        } catch {
          showToast('Could not load cloud drawing');
        }
      } else if (!roomParam) {
        store.restoreFromLocalStorage();
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, roomParam, showToast]);

  const handleExportPng = async () => {
    const { elements, appState, drawingTitle } = useDrawingStore.getState();
    const blob = await exportToPngBlob(elements, appState, true);
    downloadBlob(blob, `${drawingTitle || 'drawing'}.png`);
    showToast('Exported PNG');
  };

  const handleExportSvg = () => {
    const { elements, appState, drawingTitle } = useDrawingStore.getState();
    const svg = exportToSvgString(elements, appState, true);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, `${drawingTitle || 'drawing'}.svg`);
    showToast('Exported SVG');
  };

  const handleExportJson = () => {
    const { elements, appState, drawingTitle } = useDrawingStore.getState();
    const doc: ExcalidrawDocumentFile = {
      type: 'excaliboard',
      version: 1,
      source: 'ExcaliBoard',
      title: drawingTitle,
      elements,
      appState: {
        viewBackgroundColor: appState.viewBackgroundColor,
        showGrid: appState.showGrid,
        gridSize: appState.gridSize,
      },
    };
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `${drawingTitle || 'drawing'}.excaliboard.json`);
    showToast('Saved JSON file');
  };

  const handleCopyPng = async () => {
    try {
      const { elements, appState } = useDrawingStore.getState();
      const blob = await exportToPngBlob(elements, appState, true);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('Copied image to clipboard');
    } catch {
      showToast('Clipboard image copy unavailable in this browser');
    }
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.elements)) {
          throw new Error('Invalid file');
        }
        useDrawingStore.getState().loadDocument({
          id: null,
          title: parsed.title || file.name.replace(/\.(excaliboard|excalidraw)?\.json$/i, ''),
          elements: parsed.elements,
          appState: parsed.appState,
        });
        showToast('Imported drawing JSON');
      } catch {
        showToast('Invalid ExcaliBoard JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveCloud = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const store = useDrawingStore.getState();
    try {
      store.setAutosaveStatus('saving');
      const thumbnail = await generateThumbnailDataUrl(store.elements, store.appState);
      if (store.drawingId) {
        await api.updateDrawing(store.drawingId, {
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
        showToast('Saved to cloud');
      } else {
        const { drawing } = await api.createDrawing({
          title: store.drawingTitle,
          elements: store.elements,
          appState: {
            viewBackgroundColor: store.appState.viewBackgroundColor,
            showGrid: store.appState.showGrid,
            theme: store.appState.theme,
          },
          thumbnail,
        });
        store.setDrawingMeta(drawing._id, drawing.title);
        store.setAutosaveStatus('saved', Date.now());
        navigate(`/board/${drawing._id}`, { replace: true });
        showToast('Created cloud drawing');
      }
    } catch {
      store.setAutosaveStatus('error');
      showToast('Failed to save to cloud');
    }
  };

  const handleStartRoom = (newRoomId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('room', newRoomId);
    setSearchParams(next, { replace: true });
  };

  const handleStopRoom = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('room');
    setSearchParams(next, { replace: true });
  };

  return (
    <div ref={containerRef} className="relative h-screen w-screen overflow-hidden bg-background">
      <TopToolbar
        onExportPng={handleExportPng}
        onExportSvg={handleExportSvg}
        onExportJson={handleExportJson}
        onCopyPng={handleCopyPng}
        onImportJson={() => jsonInputRef.current?.click()}
        onSaveCloud={handleSaveCloud}
        onOpenShare={() => setShareOpen(true)}
        onOpenLibrary={() => setLibraryOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenMermaid={() => setMermaidOpen(true)}
      />

      <LeftToolbar onPickImage={() => imageInputRef.current?.click()} />
      <MobileBottomToolbar onPickImage={() => imageInputRef.current?.click()} />

      <DrawingCanvas onEmitCursor={emitCursor} imageInputRef={imageInputRef} />

      <PropertiesPanel />
      <ZoomControls getViewportSize={getViewportSize} />

      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportJsonFile}
      />

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        onStartRoom={handleStartRoom}
        onStopRoom={handleStopRoom}
      />
      <LibraryDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        getCenterWorld={getCenterWorld}
      />
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <MermaidDialog
        open={mermaidOpen}
        onOpenChange={setMermaidOpen}
        getCenterWorld={getCenterWorld}
      />

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl border bg-card px-4 py-2 text-xs font-medium shadow-lg animate-in fade-in-0 slide-in-from-bottom-2">
          {toast}
        </div>
      )}
    </div>
  );
};
