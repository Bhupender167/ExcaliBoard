import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExcaliElement,
  LinearElement,
  Point,
  PointBinding,
  TextElement,
} from '@/types/drawing';
import { useDrawingStore } from '@/store/useDrawingStore';
import {
  createFreedrawElement,
  createImageElement,
  createLinearElement,
  createShapeElement,
  createTextElement,
} from '@/engine/elements/factory';
import {
  Bounds,
  findSnapBindingForPoint,
  getCommonBounds,
  getElementAxisBounds,
  hitTestElement,
  measureTextDimensions,
  normalizeLinearPoints,
  rotatePoint,
  updateBoundConnectors,
  doesElementIntersectRect,
} from '@/engine/geometry/math';
import {
  getSelectionHandles,
  HandlePosition,
  hitTestHandle,
  resizeElementWithBounds,
} from '@/engine/selection/selectionManager';
import { renderScene } from '@/engine/renderer/canvasRenderer';
import { getFontFamilyString, randomNonce } from '@/lib/utils';

interface DrawingCanvasProps {
  onEmitCursor?: (pointer: Point, button: 'up' | 'down') => void;
  imageInputRef: React.RefObject<HTMLInputElement | null>;
}

type InteractionState =
  | { type: 'idle' }
  | { type: 'panning'; lastScreen: Point }
  | {
      type: 'marquee';
      startWorld: Point;
      currentWorld: Point;
      initialSelected: Set<string>;
    }
  | {
      type: 'moving';
      startWorld: Point;
      snapshot: ExcaliElement[];
      initialElementsMap: Map<string, ExcaliElement>;
      movedIds: Set<string>;
    }
  | {
      type: 'resizing';
      handle: HandlePosition;
      startWorld: Point;
      snapshot: ExcaliElement[];
      origBounds: Bounds;
      singleAngle: number;
      origElements: Map<string, ExcaliElement>;
    }
  | {
      type: 'rotating';
      center: Point;
      startAngle: number;
      snapshot: ExcaliElement[];
      origElements: Map<string, ExcaliElement>;
    }
  | {
      type: 'dragging-endpoint';
      elementId: string;
      endpoint: 'start-point' | 'end-point';
      snapshot: ExcaliElement[];
    }
  | {
      type: 'creating-shape';
      elementId: string;
      startWorld: Point;
      snapshot: ExcaliElement[];
    }
  | {
      type: 'creating-linear';
      elementId: string;
      startWorld: Point;
      startBinding: PointBinding | null;
      snapshot: ExcaliElement[];
    }
  | {
      type: 'creating-freedraw';
      elementId: string;
      origin: Point;
      points: [number, number][];
      pressures: number[];
      snapshot: ExcaliElement[];
    }
  | {
      type: 'erasing';
      snapshot: ExcaliElement[];
      targets: Set<string>;
    };

export const DrawingCanvas: React.FC<DrawingCanvasProps> = ({
  onEmitCursor,
  imageInputRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const interactionRef = useRef<InteractionState>({ type: 'idle' });
  const activeTouchPointers = useRef<Map<number, Point>>(new Map());
  const lastPinchDist = useRef<number | null>(null);
  const lastPinchMid = useRef<Point | null>(null);

  const [spacePressed, setSpacePressed] = useState(false);
  const [cursorStyle, setCursorStyle] = useState<string>('default');
  const [marqueeRect, setMarqueeRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [snapHighlight, setSnapHighlight] = useState<{
    shape: ExcaliElement;
    point: Point;
  } | null>(null);
  const [eraserHighlightedIds, setEraserHighlightedIds] = useState<Set<string>>(new Set());
  const [textDraft, setTextDraft] = useState<string>('');
  const textDraftRef = useRef<string>('');
  const editingSnapshotRef = useRef<ExcaliElement[] | null>(null);
  const committedIdRef = useRef<string | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  const elements = useDrawingStore((s) => s.elements);
  const appState = useDrawingStore((s) => s.appState);
  const selectedIds = useDrawingStore((s) => s.selectedIds);
  const editingElementId = useDrawingStore((s) => s.editingElementId);
  const collaborators = useDrawingStore((s) => s.collaborators);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const canvas = canvasRef.current;
      const rect = canvas?.getBoundingClientRect() ?? { left: 0, top: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { zoom, scrollX, scrollY } = useDrawingStore.getState().appState;
      return {
        x: sx / zoom - scrollX,
        y: sy / zoom - scrollY,
      };
    },
    []
  );

  // Center initial workspace at (0,0) on mount without triggering unsaved state
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const state = useDrawingStore.getState();
    if (state.appState.scrollX === 0 && state.appState.scrollY === 0 && state.elements.length === 0) {
      useDrawingStore.setState((s) => ({
        appState: {
          ...s.appState,
          scrollX: canvas.clientWidth / 2,
          scrollY: canvas.clientHeight / 2,
        },
      }));
    }
  }, []);

  // Track Spacebar for panning
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          setSpacePressed(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Resize canvas to match container with devicePixelRatio
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = window.devicePixelRatio || 1;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        setRenderTick((t) => t + 1);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Non-passive wheel zoom/pan
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const store = useDrawingStore.getState();

      if (e.shiftKey && !e.ctrlKey) {
        store.panBy(-e.deltaY, -e.deltaX);
        return;
      }
      const zoomFactor = e.ctrlKey
        ? Math.exp(-e.deltaY * 0.01)
        : e.deltaY < 0
        ? 1.09
        : 1 / 1.09;
      store.setZoomAtPoint(store.appState.zoom * zoomFactor, sx, sy);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, []);

  // Render loop triggered via requestAnimationFrame when dependencies change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const raf = requestAnimationFrame(() => {
      renderScene({
        canvas,
        elements,
        appState,
        selectedIds,
        editingElementId,
        marqueeRect,
        snapHighlight,
        eraserHighlightedIds,
        collaborators,
        onImageLoad: () => setRenderTick((t) => t + 1),
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [
    elements,
    appState,
    selectedIds,
    editingElementId,
    marqueeRect,
    snapHighlight,
    eraserHighlightedIds,
    collaborators,
    renderTick,
  ]);

  // Sync text draft when editingElementId changes
  useEffect(() => {
    if (!editingElementId) return;
    const el = useDrawingStore.getState().elements.find((e) => e.id === editingElementId);
    if (el && el.type === 'text') {
      committedIdRef.current = null;
      textDraftRef.current = el.text;
      setTextDraft(el.text);
      requestAnimationFrame(() => {
        const ta = textareaRef.current;
        if (!ta) return;
        ta.focus();
        if (el.text.length > 0) {
          ta.select();
        }
      });
    }
  }, [editingElementId]);

  const startTextEditing = useCallback(
    (el: TextElement, snapshot: ExcaliElement[]) => {
      const store = useDrawingStore.getState();
      committedIdRef.current = null;
      editingSnapshotRef.current = snapshot;
      textDraftRef.current = el.text;
      setTextDraft(el.text);
      store.selectElements([el.id]);
      store.setEditingElementId(el.id);
    },
    []
  );

  const commitTextEditing = useCallback((expectedId?: string) => {
    const store = useDrawingStore.getState();
    const editId = store.editingElementId;
    if (!editId) return;
    if (expectedId && editId !== expectedId) return;
    if (committedIdRef.current === editId) return;

    committedIdRef.current = editId;
    const snapshot = editingSnapshotRef.current;
    editingSnapshotRef.current = null;
    const target = store.elements.find((e) => e.id === editId);
    store.setEditingElementId(null);
    if (!target || target.type !== 'text') return;

    const trimmed = textDraftRef.current.replace(/\r\n/g, '\n');
    if (trimmed.trim() === '') {
      const next = store.elements.filter((el) => el.id !== editId);
      if (target.text.trim() !== '' && snapshot) {
        store.setElements(
          store.elements.map((el) =>
            el.id === editId
              ? { ...el, isDeleted: true, version: el.version + 1, versionNonce: randomNonce() }
              : el
          ),
          { recordHistory: true, previousSnapshot: snapshot }
        );
      } else {
        store.setElements(next, { recordHistory: false, broadcast: false });
      }
      store.clearSelection();
      if (!store.appState.toolLocked) {
        store.setActiveTool('selection');
      }
      return;
    }

    const dims = measureTextDimensions(trimmed, target.fontSize, target.fontFamily, target.lineHeight);
    const next = store.elements.map((el) =>
      el.id === editId
        ? {
            ...el,
            text: trimmed,
            width: Math.max(dims.width, target.width),
            height: dims.height,
            version: el.version + 1,
            versionNonce: randomNonce(),
            updated: Date.now(),
          }
        : el
    );
    store.setElements(next, {
      recordHistory: true,
      previousSnapshot: snapshot ?? undefined,
    });
    if (!store.appState.toolLocked) {
      store.setActiveTool('selection');
    }
  }, []);

  // Handle paste image from clipboard or drop image file onto canvas
  const insertImageFile = useCallback(
    (file: File, worldPos?: Point) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        const img = new Image();
        img.onload = () => {
          const store = useDrawingStore.getState();
          const canvas = canvasRef.current;
          const maxW = 420;
          const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
          const w = Math.round(img.naturalWidth * scale);
          const h = Math.round(img.naturalHeight * scale);
          const center =
            worldPos ??
            (canvas
              ? {
                  x: canvas.clientWidth / 2 / store.appState.zoom - store.appState.scrollX,
                  y: canvas.clientHeight / 2 / store.appState.zoom - store.appState.scrollY,
                }
              : { x: 0, y: 0 });
          const el = createImageElement(
            center.x - w / 2,
            center.y - h / 2,
            w,
            h,
            dataUrl,
            img.naturalWidth,
            img.naturalHeight,
            store.appState
          );
          store.setElements([...store.elements, el], { recordHistory: true });
          store.selectElements([el.id]);
          store.setActiveTool('selection');
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    },
    []
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
      const items = e.clipboardData?.items;
      if (items) {
        for (const item of items) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              insertImageFile(file);
              return;
            }
          }
        }
      }
      const rawText = e.clipboardData?.getData('text/plain');
      if (rawText) {
        try {
          const parsed = JSON.parse(rawText);
          if (parsed?.type === 'excaliboard/elements' && Array.isArray(parsed.elements)) {
            e.preventDefault();
            useDrawingStore.setState({ clipboard: parsed.elements });
            useDrawingStore.getState().pasteClipboard();
            return;
          }
        } catch {
          // ignore plain text
        }
      }
      const store = useDrawingStore.getState();
      if (store.clipboard.length > 0) {
        e.preventDefault();
        store.pasteClipboard();
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [insertImageFile]);

  const findTopElementAt = useCallback((worldPt: Point): ExcaliElement | null => {
    const { elements: els, appState: st } = useDrawingStore.getState();
    for (let i = els.length - 1; i >= 0; i--) {
      if (hitTestElement(els[i], worldPt.x, worldPt.y, st.zoom)) {
        return els[i];
      }
    }
    return null;
  }, []);

  const updateCursorForHover = useCallback(
    (worldPt: Point) => {
      const store = useDrawingStore.getState();
      if (spacePressed || store.appState.activeTool === 'hand') {
        setCursorStyle('grab');
        return;
      }
      if (store.appState.activeTool !== 'selection') {
        setCursorStyle(store.appState.activeTool === 'text' ? 'text' : 'crosshair');
        return;
      }
      const selected = store.elements.filter(
        (e) => store.selectedIds.has(e.id) && !e.isDeleted && !e.locked
      );
      const handlesInfo = getSelectionHandles(selected, store.appState.zoom);
      const hitH = hitTestHandle(handlesInfo, worldPt.x, worldPt.y, store.appState.zoom);
      if (hitH) {
        if (hitH === 'rotation') setCursorStyle('grab');
        else if (hitH === 'nw' || hitH === 'se') setCursorStyle('nwse-resize');
        else if (hitH === 'ne' || hitH === 'sw') setCursorStyle('nesw-resize');
        else if (hitH === 'n' || hitH === 's') setCursorStyle('ns-resize');
        else if (hitH === 'e' || hitH === 'w') setCursorStyle('ew-resize');
        else setCursorStyle('pointer');
        return;
      }
      const hitEl = findTopElementAt(worldPt);
      setCursorStyle(hitEl ? 'move' : 'default');
    },
    [findTopElementAt, spacePressed]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (e.pointerType === 'touch') {
      activeTouchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouchPointers.current.size === 2) {
        const pts = [...activeTouchPointers.current.values()];
        lastPinchDist.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        lastPinchMid.current = {
          x: (pts[0].x + pts[1].x) / 2,
          y: (pts[0].y + pts[1].y) / 2,
        };
        interactionRef.current = { type: 'idle' };
        return;
      }
    }

    const initialStore = useDrawingStore.getState();
    const wasEditingId = initialStore.editingElementId;
    if (wasEditingId) {
      e.preventDefault();
      commitTextEditing(wasEditingId);
      const afterCommit = useDrawingStore.getState();
      if (!afterCommit.appState.toolLocked || afterCommit.appState.activeTool !== 'text') {
        return;
      }
    }

    const store = useDrawingStore.getState();
    const worldPt = screenToWorld(e.clientX, e.clientY);
    onEmitCursor?.(worldPt, 'down');

    // Middle mouse or Spacebar or Hand tool => Pan
    if (e.button === 1 || spacePressed || store.appState.activeTool === 'hand') {
      canvas.setPointerCapture(e.pointerId);
      interactionRef.current = {
        type: 'panning',
        lastScreen: { x: e.clientX, y: e.clientY },
      };
      setCursorStyle('grabbing');
      return;
    }

    if (e.button !== 0) return;

    const tool = store.appState.activeTool;

    if (tool === 'image') {
      imageInputRef.current?.click();
      store.setActiveTool('selection');
      return;
    }

    if (tool === 'text') {
      e.preventDefault();
      const hit = findTopElementAt(worldPt);
      if (hit && hit.type === 'text' && !hit.locked) {
        startTextEditing(hit, structuredClone(store.elements));
        return;
      }
      const snapshot = structuredClone(store.elements);
      const newText = createTextElement(worldPt.x, worldPt.y, '', store.appState);
      store.setElements([...store.elements, newText], { recordHistory: false, broadcast: false });
      startTextEditing(newText, snapshot);
      return;
    }

    canvas.setPointerCapture(e.pointerId);

    if (tool === 'eraser') {
      const hit = findTopElementAt(worldPt);
      const targets = new Set<string>();
      if (hit && !hit.locked) targets.add(hit.id);
      setEraserHighlightedIds(new Set(targets));
      interactionRef.current = {
        type: 'erasing',
        snapshot: structuredClone(store.elements),
        targets,
      };
      return;
    }

    if (tool === 'selection') {
      const selected = store.elements.filter((el) => store.selectedIds.has(el.id) && !el.isDeleted);
      const anyUnlocked = selected.some((el) => !el.locked);
      const handlesInfo = anyUnlocked ? getSelectionHandles(selected, store.appState.zoom) : null;
      const hitHandle = hitTestHandle(handlesInfo, worldPt.x, worldPt.y, store.appState.zoom);

      if (hitHandle && handlesInfo) {
        const snapshot = structuredClone(store.elements);
        if (
          (hitHandle === 'start-point' || hitHandle === 'end-point') &&
          selected.length === 1
        ) {
          interactionRef.current = {
            type: 'dragging-endpoint',
            elementId: selected[0].id,
            endpoint: hitHandle,
            snapshot,
          };
          return;
        }

        const origElements = new Map(selected.map((el) => [el.id, structuredClone(el)]));
        if (hitHandle === 'rotation') {
          const center = { x: handlesInfo.bounds.cx, y: handlesInfo.bounds.cy };
          interactionRef.current = {
            type: 'rotating',
            center,
            startAngle: Math.atan2(worldPt.y - center.y, worldPt.x - center.x),
            snapshot,
            origElements,
          };
          setCursorStyle('grabbing');
          return;
        }

        const singleAngle = selected.length === 1 ? selected[0].angle : 0;
        const origBounds =
          selected.length === 1
            ? getElementAxisBounds(selected[0])
            : getCommonBounds(selected)!;
        interactionRef.current = {
          type: 'resizing',
          handle: hitHandle,
          startWorld: worldPt,
          snapshot,
          origBounds,
          singleAngle,
          origElements,
        };
        return;
      }

      const hitEl = findTopElementAt(worldPt);
      if (hitEl) {
        let nextSelected = new Set(store.selectedIds);
        if (e.shiftKey) {
          if (nextSelected.has(hitEl.id)) nextSelected.delete(hitEl.id);
          else nextSelected.add(hitEl.id);
          store.selectElements(nextSelected);
        } else if (!nextSelected.has(hitEl.id)) {
          store.selectElements([hitEl.id]);
        }

        const latest = useDrawingStore.getState();
        const movable = latest.elements.filter(
          (el) => latest.selectedIds.has(el.id) && !el.isDeleted && !el.locked
        );
        if (movable.length > 0) {
          interactionRef.current = {
            type: 'moving',
            startWorld: worldPt,
            snapshot: structuredClone(latest.elements),
            initialElementsMap: new Map(movable.map((el) => [el.id, structuredClone(el)])),
            movedIds: new Set(movable.map((el) => el.id)),
          };
        }
        return;
      }

      // Empty space -> marquee
      const initialSelected = e.shiftKey ? new Set(store.selectedIds) : new Set<string>();
      if (!e.shiftKey) store.clearSelection();
      interactionRef.current = {
        type: 'marquee',
        startWorld: worldPt,
        currentWorld: worldPt,
        initialSelected,
      };
      setMarqueeRect({ x: worldPt.x, y: worldPt.y, width: 0, height: 0 });
      return;
    }

    // Creating a new element
    const snapshot = structuredClone(store.elements);
    if (tool === 'rectangle' || tool === 'diamond' || tool === 'ellipse') {
      const el = createShapeElement(tool, worldPt.x, worldPt.y, 1, 1, store.appState);
      store.setElements([...store.elements, el], { recordHistory: false, broadcast: false });
      store.selectElements([el.id]);
      interactionRef.current = {
        type: 'creating-shape',
        elementId: el.id,
        startWorld: worldPt,
        snapshot,
      };
      return;
    }

    if (tool === 'arrow' || tool === 'line') {
      const snap = store.appState.snapToObjects
        ? findSnapBindingForPoint(store.elements, worldPt, store.appState.zoom)
        : null;
      const startPt = snap ? snap.snappedPoint : worldPt;
      const el = createLinearElement(tool, startPt.x, startPt.y, [[0, 0], [1, 1]], store.appState);
      if (snap) {
        el.startBinding = snap.binding;
        setSnapHighlight({ shape: snap.shape, point: snap.snappedPoint });
      }
      store.setElements([...store.elements, el], { recordHistory: false, broadcast: false });
      store.selectElements([el.id]);
      interactionRef.current = {
        type: 'creating-linear',
        elementId: el.id,
        startWorld: startPt,
        startBinding: snap ? snap.binding : null,
        snapshot,
      };
      return;
    }

    if (tool === 'freedraw') {
      const pressure = e.pressure || 0.5;
      const el = createFreedrawElement(worldPt.x, worldPt.y, [[0, 0]], store.appState, [pressure]);
      store.setElements([...store.elements, el], { recordHistory: false, broadcast: false });
      store.selectElements([el.id]);
      interactionRef.current = {
        type: 'creating-freedraw',
        elementId: el.id,
        origin: worldPt,
        points: [[0, 0]],
        pressures: [pressure],
        snapshot,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch' && activeTouchPointers.current.has(e.pointerId)) {
      activeTouchPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activeTouchPointers.current.size === 2) {
        const pts = [...activeTouchPointers.current.values()];
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        const store = useDrawingStore.getState();
        const canvas = canvasRef.current;
        if (lastPinchDist.current && lastPinchMid.current && canvas) {
          const rect = canvas.getBoundingClientRect();
          const ratio = dist / lastPinchDist.current;
          store.setZoomAtPoint(store.appState.zoom * ratio, mid.x - rect.left, mid.y - rect.top);
          store.panBy(mid.x - lastPinchMid.current.x, mid.y - lastPinchMid.current.y);
        }
        lastPinchDist.current = dist;
        lastPinchMid.current = mid;
        return;
      }
    }

    const worldPt = screenToWorld(e.clientX, e.clientY);
    onEmitCursor?.(worldPt, interactionRef.current.type === 'idle' ? 'up' : 'down');

    const inter = interactionRef.current;
    const store = useDrawingStore.getState();

    if (inter.type === 'idle') {
      updateCursorForHover(worldPt);
      if (store.appState.activeTool === 'arrow' || store.appState.activeTool === 'line') {
        const snap = store.appState.snapToObjects
          ? findSnapBindingForPoint(store.elements, worldPt, store.appState.zoom)
          : null;
        setSnapHighlight(snap ? { shape: snap.shape, point: snap.snappedPoint } : null);
      } else if (snapHighlight) {
        setSnapHighlight(null);
      }
      return;
    }

    if (inter.type === 'panning') {
      const dx = e.clientX - inter.lastScreen.x;
      const dy = e.clientY - inter.lastScreen.y;
      inter.lastScreen = { x: e.clientX, y: e.clientY };
      store.panBy(dx, dy);
      return;
    }

    if (inter.type === 'marquee') {
      inter.currentWorld = worldPt;
      const rect = {
        x: Math.min(inter.startWorld.x, worldPt.x),
        y: Math.min(inter.startWorld.y, worldPt.y),
        width: Math.abs(worldPt.x - inter.startWorld.x),
        height: Math.abs(worldPt.y - inter.startWorld.y),
      };
      setMarqueeRect(rect);
      const hitIds = new Set(inter.initialSelected);
      for (const el of store.elements) {
        if (doesElementIntersectRect(el, rect)) hitIds.add(el.id);
      }
      store.selectElements(hitIds);
      return;
    }

    if (inter.type === 'moving') {
      const dx = worldPt.x - inter.startWorld.x;
      const dy = worldPt.y - inter.startWorld.y;
      let next = store.elements.map((el) => {
        const orig = inter.initialElementsMap.get(el.id);
        if (!orig) return el;
        return {
          ...el,
          x: orig.x + dx,
          y: orig.y + dy,
          version: el.version + 1,
          versionNonce: randomNonce(),
          updated: Date.now(),
        };
      });
      next = updateBoundConnectors(next, inter.movedIds);
      store.setElements(next, { recordHistory: false });
      return;
    }

    if (inter.type === 'resizing') {
      const { handle, origBounds, singleAngle, origElements } = inter;
      const center = { x: origBounds.cx, y: origBounds.cy };
      const localStart = rotatePoint(inter.startWorld, center, -singleAngle);
      const localCur = rotatePoint(worldPt, center, -singleAngle);
      const dx = localCur.x - localStart.x;
      const dy = localCur.y - localStart.y;

      let minX = origBounds.minX;
      let minY = origBounds.minY;
      let maxX = origBounds.maxX;
      let maxY = origBounds.maxY;

      if (handle.includes('w')) minX = Math.min(maxX - 8, origBounds.minX + dx);
      if (handle.includes('e')) maxX = Math.max(minX + 8, origBounds.maxX + dx);
      if (handle.includes('n')) minY = Math.min(maxY - 8, origBounds.minY + dy);
      if (handle.includes('s')) maxY = Math.max(minY + 8, origBounds.maxY + dy);

      if (e.shiftKey) {
        const aspect = origBounds.width / Math.max(1, origBounds.height);
        const newW = maxX - minX;
        const newH = maxY - minY;
        if (Math.abs(dx) > Math.abs(dy)) {
          const targetH = newW / aspect;
          if (handle.includes('n')) minY = maxY - targetH;
          else maxY = minY + targetH;
        } else {
          const targetW = newH * aspect;
          if (handle.includes('w')) minX = maxX - targetW;
          else maxX = minX + targetW;
        }
      }

      if (e.altKey) {
        if (handle.includes('w')) maxX = origBounds.maxX - (minX - origBounds.minX);
        else if (handle.includes('e')) minX = origBounds.minX - (maxX - origBounds.maxX);
        if (handle.includes('n')) maxY = origBounds.maxY - (minY - origBounds.minY);
        else if (handle.includes('s')) minY = origBounds.minY - (maxY - origBounds.maxY);
      }

      const resizedIds = new Set<string>();
      let next = store.elements.map((el) => {
        const orig = origElements.get(el.id);
        if (!orig) return el;
        resizedIds.add(el.id);
        return resizeElementWithBounds(orig, origBounds, { minX, minY, maxX, maxY }, singleAngle);
      });
      next = updateBoundConnectors(next, resizedIds);
      store.setElements(next, { recordHistory: false });
      return;
    }

    if (inter.type === 'rotating') {
      const curAngle = Math.atan2(worldPt.y - inter.center.y, worldPt.x - inter.center.x);
      let delta = curAngle - inter.startAngle;
      if (e.shiftKey) {
        const step = Math.PI / 12; // 15 degrees
        delta = Math.round(delta / step) * step;
      }
      const rotatedIds = new Set<string>();
      let next = store.elements.map((el) => {
        const orig = inter.origElements.get(el.id);
        if (!orig) return el;
        rotatedIds.add(el.id);
        const b = getElementAxisBounds(orig);
        const origCenter = { x: b.cx, y: b.cy };
        const newCenter = rotatePoint(origCenter, inter.center, delta);
        return {
          ...el,
          x: orig.x + (newCenter.x - origCenter.x),
          y: orig.y + (newCenter.y - origCenter.y),
          angle: orig.angle + delta,
          version: el.version + 1,
          versionNonce: randomNonce(),
          updated: Date.now(),
        };
      });
      next = updateBoundConnectors(next, rotatedIds);
      store.setElements(next, { recordHistory: false });
      return;
    }

    if (inter.type === 'dragging-endpoint') {
      const linear = store.elements.find((el) => el.id === inter.elementId) as LinearElement | undefined;
      if (!linear) return;
      const snap = store.appState.snapToObjects
        ? findSnapBindingForPoint(
            store.elements,
            worldPt,
            store.appState.zoom,
            new Set([inter.elementId])
          )
        : null;
      setSnapHighlight(snap ? { shape: snap.shape, point: snap.snappedPoint } : null);
      const targetPt = snap ? snap.snappedPoint : worldPt;

      const worldPoints: [number, number][] = linear.points.map(([px, py]) => [
        linear.x + px,
        linear.y + py,
      ]);
      if (inter.endpoint === 'start-point') {
        worldPoints[0] = [targetPt.x, targetPt.y];
      } else {
        worldPoints[worldPoints.length - 1] = [targetPt.x, targetPt.y];
      }
      const originX = worldPoints[0][0];
      const originY = worldPoints[0][1];
      const rel: [number, number][] = worldPoints.map(([wx, wy]) => [wx - originX, wy - originY]);
      const norm = normalizeLinearPoints(rel, originX, originY);

      const next = store.elements.map((el) =>
        el.id === inter.elementId
          ? {
              ...el,
              x: norm.x,
              y: norm.y,
              width: norm.width,
              height: norm.height,
              points: norm.points,
              angle: 0,
              startBinding:
                inter.endpoint === 'start-point' ? (snap ? snap.binding : null) : linear.startBinding,
              endBinding:
                inter.endpoint === 'end-point' ? (snap ? snap.binding : null) : linear.endBinding,
              version: el.version + 1,
              versionNonce: randomNonce(),
              updated: Date.now(),
            }
          : el
      );
      store.setElements(next, { recordHistory: false });
      return;
    }

    if (inter.type === 'creating-shape') {
      let dx = worldPt.x - inter.startWorld.x;
      let dy = worldPt.y - inter.startWorld.y;
      if (e.shiftKey) {
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        dx = Math.sign(dx || 1) * side;
        dy = Math.sign(dy || 1) * side;
      }
      let x = dx >= 0 ? inter.startWorld.x : inter.startWorld.x + dx;
      let y = dy >= 0 ? inter.startWorld.y : inter.startWorld.y + dy;
      let w = Math.abs(dx);
      let h = Math.abs(dy);
      if (e.altKey) {
        x = inter.startWorld.x - Math.abs(dx);
        y = inter.startWorld.y - Math.abs(dy);
        w = Math.abs(dx) * 2;
        h = Math.abs(dy) * 2;
      }
      const next = store.elements.map((el) =>
        el.id === inter.elementId
          ? { ...el, x, y, width: Math.max(1, w), height: Math.max(1, h) }
          : el
      );
      store.setElements(next, { recordHistory: false, broadcast: false });
      return;
    }

    if (inter.type === 'creating-linear') {
      const snap = store.appState.snapToObjects
        ? findSnapBindingForPoint(
            store.elements,
            worldPt,
            store.appState.zoom,
            new Set([inter.elementId])
          )
        : null;
      setSnapHighlight(snap ? { shape: snap.shape, point: snap.snappedPoint } : null);

      let endPt = snap ? snap.snappedPoint : worldPt;
      if (!snap && e.shiftKey) {
        const dx = endPt.x - inter.startWorld.x;
        const dy = endPt.y - inter.startWorld.y;
        const len = Math.hypot(dx, dy);
        const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12);
        endPt = {
          x: inter.startWorld.x + len * Math.cos(angle),
          y: inter.startWorld.y + len * Math.sin(angle),
        };
      }

      const rel: [number, number][] = [
        [0, 0],
        [endPt.x - inter.startWorld.x, endPt.y - inter.startWorld.y],
      ];
      const norm = normalizeLinearPoints(rel, inter.startWorld.x, inter.startWorld.y);
      const next = store.elements.map((el) =>
        el.id === inter.elementId
          ? {
              ...el,
              x: norm.x,
              y: norm.y,
              width: norm.width,
              height: norm.height,
              points: norm.points,
              endBinding: snap ? snap.binding : null,
            }
          : el
      );
      store.setElements(next, { recordHistory: false, broadcast: false });
      return;
    }

    if (inter.type === 'creating-freedraw') {
      const rx = worldPt.x - inter.origin.x;
      const ry = worldPt.y - inter.origin.y;
      const last = inter.points[inter.points.length - 1];
      if (Math.hypot(rx - last[0], ry - last[1]) < 1.5) return;
      inter.points.push([rx, ry]);
      inter.pressures.push(e.pressure || 0.5);
      const norm = normalizeLinearPoints(inter.points, inter.origin.x, inter.origin.y);
      const next = store.elements.map((el) =>
        el.id === inter.elementId
          ? {
              ...el,
              x: norm.x,
              y: norm.y,
              width: norm.width,
              height: norm.height,
              points: norm.points,
              pressures: [...inter.pressures],
            }
          : el
      );
      store.setElements(next, { recordHistory: false, broadcast: false });
      return;
    }

    if (inter.type === 'erasing') {
      const hit = findTopElementAt(worldPt);
      if (hit && !hit.locked && !inter.targets.has(hit.id)) {
        inter.targets.add(hit.id);
        setEraserHighlightedIds(new Set(inter.targets));
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activeTouchPointers.current.delete(e.pointerId);
    if (activeTouchPointers.current.size < 2) {
      lastPinchDist.current = null;
      lastPinchMid.current = null;
    }

    const inter = interactionRef.current;
    interactionRef.current = { type: 'idle' };
    setMarqueeRect(null);
    setSnapHighlight(null);

    const store = useDrawingStore.getState();

    if (inter.type === 'panning') {
      setCursorStyle(spacePressed || store.appState.activeTool === 'hand' ? 'grab' : 'default');
      return;
    }

    if (
      inter.type === 'moving' ||
      inter.type === 'resizing' ||
      inter.type === 'rotating' ||
      inter.type === 'dragging-endpoint'
    ) {
      store.commitHistorySnapshot(inter.snapshot);
      store.onElementsChange?.(store.elements);
      return;
    }

    if (inter.type === 'creating-shape' || inter.type === 'creating-linear') {
      const created = store.elements.find((el) => el.id === inter.elementId);
      if (!created || (created.width < 4 && created.height < 4)) {
        // Cancel accidental micro-click
        store.setElements(inter.snapshot, { recordHistory: false, broadcast: false });
        store.clearSelection();
      } else {
        store.commitHistorySnapshot(inter.snapshot);
        store.onElementsChange?.(store.elements);
        if (!store.appState.toolLocked) {
          store.setActiveTool('selection');
        }
      }
      return;
    }

    if (inter.type === 'creating-freedraw') {
      store.commitHistorySnapshot(inter.snapshot);
      store.onElementsChange?.(store.elements);
      return;
    }

    if (inter.type === 'erasing') {
      setEraserHighlightedIds(new Set());
      if (inter.targets.size > 0) {
        const next = store.elements.map((el) =>
          inter.targets.has(el.id)
            ? {
                ...el,
                isDeleted: true,
                version: el.version + 1,
                versionNonce: randomNonce(),
                updated: Date.now(),
              }
            : el
        );
        store.setElements(next, {
          recordHistory: true,
          previousSnapshot: inter.snapshot,
        });
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const store = useDrawingStore.getState();
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const hit = findTopElementAt(worldPt);

    if (hit && hit.type === 'text' && !hit.locked) {
      startTextEditing(hit, structuredClone(store.elements));
      return;
    }

    // Double-click inside a shape or empty canvas creates/edits text there!
    if (!hit || hit.type === 'rectangle' || hit.type === 'diamond' || hit.type === 'ellipse') {
      if (hit) {
        const existingBound = store.elements.find(
          (el) => !el.isDeleted && el.type === 'text' && el.containerId === hit.id
        ) as TextElement | undefined;
        if (existingBound && !existingBound.locked) {
          startTextEditing(existingBound, structuredClone(store.elements));
          return;
        }
      }
      const b = hit ? getElementAxisBounds(hit) : null;
      const snapshot = structuredClone(store.elements);
      const tx = b ? b.cx - 40 : worldPt.x;
      const ty = b ? b.cy - store.appState.currentItemFontSize / 2 : worldPt.y;
      const newText = createTextElement(tx, ty, '', store.appState, hit?.id ?? null);
      if (hit) {
        newText.textAlign = 'center';
      }
      store.setElements([...store.elements, newText], { recordHistory: false, broadcast: false });
      startTextEditing(newText, snapshot);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      insertImageFile(files[0], worldPt);
    }
  };

  // Compute screen coordinates for inline text editor overlay
  const editingElement = editingElementId
    ? (elements.find((el) => el.id === editingElementId && el.type === 'text') as
        | TextElement
        | undefined)
    : undefined;

  const editorScreenStyle: React.CSSProperties | undefined = editingElement
    ? {
        position: 'absolute',
        left: `${(editingElement.x + appState.scrollX) * appState.zoom}px`,
        top: `${(editingElement.y + appState.scrollY) * appState.zoom}px`,
        fontSize: `${editingElement.fontSize * appState.zoom}px`,
        lineHeight: editingElement.lineHeight || 1.25,
        fontFamily: getFontFamilyString(editingElement.fontFamily),
        color: editingElement.strokeColor,
        textAlign: editingElement.textAlign,
        transform: editingElement.angle ? `rotate(${editingElement.angle}rad)` : undefined,
        transformOrigin: 'top left',
      }
    : undefined;

  return (
    <div className="relative h-full w-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        data-testid="drawing-canvas"
        style={{ cursor: cursorStyle, touchAction: 'none' }}
        className="block h-full w-full"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      />

      {editingElement && editorScreenStyle && (
        <textarea
          key={editingElement.id}
          ref={textareaRef}
          value={textDraft}
          onChange={(e) => {
            textDraftRef.current = e.target.value;
            setTextDraft(e.target.value);
          }}
          onBlur={() => commitTextEditing(editingElement.id)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
              e.preventDefault();
              commitTextEditing(editingElement.id);
            }
          }}
          placeholder="Type text..."
          rows={Math.max(1, textDraft.split('\n').length)}
          cols={Math.max(10, ...textDraft.split('\n').map((l) => l.length + 2))}
          style={editorScreenStyle}
          className="z-30 min-w-[140px] resize-none overflow-hidden whitespace-pre border border-dashed border-primary/60 bg-transparent px-1 py-0.5 outline-none"
        />
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) insertImageFile(file);
          e.target.value = '';
        }}
      />
    </div>
  );
};
