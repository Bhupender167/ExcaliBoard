import { create } from 'zustand';
import { nanoid } from 'nanoid';
import {
  AppState,
  Collaborator,
  ExcaliElement,
  LibraryItem,
  ToolType,
} from '@/types/drawing';
import { HistoryManager } from '@/engine/history/historyManager';
import { cloneElementsWithNewIds } from '@/engine/elements/factory';
import {
  getCommonBounds,
  measureTextDimensions,
  updateBoundConnectors,
} from '@/engine/geometry/math';
import {
  AlignType,
  alignElements,
  distributeElements,
  reorderElements,
} from '@/engine/selection/selectionManager';
import { randomNonce } from '@/lib/utils';

const LIBRARY_STORAGE_KEY = 'excaliboard_library_v1';
const LOCAL_DOC_STORAGE_KEY = 'excaliboard_autosave_v1';
const THEME_STORAGE_KEY = 'excaliboard_theme_v1';

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', saved === 'dark');
      }
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function loadInitialLibrary(): LibraryItem[] {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return [];
}

export function createDefaultAppState(theme: 'light' | 'dark' = 'light'): AppState {
  return {
    viewBackgroundColor: theme === 'dark' ? '#121216' : '#ffffff',
    zoom: 1,
    scrollX: 0,
    scrollY: 0,
    showGrid: false,
    gridSize: 20,
    snapToObjects: true,
    theme,
    activeTool: 'selection',
    toolLocked: false,
    currentItemStrokeColor: theme === 'dark' ? '#f8fafc' : '#1e1e1e',
    currentItemBackgroundColor: 'transparent',
    currentItemFillStyle: 'hachure',
    currentItemStrokeWidth: 2,
    currentItemStrokeStyle: 'solid',
    currentItemRoughness: 1,
    currentItemOpacity: 100,
    currentItemRoundness: 'round',
    currentItemFontFamily: 'hand',
    currentItemFontSize: 24,
    currentItemTextAlign: 'left',
  };
}

interface DrawingStore {
  drawingId: string | null;
  drawingTitle: string;
  elements: ExcaliElement[];
  appState: AppState;
  selectedIds: Set<string>;
  editingElementId: string | null;
  clipboard: ExcaliElement[];
  libraryItems: LibraryItem[];
  autosaveStatus: 'saved' | 'saving' | 'unsaved' | 'error';
  lastSavedAt: number | null;
  roomId: string | null;
  collaborators: Collaborator[];
  canUndo: boolean;
  canRedo: boolean;
  history: HistoryManager;

  // Broadcast callback wired by socket hook
  onElementsChange?: (elements: ExcaliElement[]) => void;
  setOnElementsChange: (cb?: (elements: ExcaliElement[]) => void) => void;

  setDrawingMeta: (id: string | null, title: string) => void;
  setAutosaveStatus: (status: 'saved' | 'saving' | 'unsaved' | 'error', savedAt?: number) => void;
  setActiveTool: (tool: ToolType) => void;
  toggleToolLocked: () => void;
  setAppState: (partial: Partial<AppState>) => void;
  setTheme: (theme: 'light' | 'dark') => void;

  setElements: (
    elements: ExcaliElement[],
    opts?: { recordHistory?: boolean; broadcast?: boolean; previousSnapshot?: ExcaliElement[] }
  ) => void;
  commitHistorySnapshot: (snapshot: ExcaliElement[]) => void;
  updateSelectedElements: (patch: Partial<ExcaliElement>) => void;
  selectElements: (ids: string[] | Set<string>) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setEditingElementId: (id: string | null) => void;

  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  pasteClipboard: (centerWorld?: { x: number; y: number }) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  toggleLockSelected: () => void;
  reorderSelected: (direction: 'front' | 'back' | 'forward' | 'backward') => void;
  alignSelected: (align: AlignType) => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;

  undo: () => void;
  redo: () => void;

  setZoomAtPoint: (newZoom: number, screenX: number, screenY: number) => void;
  zoomIn: (viewportW: number, viewportH: number) => void;
  zoomOut: (viewportW: number, viewportH: number) => void;
  resetZoom: (viewportW: number, viewportH: number) => void;
  zoomToFit: (viewportW: number, viewportH: number) => void;
  zoomToSelection: (viewportW: number, viewportH: number) => void;
  panBy: (dxScreen: number, dyScreen: number) => void;

  addLibraryItem: (name: string, els: ExcaliElement[]) => void;
  removeLibraryItem: (id: string) => void;
  insertLibraryItem: (item: LibraryItem, centerWorld: { x: number; y: number }) => void;

  setRoomId: (roomId: string | null) => void;
  setCollaborators: (collaborators: Collaborator[]) => void;
  mergeRemoteElements: (remoteElements: ExcaliElement[]) => void;

  loadDocument: (data: {
    id?: string | null;
    title?: string;
    elements: ExcaliElement[];
    appState?: Partial<AppState>;
  }) => void;
  newDocument: () => void;
  saveToLocalStorage: () => void;
  restoreFromLocalStorage: () => boolean;
}

export const useDrawingStore = create<DrawingStore>((set, get) => {
  const history = new HistoryManager();

  const syncHistoryFlags = () => ({
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
  });

  return {
    drawingId: null,
    drawingTitle: 'Untitled Drawing',
    elements: [],
    appState: createDefaultAppState(loadInitialTheme()),
    selectedIds: new Set<string>(),
    editingElementId: null,
    clipboard: [],
    libraryItems: loadInitialLibrary(),
    autosaveStatus: 'saved',
    lastSavedAt: null,
    roomId: null,
    collaborators: [],
    canUndo: false,
    canRedo: false,
    history,

    onElementsChange: undefined,
    setOnElementsChange: (cb) => set({ onElementsChange: cb }),

    setDrawingMeta: (id, title) => set({ drawingId: id, drawingTitle: title }),

    setAutosaveStatus: (status, savedAt) =>
      set((s) => ({
        autosaveStatus: status,
        lastSavedAt: savedAt ?? s.lastSavedAt,
      })),

    setActiveTool: (tool) =>
      set((s) => ({
        appState: { ...s.appState, activeTool: tool },
        editingElementId: null,
      })),

    toggleToolLocked: () =>
      set((s) => ({
        appState: { ...s.appState, toolLocked: !s.appState.toolLocked },
      })),

    setAppState: (partial) =>
      set((s) => ({
        appState: { ...s.appState, ...partial },
        autosaveStatus: 'unsaved',
      })),

    setTheme: (theme) => {
      if (get().appState.theme === theme) return;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', theme === 'dark');
      }
      try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // ignore
      }
      set((s) => {
        const isDefaultBg =
          s.appState.viewBackgroundColor === '#ffffff' ||
          s.appState.viewBackgroundColor === '#121216';
        const isDefaultStroke =
          s.appState.currentItemStrokeColor === '#1e1e1e' ||
          s.appState.currentItemStrokeColor === '#f8fafc';
        return {
          appState: {
            ...s.appState,
            theme,
            viewBackgroundColor: isDefaultBg
              ? theme === 'dark'
                ? '#121216'
                : '#ffffff'
              : s.appState.viewBackgroundColor,
            currentItemStrokeColor: isDefaultStroke
              ? theme === 'dark'
                ? '#f8fafc'
                : '#1e1e1e'
              : s.appState.currentItemStrokeColor,
          },
        };
      });
    },

    setElements: (elements, opts) => {
      const { recordHistory = false, broadcast = true, previousSnapshot } = opts ?? {};
      const state = get();
      if (recordHistory) {
        history.push(previousSnapshot ?? state.elements);
      }
      set({
        elements,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      if (broadcast && state.onElementsChange) {
        state.onElementsChange(elements);
      }
    },

    commitHistorySnapshot: (snapshot) => {
      history.push(snapshot);
      set(syncHistoryFlags());
    },

    updateSelectedElements: (patch) => {
      const state = get();
      const { selectedIds, elements, appState } = state;

      // Also update default tool styles
      const nextAppState = { ...appState };
      if ('strokeColor' in patch && patch.strokeColor !== undefined)
        nextAppState.currentItemStrokeColor = patch.strokeColor;
      if ('backgroundColor' in patch && patch.backgroundColor !== undefined)
        nextAppState.currentItemBackgroundColor = patch.backgroundColor;
      if ('fillStyle' in patch && patch.fillStyle !== undefined)
        nextAppState.currentItemFillStyle = patch.fillStyle;
      if ('strokeWidth' in patch && patch.strokeWidth !== undefined)
        nextAppState.currentItemStrokeWidth = patch.strokeWidth;
      if ('strokeStyle' in patch && patch.strokeStyle !== undefined)
        nextAppState.currentItemStrokeStyle = patch.strokeStyle;
      if ('roughness' in patch && patch.roughness !== undefined)
        nextAppState.currentItemRoughness = patch.roughness;
      if ('opacity' in patch && patch.opacity !== undefined)
        nextAppState.currentItemOpacity = patch.opacity;
      if ('roundness' in patch && patch.roundness !== undefined)
        nextAppState.currentItemRoundness = patch.roundness;
      if ('fontFamily' in patch && (patch as { fontFamily?: AppState['currentItemFontFamily'] }).fontFamily)
        nextAppState.currentItemFontFamily = (patch as { fontFamily: AppState['currentItemFontFamily'] }).fontFamily;
      if ('fontSize' in patch && (patch as { fontSize?: number }).fontSize)
        nextAppState.currentItemFontSize = (patch as { fontSize: number }).fontSize;
      if ('textAlign' in patch && (patch as { textAlign?: AppState['currentItemTextAlign'] }).textAlign)
        nextAppState.currentItemTextAlign = (patch as { textAlign: AppState['currentItemTextAlign'] }).textAlign;

      if (selectedIds.size === 0) {
        set({ appState: nextAppState });
        return;
      }

      history.push(elements);
      const nextElements = elements.map((el) => {
        if (!selectedIds.has(el.id) || el.isDeleted) return el;
        const merged = {
          ...el,
          ...patch,
          version: el.version + 1,
          versionNonce: randomNonce(),
          updated: Date.now(),
        } as ExcaliElement;

        if (merged.type === 'text') {
          const dims = measureTextDimensions(
            merged.text || 'Text',
            merged.fontSize,
            merged.fontFamily,
            merged.lineHeight
          );
          merged.width = Math.max(merged.width, dims.width);
          merged.height = dims.height;
        }
        return merged;
      });

      set({
        appState: nextAppState,
        elements: nextElements,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(nextElements);
    },

    selectElements: (ids) => {
      const idSet = ids instanceof Set ? new Set(ids) : new Set(ids);
      // Expand selection to include full groups
      const { elements } = get();
      const groupIds = new Set<string>();
      for (const el of elements) {
        if (idSet.has(el.id) && !el.isDeleted) {
          for (const g of el.groupIds) groupIds.add(g);
        }
      }
      if (groupIds.size > 0) {
        for (const el of elements) {
          if (!el.isDeleted && el.groupIds.some((g) => groupIds.has(g))) {
            idSet.add(el.id);
          }
        }
      }
      set({ selectedIds: idSet });
    },

    selectAll: () => {
      const { elements } = get();
      set({
        selectedIds: new Set(elements.filter((e) => !e.isDeleted).map((e) => e.id)),
      });
    },

    clearSelection: () => set({ selectedIds: new Set<string>(), editingElementId: null }),

    setEditingElementId: (id) => set({ editingElementId: id }),

    deleteSelected: () => {
      const state = get();
      if (state.selectedIds.size === 0) return;
      const deletable = new Set(
        state.elements
          .filter((e) => state.selectedIds.has(e.id) && !e.locked && !e.isDeleted)
          .map((e) => e.id)
      );
      if (deletable.size === 0) return;

      history.push(state.elements);
      const next = state.elements.map((el) =>
        deletable.has(el.id)
          ? {
              ...el,
              isDeleted: true,
              version: el.version + 1,
              versionNonce: randomNonce(),
              updated: Date.now(),
            }
          : el
      );
      set({
        elements: next,
        selectedIds: new Set(),
        editingElementId: null,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    duplicateSelected: () => {
      const state = get();
      const selected = state.elements.filter((e) => state.selectedIds.has(e.id) && !e.isDeleted);
      if (selected.length === 0) return;
      history.push(state.elements);
      const clones = cloneElementsWithNewIds(selected, 24, 24);
      const next = [...state.elements, ...clones];
      set({
        elements: next,
        selectedIds: new Set(clones.map((c) => c.id)),
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    copySelected: () => {
      const state = get();
      const selected = state.elements.filter((e) => state.selectedIds.has(e.id) && !e.isDeleted);
      if (selected.length === 0) return;
      set({ clipboard: structuredClone(selected) });
      // Also write JSON to system clipboard if permitted
      try {
        navigator.clipboard?.writeText(
          JSON.stringify({ type: 'excaliboard/elements', elements: selected })
        );
      } catch {
        // ignore clipboard permission issues
      }
    },

    pasteClipboard: (centerWorld) => {
      const state = get();
      if (state.clipboard.length === 0) return;
      history.push(state.elements);
      let dx = 24;
      let dy = 24;
      if (centerWorld) {
        const b = getCommonBounds(state.clipboard);
        if (b) {
          dx = centerWorld.x - b.cx;
          dy = centerWorld.y - b.cy;
        }
      }
      const clones = cloneElementsWithNewIds(state.clipboard, dx, dy);
      const next = [...state.elements, ...clones];
      set({
        elements: next,
        selectedIds: new Set(clones.map((c) => c.id)),
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    groupSelected: () => {
      const state = get();
      if (state.selectedIds.size < 2) return;
      history.push(state.elements);
      const groupId = nanoid(10);
      const next = state.elements.map((el) =>
        state.selectedIds.has(el.id) && !el.isDeleted
          ? {
              ...el,
              groupIds: [...el.groupIds, groupId],
              version: el.version + 1,
              versionNonce: randomNonce(),
              updated: Date.now(),
            }
          : el
      );
      set({
        elements: next,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    ungroupSelected: () => {
      const state = get();
      const selected = state.elements.filter((e) => state.selectedIds.has(e.id) && !e.isDeleted);
      if (selected.length === 0) return;
      const topGroups = new Set<string>();
      for (const el of selected) {
        if (el.groupIds.length > 0) {
          topGroups.add(el.groupIds[el.groupIds.length - 1]);
        }
      }
      if (topGroups.size === 0) return;

      history.push(state.elements);
      const next = state.elements.map((el) =>
        state.selectedIds.has(el.id) && !el.isDeleted
          ? {
              ...el,
              groupIds: el.groupIds.filter((g) => !topGroups.has(g)),
              version: el.version + 1,
              versionNonce: randomNonce(),
              updated: Date.now(),
            }
          : el
      );
      set({
        elements: next,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    toggleLockSelected: () => {
      const state = get();
      const selected = state.elements.filter((e) => state.selectedIds.has(e.id) && !e.isDeleted);
      if (selected.length === 0) return;
      const allLocked = selected.every((e) => e.locked);
      history.push(state.elements);
      const next = state.elements.map((el) =>
        state.selectedIds.has(el.id) && !el.isDeleted
          ? {
              ...el,
              locked: !allLocked,
              version: el.version + 1,
              versionNonce: randomNonce(),
              updated: Date.now(),
            }
          : el
      );
      set({
        elements: next,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    reorderSelected: (direction) => {
      const state = get();
      if (state.selectedIds.size === 0) return;
      history.push(state.elements);
      const next = reorderElements(state.elements, state.selectedIds, direction);
      set({
        elements: next,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    alignSelected: (align) => {
      const state = get();
      if (state.selectedIds.size < 2) return;
      history.push(state.elements);
      const next = alignElements(state.elements, state.selectedIds, align);
      set({
        elements: next,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    distributeSelected: (axis) => {
      const state = get();
      if (state.selectedIds.size < 3) return;
      history.push(state.elements);
      const next = distributeElements(state.elements, state.selectedIds, axis);
      set({
        elements: next,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    undo: () => {
      const state = get();
      const restored = history.undo(state.elements);
      if (!restored) return;
      const existingIds = new Set(restored.filter((e) => !e.isDeleted).map((e) => e.id));
      const nextSelected = new Set([...state.selectedIds].filter((id) => existingIds.has(id)));
      set({
        elements: restored,
        selectedIds: nextSelected,
        editingElementId: null,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(restored);
    },

    redo: () => {
      const state = get();
      const restored = history.redo(state.elements);
      if (!restored) return;
      const existingIds = new Set(restored.filter((e) => !e.isDeleted).map((e) => e.id));
      const nextSelected = new Set([...state.selectedIds].filter((id) => existingIds.has(id)));
      set({
        elements: restored,
        selectedIds: nextSelected,
        editingElementId: null,
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(restored);
    },

    setZoomAtPoint: (newZoom, screenX, screenY) => {
      const clamped = Math.max(0.1, Math.min(5, Number(newZoom.toFixed(3))));
      set((s) => {
        const oldZoom = s.appState.zoom;
        const worldX = screenX / oldZoom - s.appState.scrollX;
        const worldY = screenY / oldZoom - s.appState.scrollY;
        const scrollX = screenX / clamped - worldX;
        const scrollY = screenY / clamped - worldY;
        return {
          appState: { ...s.appState, zoom: clamped, scrollX, scrollY },
        };
      });
    },

    zoomIn: (w, h) => {
      const { appState, setZoomAtPoint } = get();
      setZoomAtPoint(appState.zoom * 1.15, w / 2, h / 2);
    },

    zoomOut: (w, h) => {
      const { appState, setZoomAtPoint } = get();
      setZoomAtPoint(appState.zoom / 1.15, w / 2, h / 2);
    },

    resetZoom: (w, h) => {
      const { setZoomAtPoint } = get();
      setZoomAtPoint(1, w / 2, h / 2);
    },

    zoomToFit: (w, h) => {
      const { elements, appState } = get();
      const bounds = getCommonBounds(elements);
      if (!bounds) {
        set({
          appState: { ...appState, zoom: 1, scrollX: w / 2, scrollY: h / 2 },
        });
        return;
      }
      const pad = 80;
      const zoomX = (w - pad * 2) / Math.max(1, bounds.width);
      const zoomY = (h - pad * 2) / Math.max(1, bounds.height);
      const zoom = Math.max(0.1, Math.min(2, Math.min(zoomX, zoomY)));
      const scrollX = w / (2 * zoom) - bounds.cx;
      const scrollY = h / (2 * zoom) - bounds.cy;
      set({ appState: { ...appState, zoom, scrollX, scrollY } });
    },

    zoomToSelection: (w, h) => {
      const { elements, selectedIds, appState, zoomToFit } = get();
      const selected = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted);
      if (selected.length === 0) {
        zoomToFit(w, h);
        return;
      }
      const bounds = getCommonBounds(selected);
      if (!bounds) return;
      const pad = 100;
      const zoomX = (w - pad * 2) / Math.max(1, bounds.width);
      const zoomY = (h - pad * 2) / Math.max(1, bounds.height);
      const zoom = Math.max(0.1, Math.min(3, Math.min(zoomX, zoomY)));
      const scrollX = w / (2 * zoom) - bounds.cx;
      const scrollY = h / (2 * zoom) - bounds.cy;
      set({ appState: { ...appState, zoom, scrollX, scrollY } });
    },

    panBy: (dxScreen, dyScreen) =>
      set((s) => ({
        appState: {
          ...s.appState,
          scrollX: s.appState.scrollX + dxScreen / s.appState.zoom,
          scrollY: s.appState.scrollY + dyScreen / s.appState.zoom,
        },
      })),

    addLibraryItem: (name, els) => {
      const item: LibraryItem = {
        id: nanoid(10),
        name: name.trim() || 'Saved Component',
        elements: cloneElementsWithNewIds(els, 0, 0),
        createdAt: Date.now(),
      };
      set((s) => {
        const next = [item, ...s.libraryItems];
        try {
          localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return { libraryItems: next };
      });
    },

    removeLibraryItem: (id) =>
      set((s) => {
        const next = s.libraryItems.filter((item) => item.id !== id);
        try {
          localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return { libraryItems: next };
      }),

    insertLibraryItem: (item, centerWorld) => {
      const state = get();
      const b = getCommonBounds(item.elements);
      const dx = b ? centerWorld.x - b.cx : centerWorld.x;
      const dy = b ? centerWorld.y - b.cy : centerWorld.y;
      const clones = cloneElementsWithNewIds(item.elements, dx, dy);
      history.push(state.elements);
      const next = [...state.elements, ...clones];
      set({
        elements: next,
        selectedIds: new Set(clones.map((c) => c.id)),
        appState: { ...state.appState, activeTool: 'selection' },
        autosaveStatus: 'unsaved',
        ...syncHistoryFlags(),
      });
      state.onElementsChange?.(next);
    },

    setRoomId: (roomId) => set({ roomId }),
    setCollaborators: (collaborators) => set({ collaborators }),

    mergeRemoteElements: (remoteElements) => {
      set((s) => {
        const localMap = new Map(s.elements.map((e) => [e.id, e]));
        const order: string[] = s.elements.map((e) => e.id);
        let changed = false;

        for (const remote of remoteElements) {
          const local = localMap.get(remote.id);
          if (!local) {
            localMap.set(remote.id, remote);
            order.push(remote.id);
            changed = true;
          } else if (
            remote.version > local.version ||
            (remote.version === local.version && remote.versionNonce > local.versionNonce)
          ) {
            localMap.set(remote.id, remote);
            changed = true;
          }
        }

        if (!changed) return s;
        const merged = order.map((id) => localMap.get(id)!).filter(Boolean);
        return { elements: merged };
      });
    },

    loadDocument: (data) => {
      history.clear();
      set((s) => {
        const nextTheme = data.appState?.theme ?? s.appState.theme;
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle('dark', nextTheme === 'dark');
        }
        return {
          drawingId: data.id ?? null,
          drawingTitle: data.title ?? 'Untitled Drawing',
          elements: data.elements ?? [],
          appState: {
            ...s.appState,
            ...(data.appState ?? {}),
            theme: nextTheme,
            activeTool: 'selection',
          },
          selectedIds: new Set(),
          editingElementId: null,
          autosaveStatus: 'saved',
          lastSavedAt: Date.now(),
          ...syncHistoryFlags(),
        };
      });
    },

    newDocument: () => {
      history.clear();
      set((s) => ({
        drawingId: null,
        drawingTitle: 'Untitled Drawing',
        elements: [],
        appState: createDefaultAppState(s.appState.theme),
        selectedIds: new Set(),
        editingElementId: null,
        autosaveStatus: 'saved',
        lastSavedAt: Date.now(),
        ...syncHistoryFlags(),
      }));
    },

    saveToLocalStorage: () => {
      const s = get();
      try {
        const payload = {
          drawingId: s.drawingId,
          title: s.drawingTitle,
          elements: s.elements,
          appState: {
            viewBackgroundColor: s.appState.viewBackgroundColor,
            showGrid: s.appState.showGrid,
            gridSize: s.appState.gridSize,
            theme: s.appState.theme,
            scrollX: s.appState.scrollX,
            scrollY: s.appState.scrollY,
            zoom: s.appState.zoom,
          },
          savedAt: Date.now(),
        };
        localStorage.setItem(LOCAL_DOC_STORAGE_KEY, JSON.stringify(payload));
        set({ autosaveStatus: 'saved', lastSavedAt: payload.savedAt });
      } catch {
        set({ autosaveStatus: 'error' });
      }
    },

    restoreFromLocalStorage: () => {
      try {
        const raw = localStorage.getItem(LOCAL_DOC_STORAGE_KEY);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed.elements)) return false;
        get().loadDocument({
          id: parsed.drawingId ?? null,
          title: parsed.title ?? 'Untitled Drawing',
          elements: parsed.elements,
          appState: parsed.appState,
        });
        return true;
      } catch {
        return false;
      }
    },
  };
});

export { updateBoundConnectors };
