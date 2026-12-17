import {
  ExcaliElement,
  FontFamily,
  LinearElement,
  Point,
  PointBinding,
} from '@/types/drawing';
import { getFontFamilyString } from '@/lib/utils';

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export function rotatePoint(p: Point, center: Point, angle: number): Point {
  if (angle === 0) return p;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return distance(p, a);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return distance(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/**
 * Normalizes linear or freedraw element points so (x, y) is always the top-left
 * of its local bounding box and width/height match the point span.
 */
export function normalizeLinearPoints(
  points: [number, number][],
  originX: number,
  originY: number
): { x: number; y: number; width: number; height: number; points: [number, number][] } {
  if (points.length === 0) {
    return { x: originX, y: originY, width: 0, height: 0, points: [[0, 0]] };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [px, py] of points) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  const shifted: [number, number][] = points.map(([px, py]) => [px - minX, py - minY]);
  return {
    x: originX + minX,
    y: originY + minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
    points: shifted,
  };
}

export function getElementAxisBounds(el: ExcaliElement): Bounds {
  let minX = el.x;
  let minY = el.y;
  let maxX = el.x + el.width;
  let maxY = el.y + el.height;

  if (el.type === 'line' || el.type === 'arrow' || el.type === 'freedraw') {
    if (el.points.length > 0) {
      minX = Infinity;
      minY = Infinity;
      maxX = -Infinity;
      maxY = -Infinity;
      for (const [px, py] of el.points) {
        const wx = el.x + px;
        const wy = el.y + py;
        if (wx < minX) minX = wx;
        if (wy < minY) minY = wy;
        if (wx > maxX) maxX = wx;
        if (wy > maxY) maxY = wy;
      }
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: minX + width / 2,
    cy: minY + height / 2,
  };
}

export function getElementWorldCorners(el: ExcaliElement): Point[] {
  const b = getElementAxisBounds(el);
  const center = { x: b.cx, y: b.cy };
  const corners: Point[] = [
    { x: b.minX, y: b.minY },
    { x: b.maxX, y: b.minY },
    { x: b.maxX, y: b.maxY },
    { x: b.minX, y: b.maxY },
  ];
  return corners.map((c) => rotatePoint(c, center, el.angle));
}

export function getElementRotatedBounds(el: ExcaliElement): Bounds {
  if (!el.angle) return getElementAxisBounds(el);
  const corners = getElementWorldCorners(el);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: minX + width / 2,
    cy: minY + height / 2,
  };
}

export function getCommonBounds(elements: ExcaliElement[]): Bounds | null {
  const active = elements.filter((e) => !e.isDeleted);
  if (active.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    const b = getElementRotatedBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }
  const width = maxX - minX;
  const height = maxY - minY;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width,
    height,
    cx: minX + width / 2,
    cy: minY + height / 2,
  };
}

export function hitTestElement(
  el: ExcaliElement,
  worldX: number,
  worldY: number,
  zoom = 1
): boolean {
  if (el.isDeleted) return false;
  const threshold = Math.max(8, 10 / zoom) + el.strokeWidth / 2;
  const b = getElementAxisBounds(el);
  const local = rotatePoint({ x: worldX, y: worldY }, { x: b.cx, y: b.cy }, -el.angle);

  switch (el.type) {
    case 'rectangle':
    case 'image':
    case 'text': {
      const pad = el.type === 'text' ? 4 : threshold;
      const inside =
        local.x >= b.minX - pad &&
        local.x <= b.maxX + pad &&
        local.y >= b.minY - pad &&
        local.y <= b.maxY + pad;
      if (!inside) return false;
      if (el.type === 'rectangle' && el.backgroundColor === 'transparent') {
        const innerPad = threshold;
        const strictlyInside =
          local.x > b.minX + innerPad &&
          local.x < b.maxX - innerPad &&
          local.y > b.minY + innerPad &&
          local.y < b.maxY - innerPad;
        return !strictlyInside;
      }
      return true;
    }

    case 'ellipse': {
      const rx = Math.max(1, b.width / 2);
      const ry = Math.max(1, b.height / 2);
      const nx = (local.x - b.cx) / (rx + threshold);
      const ny = (local.y - b.cy) / (ry + threshold);
      const outer = nx * nx + ny * ny <= 1;
      if (!outer) return false;
      if (el.backgroundColor === 'transparent' && rx > threshold && ry > threshold) {
        const ix = (local.x - b.cx) / (rx - threshold);
        const iy = (local.y - b.cy) / (ry - threshold);
        return ix * ix + iy * iy >= 1;
      }
      return true;
    }

    case 'diamond': {
      const hw = Math.max(1, b.width / 2);
      const hh = Math.max(1, b.height / 2);
      const dx = Math.abs(local.x - b.cx);
      const dy = Math.abs(local.y - b.cy);
      const dist = dx / (hw + threshold) + dy / (hh + threshold);
      if (dist > 1) return false;
      if (el.backgroundColor === 'transparent' && hw > threshold && hh > threshold) {
        const inner = dx / (hw - threshold) + dy / (hh - threshold);
        return inner >= 1;
      }
      return true;
    }

    case 'line':
    case 'arrow':
    case 'freedraw': {
      if (el.points.length === 0) return false;
      if (el.points.length === 1) {
        return distance(local, { x: el.x + el.points[0][0], y: el.y + el.points[0][1] }) <= threshold;
      }
      for (let i = 0; i < el.points.length - 1; i++) {
        const p1 = { x: el.x + el.points[i][0], y: el.y + el.points[i][1] };
        const p2 = { x: el.x + el.points[i + 1][0], y: el.y + el.points[i + 1][1] };
        if (distanceToSegment(local, p1, p2) <= threshold) return true;
      }
      return false;
    }
  }
}

export function doesElementIntersectRect(
  el: ExcaliElement,
  rect: { x: number; y: number; width: number; height: number }
): boolean {
  if (el.isDeleted) return false;
  const rx1 = Math.min(rect.x, rect.x + rect.width);
  const ry1 = Math.min(rect.y, rect.y + rect.height);
  const rx2 = Math.max(rect.x, rect.x + rect.width);
  const ry2 = Math.max(rect.y, rect.y + rect.height);
  const b = getElementRotatedBounds(el);
  return !(b.maxX < rx1 || b.minX > rx2 || b.maxY < ry1 || b.minY > ry2);
}

let measureCanvas: HTMLCanvasElement | null = null;

export function measureTextDimensions(
  text: string,
  fontSize: number,
  fontFamily: FontFamily,
  lineHeight = 1.25
): { width: number; height: number } {
  const isJsdom = typeof navigator !== 'undefined' && navigator.userAgent.includes('jsdom');
  if (typeof document === 'undefined' || isJsdom) {
    const lines = text.split('\n');
    const maxChars = Math.max(1, ...lines.map((l) => l.length));
    return {
      width: Math.max(24, Math.ceil(maxChars * fontSize * 0.6 + 8)),
      height: Math.ceil(Math.max(1, lines.length) * fontSize * lineHeight + 4),
    };
  }
  if (!measureCanvas) {
    measureCanvas = document.createElement('canvas');
  }
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = measureCanvas.getContext('2d');
  } catch {
    ctx = null;
  }
  const lines = text.split('\n');
  let maxWidth = 16;
  if (ctx) {
    ctx.font = `${fontSize}px ${getFontFamilyString(fontFamily)}`;
    for (const line of lines) {
      const m = ctx.measureText(line || ' ');
      if (m.width > maxWidth) maxWidth = m.width;
    }
  } else {
    const maxChars = Math.max(1, ...lines.map((l) => l.length));
    maxWidth = Math.max(24, maxChars * fontSize * 0.6);
  }
  return {
    width: Math.ceil(maxWidth + 8),
    height: Math.ceil(Math.max(1, lines.length) * fontSize * lineHeight + 4),
  };
}

export function isBindableShape(el: ExcaliElement): boolean {
  return (
    !el.isDeleted &&
    (el.type === 'rectangle' ||
      el.type === 'diamond' ||
      el.type === 'ellipse' ||
      el.type === 'text' ||
      el.type === 'image')
  );
}

/**
 * Returns snap anchor points on the boundary + center of a bindable shape.
 */
export function getShapeAnchorPoints(shape: ExcaliElement): Array<{
  point: Point;
  anchor: 'top' | 'right' | 'bottom' | 'left' | 'center';
}> {
  const b = getElementAxisBounds(shape);
  const center = { x: b.cx, y: b.cy };
  const raw: Array<{ point: Point; anchor: 'top' | 'right' | 'bottom' | 'left' | 'center' }> = [
    { point: { x: b.cx, y: b.minY }, anchor: 'top' },
    { point: { x: b.maxX, y: b.cy }, anchor: 'right' },
    { point: { x: b.cx, y: b.maxY }, anchor: 'bottom' },
    { point: { x: b.minX, y: b.cy }, anchor: 'left' },
    { point: { x: b.cx, y: b.cy }, anchor: 'center' },
  ];
  return raw.map((item) => ({
    anchor: item.anchor,
    point: rotatePoint(item.point, center, shape.angle),
  }));
}

/**
 * Finds the best bindable shape and boundary snap point near a world point.
 */
export function findSnapBindingForPoint(
  elements: ExcaliElement[],
  point: Point,
  zoom: number,
  excludeIds: Set<string> = new Set()
): { binding: PointBinding; snappedPoint: Point; shape: ExcaliElement } | null {
  const snapDist = Math.max(18, 22 / zoom);
  let best: {
    dist: number;
    binding: PointBinding;
    snappedPoint: Point;
    shape: ExcaliElement;
  } | null = null;

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (excludeIds.has(el.id) || !isBindableShape(el)) continue;

    // 1. Check cardinal anchors first
    const anchors = getShapeAnchorPoints(el);
    for (const a of anchors) {
      if (a.anchor === 'center') continue;
      const d = distance(point, a.point);
      if (d <= snapDist && (!best || d < best.dist)) {
        best = {
          dist: d,
          shape: el,
          snappedPoint: a.point,
          binding: {
            elementId: el.id,
            focus: 0,
            gap: 4,
            anchor: a.anchor,
          },
        };
      }
    }

    // 2. Check general boundary intersection if pointer is near or inside shape
    const b = getElementAxisBounds(el);
    const center = { x: b.cx, y: b.cy };
    const local = rotatePoint(point, center, -el.angle);
    const pad = snapDist;
    if (
      local.x >= b.minX - pad &&
      local.x <= b.maxX + pad &&
      local.y >= b.minY - pad &&
      local.y <= b.maxY + pad
    ) {
      const edgePt = projectPointToShapeBoundary(el, point);
      const d = distance(point, edgePt.point);
      if (d <= snapDist && (!best || d < best.dist)) {
        best = {
          dist: d,
          shape: el,
          snappedPoint: edgePt.point,
          binding: {
            elementId: el.id,
            focus: edgePt.angle,
            gap: 4,
          },
        };
      }
    }
  }

  return best ? { binding: best.binding, snappedPoint: best.snappedPoint, shape: best.shape } : null;
}

export function projectPointToShapeBoundary(
  shape: ExcaliElement,
  worldPoint: Point
): { point: Point; angle: number } {
  const b = getElementAxisBounds(shape);
  const center = { x: b.cx, y: b.cy };
  const local = rotatePoint(worldPoint, center, -shape.angle);
  const dx = local.x - b.cx;
  const dy = local.y - b.cy;
  const theta = Math.atan2(dy, dx);
  const hw = Math.max(1, b.width / 2);
  const hh = Math.max(1, b.height / 2);

  let lx = b.cx;
  let ly = b.cy;

  if (shape.type === 'ellipse') {
    lx = b.cx + hw * Math.cos(theta);
    ly = b.cy + hh * Math.sin(theta);
  } else if (shape.type === 'diamond') {
    const absCos = Math.abs(Math.cos(theta));
    const absSin = Math.abs(Math.sin(theta));
    const t = 1 / Math.max(1e-6, absCos / hw + absSin / hh);
    lx = b.cx + t * Math.cos(theta);
    ly = b.cy + t * Math.sin(theta);
  } else {
    const absCos = Math.abs(Math.cos(theta));
    const absSin = Math.abs(Math.sin(theta));
    const sx = absCos > 1e-6 ? hw / absCos : Infinity;
    const sy = absSin > 1e-6 ? hh / absSin : Infinity;
    const t = Math.min(sx, sy);
    lx = b.cx + t * Math.cos(theta);
    ly = b.cy + t * Math.sin(theta);
  }

  return {
    point: rotatePoint({ x: lx, y: ly }, center, shape.angle),
    angle: theta,
  };
}

export function resolveBindingPoint(shape: ExcaliElement, binding: PointBinding): Point {
  const b = getElementAxisBounds(shape);
  const center = { x: b.cx, y: b.cy };
  const gap = binding.gap ?? 4;
  const hw = Math.max(1, b.width / 2);
  const hh = Math.max(1, b.height / 2);

  if (binding.anchor) {
    let local: Point = { x: b.cx, y: b.cy };
    switch (binding.anchor) {
      case 'top':
        local = { x: b.cx, y: b.minY - gap };
        break;
      case 'right':
        local = { x: b.maxX + gap, y: b.cy };
        break;
      case 'bottom':
        local = { x: b.cx, y: b.maxY + gap };
        break;
      case 'left':
        local = { x: b.minX - gap, y: b.cy };
        break;
      case 'center':
      default:
        local = { x: b.cx, y: b.cy };
        break;
    }
    return rotatePoint(local, center, shape.angle);
  }

  const theta = binding.focus;
  let lx = b.cx;
  let ly = b.cy;
  if (shape.type === 'ellipse') {
    lx = b.cx + (hw + gap) * Math.cos(theta);
    ly = b.cy + (hh + gap) * Math.sin(theta);
  } else if (shape.type === 'diamond') {
    const absCos = Math.abs(Math.cos(theta));
    const absSin = Math.abs(Math.sin(theta));
    const t = 1 / Math.max(1e-6, absCos / (hw + gap) + absSin / (hh + gap));
    lx = b.cx + t * Math.cos(theta);
    ly = b.cy + t * Math.sin(theta);
  } else {
    const absCos = Math.abs(Math.cos(theta));
    const absSin = Math.abs(Math.sin(theta));
    const sx = absCos > 1e-6 ? (hw + gap) / absCos : Infinity;
    const sy = absSin > 1e-6 ? (hh + gap) / absSin : Infinity;
    const t = Math.min(sx, sy);
    lx = b.cx + t * Math.cos(theta);
    ly = b.cy + t * Math.sin(theta);
  }

  return rotatePoint({ x: lx, y: ly }, center, shape.angle);
}

/**
 * Recomputes connected arrow/line endpoints when shapes move, resize, or rotate.
 */
export function updateBoundConnectors(
  elements: ExcaliElement[],
  movedShapeIds: Set<string>
): ExcaliElement[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  let changed = false;

  const next = elements.map((el) => {
    if ((el.type !== 'arrow' && el.type !== 'line') || el.isDeleted) return el;
    const linear = el as LinearElement;
    const touchesStart =
      linear.startBinding && movedShapeIds.has(linear.startBinding.elementId);
    const touchesEnd =
      linear.endBinding && movedShapeIds.has(linear.endBinding.elementId);
    if (!touchesStart && !touchesEnd) return el;

    const worldPoints: [number, number][] = linear.points.map(([px, py]) => [
      linear.x + px,
      linear.y + py,
    ]);

    if (touchesStart && linear.startBinding) {
      const target = byId.get(linear.startBinding.elementId);
      if (target && !target.isDeleted) {
        const p = resolveBindingPoint(target, linear.startBinding);
        worldPoints[0] = [p.x, p.y];
      }
    }

    if (touchesEnd && linear.endBinding) {
      const target = byId.get(linear.endBinding.elementId);
      if (target && !target.isDeleted) {
        const p = resolveBindingPoint(target, linear.endBinding);
        worldPoints[worldPoints.length - 1] = [p.x, p.y];
      }
    }

    const originX = worldPoints[0][0];
    const originY = worldPoints[0][1];
    const relPoints: [number, number][] = worldPoints.map(([wx, wy]) => [
      wx - originX,
      wy - originY,
    ]);
    const norm = normalizeLinearPoints(relPoints, originX, originY);
    changed = true;
    return {
      ...linear,
      x: norm.x,
      y: norm.y,
      width: norm.width,
      height: norm.height,
      points: norm.points,
      angle: 0,
      version: linear.version + 1,
      versionNonce: Math.floor(Math.random() * 2147483647) + 1,
      updated: Date.now(),
    };
  });

  return changed ? next : elements;
}
