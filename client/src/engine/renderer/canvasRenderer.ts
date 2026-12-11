import rough from 'roughjs';
import type { Drawable, Options } from 'roughjs/bin/core';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import getStroke from 'perfect-freehand';
import {
  AppState,
  ArrowheadType,
  Collaborator,
  ExcaliElement,
  ImageElement,
  LinearElement,
  Point,
  TextElement,
} from '@/types/drawing';
import { getFontFamilyString } from '@/lib/utils';
import {
  getElementAxisBounds,
  getShapeAnchorPoints,
  rotatePoint,
} from '@/engine/geometry/math';
import { getSelectionHandles, SelectionHandles } from '@/engine/selection/selectionManager';

interface CachedDrawable {
  key: string;
  drawable: Drawable;
}

const drawableCache = new Map<string, CachedDrawable>();
const imageCache = new Map<string, HTMLImageElement>();
const generator = rough.generator();

function getStrokeLineDash(style: ExcaliElement['strokeStyle'], strokeWidth: number): number[] | undefined {
  if (style === 'dashed') return [Math.max(8, strokeWidth * 4), Math.max(6, strokeWidth * 2.5)];
  if (style === 'dotted') return [1.5, Math.max(4, strokeWidth * 2.2)];
  return undefined;
}

function getRoughOptions(el: ExcaliElement): Options {
  const dash = getStrokeLineDash(el.strokeStyle, el.strokeWidth);
  return {
    seed: el.seed,
    roughness: el.roughness,
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    fill: el.backgroundColor === 'transparent' ? undefined : el.backgroundColor,
    fillStyle: el.fillStyle,
    fillWeight: Math.max(1, el.strokeWidth * 0.6),
    hachureGap: Math.max(4, el.strokeWidth * 3),
    strokeLineDash: dash,
    disableMultiStroke: el.roughness === 0,
    bowing: el.roughness === 0 ? 0 : 1,
  };
}

function buildRoundedRectPath(x: number, y: number, w: number, h: number, r: number): string {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  return [
    `M ${x + radius} ${y}`,
    `L ${x + w - radius} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + radius}`,
    `L ${x + w} ${y + h - radius}`,
    `Q ${x + w} ${y + h} ${x + w - radius} ${y + h}`,
    `L ${x + radius} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - radius}`,
    `L ${x} ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    'Z',
  ].join(' ');
}

function buildDiamondPath(w: number, h: number, round: boolean): string {
  const hw = w / 2;
  const hh = h / 2;
  if (!round) {
    return `M ${hw} 0 L ${w} ${hh} L ${hw} ${h} L 0 ${hh} Z`;
  }
  const r = Math.min(w, h) * 0.08;
  return [
    `M ${hw - r} ${r} Q ${hw} 0 ${hw + r} ${r}`,
    `L ${w - r} ${hh - r} Q ${w} ${hh} ${w - r} ${hh + r}`,
    `L ${hw + r} ${h - r} Q ${hw} ${h} ${hw - r} ${h - r}`,
    `L ${r} ${hh + r} Q 0 ${hh} ${r} ${hh - r} Z`,
  ].join(' ');
}

function getOrCreateDrawable(el: ExcaliElement): Drawable | null {
  if (el.type === 'text' || el.type === 'image' || el.type === 'freedraw') return null;

  const key = [
    el.versionNonce,
    el.width,
    el.height,
    el.strokeColor,
    el.backgroundColor,
    el.fillStyle,
    el.strokeWidth,
    el.strokeStyle,
    el.roughness,
    el.roundness,
    el.type === 'line' || el.type === 'arrow' ? el.points.map((p) => p.join(',')).join(';') : '',
  ].join('|');

  const cached = drawableCache.get(el.id);
  if (cached && cached.key === key) {
    return cached.drawable;
  }

  const opts = getRoughOptions(el);
  let drawable: Drawable;

  if (el.type === 'rectangle') {
    if (el.roundness === 'round') {
      const r = Math.min(24, Math.min(el.width, el.height) * 0.2);
      drawable = generator.path(buildRoundedRectPath(0, 0, el.width, el.height, r), opts);
    } else {
      drawable = generator.rectangle(0, 0, el.width, el.height, opts);
    }
  } else if (el.type === 'ellipse') {
    drawable = generator.ellipse(el.width / 2, el.height / 2, el.width, el.height, opts);
  } else if (el.type === 'diamond') {
    drawable = generator.path(
      buildDiamondPath(el.width, el.height, el.roundness === 'round'),
      opts
    );
  } else if (el.type === 'line' || el.type === 'arrow') {
    if (el.points.length <= 2) {
      const p1 = el.points[0] ?? [0, 0];
      const p2 = el.points[1] ?? p1;
      drawable = generator.line(p1[0], p1[1], p2[0], p2[1], opts);
    } else if (el.roundness === 'round') {
      drawable = generator.curve(el.points, opts);
    } else {
      drawable = generator.linearPath(el.points, opts);
    }
  } else {
    return null;
  }

  drawableCache.set(el.id, { key, drawable });
  return drawable;
}

function getSvgPathFromStroke(stroke: number[][]): string {
  if (!stroke.length) return '';
  const d: (string | number)[] = ['M', stroke[0][0], stroke[0][1], 'Q'];
  for (let i = 0; i < stroke.length; i++) {
    const [x0, y0] = stroke[i];
    const [x1, y1] = stroke[(i + 1) % stroke.length];
    d.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  d.push('Z');
  return d.join(' ');
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  from: Point,
  type: ArrowheadType,
  strokeWidth: number,
  color: string
): void {
  if (type === 'none') return;
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const size = Math.max(10, strokeWidth * 4 + 6);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, strokeWidth);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'arrow') {
    const spread = Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(tip.x - size * Math.cos(angle - spread), tip.y - size * Math.sin(angle - spread));
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(tip.x - size * Math.cos(angle + spread), tip.y - size * Math.sin(angle + spread));
    ctx.stroke();
  } else if (type === 'triangle') {
    const spread = Math.PI / 6;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x - size * Math.cos(angle - spread), tip.y - size * Math.sin(angle - spread));
    ctx.lineTo(tip.x - size * Math.cos(angle + spread), tip.y - size * Math.sin(angle + spread));
    ctx.closePath();
    ctx.fill();
  } else if (type === 'dot') {
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, Math.max(3.5, strokeWidth * 1.8), 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'bar') {
    const perp = angle + Math.PI / 2;
    const half = size * 0.45;
    ctx.beginPath();
    ctx.moveTo(tip.x - half * Math.cos(perp), tip.y - half * Math.sin(perp));
    ctx.lineTo(tip.x + half * Math.cos(perp), tip.y + half * Math.sin(perp));
    ctx.stroke();
  }
  ctx.restore();
}

function drawTextElement(ctx: CanvasRenderingContext2D, el: TextElement): void {
  const lines = el.text.split('\n');
  ctx.save();
  ctx.font = `${el.fontSize}px ${getFontFamilyString(el.fontFamily)}`;
  ctx.fillStyle = el.strokeColor;
  ctx.textBaseline = 'top';

  const lineH = el.fontSize * (el.lineHeight || 1.25);
  let x = 4;
  if (el.textAlign === 'center') {
    ctx.textAlign = 'center';
    x = el.width / 2;
  } else if (el.textAlign === 'right') {
    ctx.textAlign = 'right';
    x = el.width - 4;
  } else {
    ctx.textAlign = 'left';
    x = 4;
  }

  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], x, 2 + i * lineH);
  }
  ctx.restore();
}

function getOrLoadImage(el: ImageElement, onLoadRedraw?: () => void): HTMLImageElement | null {
  let img = imageCache.get(el.dataUrl);
  if (!img) {
    img = new Image();
    img.src = el.dataUrl;
    img.onload = () => {
      onLoadRedraw?.();
    };
    imageCache.set(el.dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function renderSingleElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: ExcaliElement,
  options?: { isEraserTarget?: boolean; onImageLoad?: () => void }
): void {
  if (el.isDeleted) return;

  const b = getElementAxisBounds(el);
  ctx.save();
  ctx.globalAlpha = (el.opacity / 100) * (options?.isEraserTarget ? 0.35 : 1);

  if (el.angle !== 0) {
    ctx.translate(b.cx, b.cy);
    ctx.rotate(el.angle);
    ctx.translate(-b.cx, -b.cy);
  }

  ctx.translate(el.x, el.y);

  if (el.type === 'freedraw') {
    const inputPts = el.points.map(([px, py], i) => [
      px,
      py,
      el.pressures?.[i] ?? 0.5,
    ]);
    const outline = getStroke(inputPts, {
      size: Math.max(2, el.strokeWidth * 2.5),
      thinning: 0.5,
      smoothing: 0.5,
      streamline: 0.5,
      simulatePressure: !el.pressures || el.pressures.length === 0,
    });
    const pathData = getSvgPathFromStroke(outline);
    if (pathData) {
      const path = new Path2D(pathData);
      ctx.fillStyle = el.strokeColor;
      ctx.fill(path);
    }
  } else if (el.type === 'text') {
    drawTextElement(ctx, el);
  } else if (el.type === 'image') {
    const img = getOrLoadImage(el, options?.onImageLoad);
    if (img) {
      const crop = el.crop ?? { x: 0, y: 0, width: 1, height: 1 };
      const sx = crop.x * img.naturalWidth;
      const sy = crop.y * img.naturalHeight;
      const sw = Math.max(1, crop.width * img.naturalWidth);
      const sh = Math.max(1, crop.height * img.naturalHeight);
      if (el.roundness === 'round') {
        const r = Math.min(16, Math.min(el.width, el.height) * 0.1);
        ctx.beginPath();
        ctx.roundRect(0, 0, el.width, el.height, r);
        ctx.clip();
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, el.width, el.height);
    } else {
      ctx.strokeStyle = '#94a3b8';
      ctx.strokeRect(0, 0, el.width, el.height);
    }
  } else {
    const drawable = getOrCreateDrawable(el);
    if (drawable) {
      rc.draw(drawable);
    }
    if (el.type === 'arrow' || el.type === 'line') {
      const linear = el as LinearElement;
      if (linear.points.length >= 2) {
        const pStart = { x: linear.points[0][0], y: linear.points[0][1] };
        const pSecond = { x: linear.points[1][0], y: linear.points[1][1] };
        const pPrev = {
          x: linear.points[linear.points.length - 2][0],
          y: linear.points[linear.points.length - 2][1],
        };
        const pEnd = {
          x: linear.points[linear.points.length - 1][0],
          y: linear.points[linear.points.length - 1][1],
        };
        drawArrowhead(ctx, pStart, pSecond, linear.startArrowhead, linear.strokeWidth, linear.strokeColor);
        drawArrowhead(ctx, pEnd, pPrev, linear.endArrowhead, linear.strokeWidth, linear.strokeColor);
      }
    }
  }

  ctx.restore();
}

export interface RenderSceneParams {
  canvas: HTMLCanvasElement;
  elements: ExcaliElement[];
  appState: AppState;
  selectedIds: Set<string>;
  editingElementId: string | null;
  marqueeRect: { x: number; y: number; width: number; height: number } | null;
  snapHighlight: { shape: ExcaliElement; point: Point } | null;
  eraserHighlightedIds: Set<string>;
  collaborators: Collaborator[];
  onImageLoad?: () => void;
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  appState: AppState
): void {
  const { zoom, scrollX, scrollY, gridSize, theme } = appState;
  const step = gridSize * zoom;
  if (step < 8) return;

  ctx.save();
  ctx.strokeStyle = theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
  ctx.lineWidth = 1;

  const offsetX = ((scrollX * zoom) % step + step) % step;
  const offsetY = ((scrollY * zoom) % step + step) % step;

  ctx.beginPath();
  for (let x = offsetX; x < width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = offsetY; y < height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  handlesInfo: SelectionHandles,
  zoom: number,
  isLocked: boolean
): void {
  const { bounds, angle, handles } = handlesInfo;
  const center = { x: bounds.cx, y: bounds.cy };

  ctx.save();
  const color = isLocked ? '#94a3b8' : '#6366f1';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25 / zoom;

  if (handles.length === 2 && handles[0].type === 'start-point') {
    // Linear endpoint handles
    for (const h of handles) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(h.x, h.y, 5 / zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Draw rotated selection box
  const corners = [
    { x: bounds.minX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.minY },
    { x: bounds.maxX, y: bounds.maxY },
    { x: bounds.minX, y: bounds.maxY },
  ].map((c) => rotatePoint(c, center, angle));

  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (let i = 1; i < corners.length; i++) ctx.lineTo(corners[i].x, corners[i].y);
  ctx.closePath();
  ctx.stroke();

  if (!isLocked) {
    const topMid = rotatePoint({ x: bounds.cx, y: bounds.minY }, center, angle);
    const rotHandle = handles.find((h) => h.type === 'rotation');
    if (rotHandle) {
      ctx.beginPath();
      ctx.moveTo(topMid.x, topMid.y);
      ctx.lineTo(rotHandle.x, rotHandle.y);
      ctx.stroke();
    }

    const size = 8 / zoom;
    for (const h of handles) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5 / zoom;
      if (h.type === 'rotation') {
        ctx.beginPath();
        ctx.arc(h.x, h.y, size * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.roundRect(-size / 2, -size / 2, size, size, 2 / zoom);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

export function renderScene(params: RenderSceneParams): void {
  const {
    canvas,
    elements,
    appState,
    selectedIds,
    editingElementId,
    marqueeRect,
    snapHighlight,
    eraserHighlightedIds,
    collaborators,
    onImageLoad,
  } = params;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.width / dpr;
  const cssH = canvas.height / dpr;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Background
  ctx.fillStyle = appState.viewBackgroundColor;
  ctx.fillRect(0, 0, cssW, cssH);

  // 2. Optional Grid
  if (appState.showGrid) {
    drawGrid(ctx, cssW, cssH, appState);
  }

  // 3. Transform to world space
  ctx.save();
  ctx.scale(appState.zoom, appState.zoom);
  ctx.translate(appState.scrollX, appState.scrollY);

  const rc = rough.canvas(canvas);

  // Viewport culling bounds in world space
  const viewMinX = -appState.scrollX - 150;
  const viewMinY = -appState.scrollY - 150;
  const viewMaxX = viewMinX + cssW / appState.zoom + 300;
  const viewMaxY = viewMinY + cssH / appState.zoom + 300;

  for (const el of elements) {
    if (el.isDeleted || el.id === editingElementId) continue;
    const b = getElementAxisBounds(el);
    const maxDim = Math.max(b.width, b.height) + 120;
    if (
      b.cx + maxDim < viewMinX ||
      b.cx - maxDim > viewMaxX ||
      b.cy + maxDim < viewMinY ||
      b.cy - maxDim > viewMaxY
    ) {
      continue;
    }
    renderSingleElement(ctx, rc, el, {
      isEraserTarget: eraserHighlightedIds.has(el.id),
      onImageLoad,
    });
  }

  // 4. Snap highlight for connectors
  if (snapHighlight) {
    const anchors = getShapeAnchorPoints(snapHighlight.shape);
    ctx.save();
    ctx.strokeStyle = '#6366f1';
    ctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
    ctx.lineWidth = 2 / appState.zoom;
    const b = getElementAxisBounds(snapHighlight.shape);
    const center = { x: b.cx, y: b.cy };
    ctx.translate(center.x, center.y);
    ctx.rotate(snapHighlight.shape.angle);
    ctx.translate(-center.x, -center.y);
    ctx.strokeRect(
      b.minX - 6 / appState.zoom,
      b.minY - 6 / appState.zoom,
      b.width + 12 / appState.zoom,
      b.height + 12 / appState.zoom
    );
    ctx.restore();

    ctx.save();
    for (const a of anchors) {
      if (a.anchor === 'center') continue;
      ctx.beginPath();
      ctx.arc(a.point.x, a.point.y, 4 / appState.zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 1.5 / appState.zoom;
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(snapHighlight.point.x, snapHighlight.point.y, 6 / appState.zoom, 0, Math.PI * 2);
    ctx.fillStyle = '#6366f1';
    ctx.fill();
    ctx.restore();
  }

  // 5. Selection overlays
  const selectedElements = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted);
  if (selectedElements.length > 0) {
    if (selectedElements.length > 1) {
      // Subtle individual boxes
      ctx.save();
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.45)';
      ctx.lineWidth = 1 / appState.zoom;
      ctx.setLineDash([4 / appState.zoom, 4 / appState.zoom]);
      for (const el of selectedElements) {
        const b = getElementAxisBounds(el);
        ctx.save();
        ctx.translate(b.cx, b.cy);
        ctx.rotate(el.angle);
        ctx.translate(-b.cx, -b.cy);
        ctx.strokeRect(b.minX - 2 / appState.zoom, b.minY - 2 / appState.zoom, b.width + 4 / appState.zoom, b.height + 4 / appState.zoom);
        ctx.restore();
      }
      ctx.restore();
    }
    const handlesInfo = getSelectionHandles(selectedElements, appState.zoom);
    if (handlesInfo) {
      const anyLocked = selectedElements.every((e) => e.locked);
      drawSelectionOverlay(ctx, handlesInfo, appState.zoom, anyLocked);
    }
  }

  // 6. Marquee selection rectangle
  if (marqueeRect) {
    ctx.save();
    ctx.fillStyle = 'rgba(99, 102, 241, 0.08)';
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 1 / appState.zoom;
    ctx.fillRect(marqueeRect.x, marqueeRect.y, marqueeRect.width, marqueeRect.height);
    ctx.strokeRect(marqueeRect.x, marqueeRect.y, marqueeRect.width, marqueeRect.height);
    ctx.restore();
  }

  // 7. Collaborator live cursors
  for (const collab of collaborators) {
    if (!collab.pointer) continue;
    const { x, y } = collab.pointer;
    ctx.save();
    ctx.translate(x, y);
    const invZoom = 1 / appState.zoom;
    ctx.scale(invZoom, invZoom);

    // Cursor arrow
    ctx.fillStyle = collab.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(4.5, 12.5);
    ctx.lineTo(10, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Name pill
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    const textW = ctx.measureText(collab.name).width;
    ctx.fillStyle = collab.color;
    ctx.beginPath();
    ctx.roundRect(10, 14, textW + 12, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(collab.name, 16, 24);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}
