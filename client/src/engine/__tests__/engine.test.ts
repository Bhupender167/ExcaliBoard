// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { useDrawingStore, createDefaultAppState } from '@/store/useDrawingStore';
import {
  createLinearElement,
  createShapeElement,
  createTextElement,
} from '@/engine/elements/factory';
import {
  findSnapBindingForPoint,
  hitTestElement,
  updateBoundConnectors,
} from '@/engine/geometry/math';
import { alignElements, reorderElements, resizeElementWithBounds } from '@/engine/selection/selectionManager';
import { exportToSvgString } from '@/engine/renderer/svgExporter';

describe('ExcaliBoard Drawing Engine', () => {
  beforeEach(() => {
    useDrawingStore.getState().newDocument();
  });

  it('creates and hit-tests rectangles, diamonds, and ellipses accurately', () => {
    const appState = createDefaultAppState('light');
    const rect = createShapeElement('rectangle', 100, 100, 120, 80, appState);
    rect.backgroundColor = '#a5d8ff';
    expect(hitTestElement(rect, 150, 140, 1)).toBe(true);
    expect(hitTestElement(rect, 50, 50, 1)).toBe(false);

    const diamond = createShapeElement('diamond', 300, 100, 100, 100, appState);
    diamond.backgroundColor = '#ffec99';
    expect(hitTestElement(diamond, 350, 150, 1)).toBe(true);
    expect(hitTestElement(diamond, 305, 105, 1)).toBe(false); // outside diamond corner

    const ellipse = createShapeElement('ellipse', 500, 100, 100, 100, appState);
    ellipse.backgroundColor = '#b2f2bb';
    expect(hitTestElement(ellipse, 550, 150, 1)).toBe(true);
    expect(hitTestElement(ellipse, 502, 102, 1)).toBe(false); // outside ellipse corner
  });

  it('supports undo and redo across edits', () => {
    const store = useDrawingStore.getState();
    const r1 = createShapeElement('rectangle', 0, 0, 100, 100, store.appState);
    store.setElements([r1], { recordHistory: true });
    expect(useDrawingStore.getState().elements).toHaveLength(1);
    expect(useDrawingStore.getState().canUndo).toBe(true);

    useDrawingStore.getState().undo();
    expect(useDrawingStore.getState().elements).toHaveLength(0);
    expect(useDrawingStore.getState().canRedo).toBe(true);

    useDrawingStore.getState().redo();
    expect(useDrawingStore.getState().elements).toHaveLength(1);
  });

  it('groups, ungroups, duplicates, and deletes elements', () => {
    const store = useDrawingStore.getState();
    const r1 = createShapeElement('rectangle', 10, 10, 80, 60, store.appState);
    const r2 = createShapeElement('ellipse', 140, 10, 80, 60, store.appState);
    store.setElements([r1, r2], { recordHistory: true });

    store.selectElements([r1.id, r2.id]);
    store.groupSelected();

    const grouped = useDrawingStore.getState().elements;
    expect(grouped[0].groupIds).toHaveLength(1);
    expect(grouped[0].groupIds[0]).toBe(grouped[1].groupIds[0]);

    // Selecting one element selects the whole group
    useDrawingStore.getState().selectElements([r1.id]);
    expect(useDrawingStore.getState().selectedIds.has(r2.id)).toBe(true);

    useDrawingStore.getState().duplicateSelected();
    expect(useDrawingStore.getState().elements).toHaveLength(4);

    // Select original group via r1, then ungroup it
    useDrawingStore.getState().selectElements([r1.id]);
    expect(useDrawingStore.getState().selectedIds.has(r2.id)).toBe(true);
    useDrawingStore.getState().ungroupSelected();
    const afterUngroup = useDrawingStore.getState().elements.filter((e) => !e.isDeleted);
    expect(afterUngroup.filter((e) => e.groupIds.length === 0)).toHaveLength(2);

    // Now selecting r1 selects only r1, so deleting leaves 3 elements
    useDrawingStore.getState().selectElements([r1.id]);
    useDrawingStore.getState().deleteSelected();
    const active = useDrawingStore.getState().elements.filter((e) => !e.isDeleted);
    expect(active).toHaveLength(3);
  });

  it('snaps connectors to shape boundaries and updates when connected shapes move', () => {
    const appState = createDefaultAppState('light');
    const boxA = createShapeElement('rectangle', 0, 0, 100, 100, appState);
    const boxB = createShapeElement('rectangle', 300, 0, 100, 100, appState);

    // Right edge anchor of boxA is (100, 50)
    const snapStart = findSnapBindingForPoint([boxA, boxB], { x: 102, y: 50 }, 1);
    expect(snapStart).not.toBeNull();
    expect(snapStart!.binding.elementId).toBe(boxA.id);

    // Left edge anchor of boxB is (300, 50)
    const snapEnd = findSnapBindingForPoint([boxA, boxB], { x: 298, y: 50 }, 1);
    expect(snapEnd).not.toBeNull();
    expect(snapEnd!.binding.elementId).toBe(boxB.id);

    const arrow = createLinearElement('arrow', 100, 50, [[0, 0], [200, 0]], appState);
    arrow.startBinding = snapStart!.binding;
    arrow.endBinding = snapEnd!.binding;

    // Move boxB down by 120px
    const movedBoxB = { ...boxB, y: 120 };
    const updated = updateBoundConnectors([boxA, movedBoxB, arrow], new Set([boxB.id]));
    const updatedArrow = updated.find((e) => e.id === arrow.id)!;
    if (updatedArrow.type !== 'arrow') throw new Error('Expected arrow');

    const lastPt = updatedArrow.points[updatedArrow.points.length - 1];
    const endWorldY = updatedArrow.y + lastPt[1];
    expect(endWorldY).toBeCloseTo(170, 0);
  });

  it('resizes, aligns, and reorders elements cleanly', () => {
    const appState = createDefaultAppState('light');
    const r1 = createShapeElement('rectangle', 0, 0, 100, 50, appState);
    const r2 = createShapeElement('rectangle', 80, 100, 100, 50, appState);

    const aligned = alignElements([r1, r2], new Set([r1.id, r2.id]), 'left');
    expect(aligned[0].x).toBe(0);
    expect(aligned[1].x).toBe(0);

    const reordered = reorderElements([r1, r2], new Set([r1.id]), 'front');
    expect(reordered[1].id).toBe(r1.id);

    const resized = resizeElementWithBounds(
      r1,
      { minX: 0, minY: 0, maxX: 100, maxY: 50, width: 100, height: 50, cx: 50, cy: 25 },
      { minX: 0, minY: 0, maxX: 200, maxY: 100 },
      0
    );
    expect(resized.width).toBe(200);
    expect(resized.height).toBe(100);
  });

  it('zooms around focal point and exports valid SVG markup', () => {
    const store = useDrawingStore.getState();
    const box = createShapeElement('rectangle', 50, 50, 120, 80, store.appState);
    const txt = createTextElement(70, 75, 'Hello\nWorld', store.appState);
    store.setElements([box, txt], { recordHistory: true });

    store.setZoomAtPoint(2, 400, 300);
    expect(useDrawingStore.getState().appState.zoom).toBe(2);

    store.zoomToFit(1000, 800);
    expect(useDrawingStore.getState().appState.zoom).toBeGreaterThan(0.1);

    const svg = exportToSvgString(useDrawingStore.getState().elements, useDrawingStore.getState().appState, true);
    expect(svg).toContain('<svg');
    expect(svg).toContain('Hello');
    expect(svg).toContain('World');
  });

  it('resolves concurrent remote edits by element version and nonce', () => {
    const store = useDrawingStore.getState();
    const localEl = createShapeElement('rectangle', 10, 10, 100, 100, store.appState);
    localEl.version = 3;
    localEl.versionNonce = 500;
    store.setElements([localEl], { recordHistory: false });

    // Stale remote version should be ignored
    store.mergeRemoteElements([{ ...localEl, x: 999, version: 2, versionNonce: 999 }]);
    expect(useDrawingStore.getState().elements[0].x).toBe(10);

    // Higher version should win
    store.mergeRemoteElements([{ ...localEl, x: 250, version: 4, versionNonce: 100 }]);
    expect(useDrawingStore.getState().elements[0].x).toBe(250);
  });

  it('allows creating multiple independent text boxes and toggles theme cleanly', () => {
    const store = useDrawingStore.getState();
    const t1 = createTextElement(20, 20, 'First box', store.appState);
    const t2 = createTextElement(200, 120, 'Second box', store.appState);
    store.setElements([t1, t2], { recordHistory: true });

    const activeTexts = useDrawingStore
      .getState()
      .elements.filter((e) => !e.isDeleted && e.type === 'text');
    expect(activeTexts).toHaveLength(2);

    store.setTheme('dark');
    expect(useDrawingStore.getState().appState.theme).toBe('dark');
    expect(useDrawingStore.getState().appState.viewBackgroundColor).toBe('#121216');

    store.setTheme('light');
    expect(useDrawingStore.getState().appState.theme).toBe('light');
    expect(useDrawingStore.getState().appState.viewBackgroundColor).toBe('#ffffff');
  });

  it('preserves world-space anchor when resizing rotated elements', () => {
    const appState = createDefaultAppState('light');
    const r = createShapeElement('rectangle', 0, 0, 100, 100, appState);
    r.angle = Math.PI / 2; // 90 deg
    const resized = resizeElementWithBounds(
      r,
      { minX: 0, minY: 0, maxX: 100, maxY: 100, width: 100, height: 100, cx: 50, cy: 50 },
      { minX: 0, minY: 0, maxX: 140, maxY: 100 },
      r.angle
    );
    expect(resized.width).toBe(140);
    expect(resized.height).toBe(100);
    // Center shifted +20 along local X -> +20 along world Y (50 -> 70)
    expect(resized.x + resized.width / 2).toBeCloseTo(50, 5);
    expect(resized.y + resized.height / 2).toBeCloseTo(70, 5);
  });
});
