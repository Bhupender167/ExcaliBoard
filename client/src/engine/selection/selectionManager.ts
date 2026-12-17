import { ExcaliElement } from '@/types/drawing';
import {
  Bounds,
  getCommonBounds,
  getElementAxisBounds,
  getElementRotatedBounds,
  measureTextDimensions,
  normalizeLinearPoints,
  rotatePoint,
  updateBoundConnectors,
} from '@/engine/geometry/math';
import { randomNonce } from '@/lib/utils';

export type HandlePosition =
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | 'rotation'
  | 'start-point'
  | 'end-point';

export interface SelectionHandles {
  bounds: Bounds;
  angle: number;
  handles: Array<{ type: HandlePosition; x: number; y: number }>;
}

export function getSelectionHandles(
  selectedElements: ExcaliElement[],
  zoom: number
): SelectionHandles | null {
  const active = selectedElements.filter((e) => !e.isDeleted);
  if (active.length === 0) return null;

  // Single linear element gets endpoint handles!
  if (active.length === 1 && (active[0].type === 'line' || active[0].type === 'arrow')) {
    const el = active[0];
    const b = getElementAxisBounds(el);
    const center = { x: b.cx, y: b.cy };
    const first = el.points[0] ?? [0, 0];
    const last = el.points[el.points.length - 1] ?? [0, 0];
    const startPt = rotatePoint({ x: el.x + first[0], y: el.y + first[1] }, center, el.angle);
    const endPt = rotatePoint({ x: el.x + last[0], y: el.y + last[1] }, center, el.angle);
    return {
      bounds: b,
      angle: el.angle,
      handles: [
        { type: 'start-point', x: startPt.x, y: startPt.y },
        { type: 'end-point', x: endPt.x, y: endPt.y },
      ],
    };
  }

  const single = active.length === 1 ? active[0] : null;
  const bounds = single ? getElementAxisBounds(single) : getCommonBounds(active)!;
  const angle = single ? single.angle : 0;
  const center = { x: bounds.cx, y: bounds.cy };
  const pad = 4 / zoom;
  const minX = bounds.minX - pad;
  const minY = bounds.minY - pad;
  const maxX = bounds.maxX + pad;
  const maxY = bounds.maxY + pad;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rotOffset = 24 / zoom;

  const raw: Array<{ type: HandlePosition; x: number; y: number }> = [
    { type: 'nw', x: minX, y: minY },
    { type: 'n', x: cx, y: minY },
    { type: 'ne', x: maxX, y: minY },
    { type: 'e', x: maxX, y: cy },
    { type: 'se', x: maxX, y: maxY },
    { type: 's', x: cx, y: maxY },
    { type: 'sw', x: minX, y: maxY },
    { type: 'w', x: minX, y: cy },
    { type: 'rotation', x: cx, y: minY - rotOffset },
  ];

  return {
    bounds: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY, cx, cy },
    angle,
    handles: raw.map((h) => {
      const p = rotatePoint({ x: h.x, y: h.y }, center, angle);
      return { type: h.type, x: p.x, y: p.y };
    }),
  };
}

export function hitTestHandle(
  handlesInfo: SelectionHandles | null,
  worldX: number,
  worldY: number,
  zoom: number
): HandlePosition | null {
  if (!handlesInfo) return null;
  const hitRadius = Math.max(8, 10 / zoom);
  for (const h of handlesInfo.handles) {
    if (Math.hypot(worldX - h.x, worldY - h.y) <= hitRadius) {
      return h.type;
    }
  }
  return null;
}

export function resizeElementWithBounds(
  orig: ExcaliElement,
  origGroupBounds: Bounds,
  newGroupBounds: { minX: number; minY: number; maxX: number; maxY: number },
  singleAngle: number
): ExcaliElement {
  const next = structuredClone(orig);
  const oldW = Math.max(1, origGroupBounds.width);
  const oldH = Math.max(1, origGroupBounds.height);
  const newW = Math.max(4, newGroupBounds.maxX - newGroupBounds.minX);
  const newH = Math.max(4, newGroupBounds.maxY - newGroupBounds.minY);
  const scaleX = newW / oldW;
  const scaleY = newH / oldH;

  if (singleAngle !== 0) {
    const oldCenter = { x: origGroupBounds.cx, y: origGroupBounds.cy };
    const newLocalCenter = {
      x: (newGroupBounds.minX + newGroupBounds.maxX) / 2,
      y: (newGroupBounds.minY + newGroupBounds.maxY) / 2,
    };
    const worldCenter = rotatePoint(newLocalCenter, oldCenter, singleAngle);
    next.x = worldCenter.x - newW / 2;
    next.y = worldCenter.y - newH / 2;
    next.width = newW;
    next.height = newH;
    if (next.type === 'freedraw' || next.type === 'line' || next.type === 'arrow') {
      next.points = next.points.map(([px, py]) => [px * scaleX, py * scaleY]);
    } else if (next.type === 'text' && orig.type === 'text') {
      next.fontSize = Math.max(8, Math.round(orig.fontSize * scaleY));
      const dims = measureTextDimensions(next.text || 'Text', next.fontSize, next.fontFamily, next.lineHeight);
      next.width = Math.max(newW, dims.width);
      next.height = Math.max(newH, dims.height);
    }
  } else {
    const relX = orig.x - origGroupBounds.minX;
    const relY = orig.y - origGroupBounds.minY;
    next.x = newGroupBounds.minX + relX * scaleX;
    next.y = newGroupBounds.minY + relY * scaleY;
    next.width = Math.max(4, orig.width * scaleX);
    next.height = Math.max(4, orig.height * scaleY);
    if (next.type === 'freedraw' || next.type === 'line' || next.type === 'arrow') {
      const scaled = next.points.map(([px, py]): [number, number] => [px * scaleX, py * scaleY]);
      const norm = normalizeLinearPoints(scaled, next.x, next.y);
      next.x = norm.x;
      next.y = norm.y;
      next.width = norm.width;
      next.height = norm.height;
      next.points = norm.points;
    } else if (next.type === 'text' && orig.type === 'text') {
      next.fontSize = Math.max(8, Math.round(orig.fontSize * scaleY));
      const dims = measureTextDimensions(next.text || 'Text', next.fontSize, next.fontFamily, next.lineHeight);
      next.width = Math.max(next.width, dims.width);
      next.height = Math.max(next.height, dims.height);
    }
  }

  next.version += 1;
  next.versionNonce = randomNonce();
  next.updated = Date.now();
  return next;
}

export type AlignType = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function alignElements(
  elements: ExcaliElement[],
  selectedIds: Set<string>,
  align: AlignType
): ExcaliElement[] {
  const selected = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted && !e.locked);
  if (selected.length < 2) return elements;
  const common = getCommonBounds(selected);
  if (!common) return elements;

  const movedIds = new Set<string>();
  const updated = elements.map((el) => {
    if (!selectedIds.has(el.id) || el.isDeleted || el.locked) return el;
    const b = getElementRotatedBounds(el);
    let dx = 0;
    let dy = 0;
    switch (align) {
      case 'left':
        dx = common.minX - b.minX;
        break;
      case 'center':
        dx = common.cx - b.cx;
        break;
      case 'right':
        dx = common.maxX - b.maxX;
        break;
      case 'top':
        dy = common.minY - b.minY;
        break;
      case 'middle':
        dy = common.cy - b.cy;
        break;
      case 'bottom':
        dy = common.maxY - b.maxY;
        break;
    }
    if (dx === 0 && dy === 0) return el;
    movedIds.add(el.id);
    return {
      ...el,
      x: el.x + dx,
      y: el.y + dy,
      version: el.version + 1,
      versionNonce: randomNonce(),
      updated: Date.now(),
    };
  });

  return movedIds.size > 0 ? updateBoundConnectors(updated, movedIds) : updated;
}

export function distributeElements(
  elements: ExcaliElement[],
  selectedIds: Set<string>,
  axis: 'horizontal' | 'vertical'
): ExcaliElement[] {
  const selected = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted && !e.locked);
  if (selected.length < 3) return elements;

  const withBounds = selected.map((el) => ({ el, b: getElementRotatedBounds(el) }));
  if (axis === 'horizontal') {
    withBounds.sort((a, b) => a.b.minX - b.b.minX);
    const totalMin = withBounds[0].b.minX;
    const totalMax = withBounds[withBounds.length - 1].b.maxX;
    const totalElWidth = withBounds.reduce((acc, item) => acc + item.b.width, 0);
    const gap = (totalMax - totalMin - totalElWidth) / (withBounds.length - 1);

    let cursor = totalMin;
    const deltaMap = new Map<string, number>();
    for (const item of withBounds) {
      deltaMap.set(item.el.id, cursor - item.b.minX);
      cursor += item.b.width + gap;
    }
    const movedIds = new Set<string>();
    const next = elements.map((el) => {
      const dx = deltaMap.get(el.id);
      if (dx === undefined || Math.abs(dx) < 0.01) return el;
      movedIds.add(el.id);
      return {
        ...el,
        x: el.x + dx,
        version: el.version + 1,
        versionNonce: randomNonce(),
        updated: Date.now(),
      };
    });
    return updateBoundConnectors(next, movedIds);
  } else {
    withBounds.sort((a, b) => a.b.minY - b.b.minY);
    const totalMin = withBounds[0].b.minY;
    const totalMax = withBounds[withBounds.length - 1].b.maxY;
    const totalElHeight = withBounds.reduce((acc, item) => acc + item.b.height, 0);
    const gap = (totalMax - totalMin - totalElHeight) / (withBounds.length - 1);

    let cursor = totalMin;
    const deltaMap = new Map<string, number>();
    for (const item of withBounds) {
      deltaMap.set(item.el.id, cursor - item.b.minY);
      cursor += item.b.height + gap;
    }
    const movedIds = new Set<string>();
    const next = elements.map((el) => {
      const dy = deltaMap.get(el.id);
      if (dy === undefined || Math.abs(dy) < 0.01) return el;
      movedIds.add(el.id);
      return {
        ...el,
        y: el.y + dy,
        version: el.version + 1,
        versionNonce: randomNonce(),
        updated: Date.now(),
      };
    });
    return updateBoundConnectors(next, movedIds);
  }
}

export function reorderElements(
  elements: ExcaliElement[],
  selectedIds: Set<string>,
  direction: 'front' | 'back' | 'forward' | 'backward'
): ExcaliElement[] {
  if (selectedIds.size === 0) return elements;
  const next = [...elements];

  if (direction === 'front') {
    const unselected = next.filter((e) => !selectedIds.has(e.id));
    const selected = next.filter((e) => selectedIds.has(e.id));
    return [...unselected, ...selected];
  }
  if (direction === 'back') {
    const selected = next.filter((e) => selectedIds.has(e.id));
    const unselected = next.filter((e) => !selectedIds.has(e.id));
    return [...selected, ...unselected];
  }
  if (direction === 'forward') {
    for (let i = next.length - 2; i >= 0; i--) {
      if (selectedIds.has(next[i].id) && !selectedIds.has(next[i + 1].id)) {
        [next[i], next[i + 1]] = [next[i + 1], next[i]];
      }
    }
    return next;
  }
  // backward
  for (let i = 1; i < next.length; i++) {
    if (selectedIds.has(next[i].id) && !selectedIds.has(next[i - 1].id)) {
      [next[i], next[i - 1]] = [next[i - 1], next[i]];
    }
  }
  return next;
}
