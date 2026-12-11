import { useEffect } from 'react';
import { useDrawingStore } from '@/store/useDrawingStore';
import { ToolType } from '@/types/drawing';

const TOOL_SHORTCUTS: Record<string, ToolType> = {
  v: 'selection',
  '1': 'selection',
  r: 'rectangle',
  '2': 'rectangle',
  d: 'diamond',
  '3': 'diamond',
  o: 'ellipse',
  '4': 'ellipse',
  a: 'arrow',
  '5': 'arrow',
  l: 'line',
  '6': 'line',
  p: 'freedraw',
  '7': 'freedraw',
  t: 'text',
  '8': 'text',
  i: 'image',
  '9': 'image',
  e: 'eraser',
  '0': 'eraser',
  h: 'hand',
};

export function useKeyboardShortcuts(getViewportSize: () => { width: number; height: number }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }

      const store = useDrawingStore.getState();
      if (store.editingElementId) return;

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod) {
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) store.redo();
          else store.undo();
          return;
        }
        if (key === 'y') {
          e.preventDefault();
          store.redo();
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          store.copySelected();
          return;
        }
        if (key === 'v') {
          // Only intercept if internal clipboard has items and no image paste is triggered
          if (store.clipboard.length > 0) {
            store.pasteClipboard();
          }
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          store.duplicateSelected();
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          store.selectAll();
          return;
        }
        if (key === 'g') {
          e.preventDefault();
          if (e.shiftKey) store.ungroupSelected();
          else store.groupSelected();
          return;
        }
        if (key === '=' || key === '+') {
          e.preventDefault();
          const { width, height } = getViewportSize();
          store.zoomIn(width, height);
          return;
        }
        if (key === '-') {
          e.preventDefault();
          const { width, height } = getViewportSize();
          store.zoomOut(width, height);
          return;
        }
        if (key === '0') {
          e.preventDefault();
          const { width, height } = getViewportSize();
          store.resetZoom(width, height);
          return;
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        store.deleteSelected();
        return;
      }

      if (e.key === 'Escape') {
        store.clearSelection();
        store.setActiveTool('selection');
        return;
      }

      if (e.key === ']') {
        store.reorderSelected('forward');
        return;
      }
      if (e.key === '[') {
        store.reorderSelected('backward');
        return;
      }

      const mappedTool = TOOL_SHORTCUTS[key];
      if (mappedTool) {
        e.preventDefault();
        store.setActiveTool(mappedTool);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [getViewportSize]);
}
