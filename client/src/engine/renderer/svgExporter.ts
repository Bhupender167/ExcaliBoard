import rough from 'roughjs';
import getStroke from 'perfect-freehand';
import { AppState, ArrowheadType, ExcaliElement, LinearElement, Point } from '@/types/drawing';
import { getCommonBounds, getElementAxisBounds } from '@/engine/geometry/math';
import { getFontFamilyString } from '@/lib/utils';
import { renderSingleElement } from '@/engine/renderer/canvasRenderer';

export async function exportToCanvas(
  elements: ExcaliElement[],
  appState: AppState,
  options: { background?: boolean; padding?: number; scale?: number } = {}
): Promise<HTMLCanvasElement> {
  const padding = options.padding ?? 24;
  const scale = options.scale ?? 2;
  const active = elements.filter((e) => !e.isDeleted);
  const bounds = getCommonBounds(active);

  const width = bounds ? Math.max(100, bounds.width + padding * 2) : 640;
  const height = bounds ? Math.max(100, bounds.height + padding * 2) : 400;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  if (options.background !== false) {
    ctx.fillStyle = appState.viewBackgroundColor;
    ctx.fillRect(0, 0, width, height);
  }

  if (bounds) {
    ctx.translate(-bounds.minX + padding, -bounds.minY + padding);
  }

  const rc = rough.canvas(canvas);
  // Preload any images
  await Promise.all(
    active
      .filter((e) => e.type === 'image')
      .map(
        (e) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = (e as Extract<ExcaliElement, { type: 'image' }>).dataUrl;
          })
      )
  );

  for (const el of active) {
    renderSingleElement(ctx, rc, el);
  }

  return canvas;
}

export async function exportToPngBlob(
  elements: ExcaliElement[],
  appState: AppState,
  background = true
): Promise<Blob> {
  const canvas = await exportToCanvas(elements, appState, { background, scale: 2 });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export PNG'));
    }, 'image/png');
  });
}

export async function generateThumbnailDataUrl(
  elements: ExcaliElement[],
  appState: AppState
): Promise<string> {
  const active = elements.filter((e) => !e.isDeleted);
  if (active.length === 0) return '';
  const canvas = await exportToCanvas(active, appState, { background: true, padding: 16, scale: 0.5 });
  return canvas.toDataURL('image/png', 0.7);
}

function getSvgArrowhead(
  svgNS: string,
  tip: Point,
  from: Point,
  type: ArrowheadType,
  strokeWidth: number,
  color: string
): Element | null {
  if (type === 'none') return null;
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const size = Math.max(10, strokeWidth * 4 + 6);
  const spread = Math.PI / 6;

  if (type === 'arrow') {
    const p1x = tip.x - size * Math.cos(angle - spread);
    const p1y = tip.y - size * Math.sin(angle - spread);
    const p2x = tip.x - size * Math.cos(angle + spread);
    const p2y = tip.y - size * Math.sin(angle + spread);
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', `M ${p1x} ${p1y} L ${tip.x} ${tip.y} L ${p2x} ${p2y}`);
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', String(Math.max(1.5, strokeWidth)));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    return path;
  }
  if (type === 'triangle') {
    const p1x = tip.x - size * Math.cos(angle - spread);
    const p1y = tip.y - size * Math.sin(angle - spread);
    const p2x = tip.x - size * Math.cos(angle + spread);
    const p2y = tip.y - size * Math.sin(angle + spread);
    const poly = document.createElementNS(svgNS, 'polygon');
    poly.setAttribute('points', `${tip.x},${tip.y} ${p1x},${p1y} ${p2x},${p2y}`);
    poly.setAttribute('fill', color);
    return poly;
  }
  if (type === 'dot') {
    const c = document.createElementNS(svgNS, 'circle');
    c.setAttribute('cx', String(tip.x));
    c.setAttribute('cy', String(tip.y));
    c.setAttribute('r', String(Math.max(3.5, strokeWidth * 1.8)));
    c.setAttribute('fill', color);
    return c;
  }
  if (type === 'bar') {
    const perp = angle + Math.PI / 2;
    const half = size * 0.45;
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', String(tip.x - half * Math.cos(perp)));
    line.setAttribute('y1', String(tip.y - half * Math.sin(perp)));
    line.setAttribute('x2', String(tip.x + half * Math.cos(perp)));
    line.setAttribute('y2', String(tip.y + half * Math.sin(perp)));
    line.setAttribute('stroke', color);
    line.setAttribute('stroke-width', String(Math.max(1.5, strokeWidth)));
    line.setAttribute('stroke-linecap', 'round');
    return line;
  }
  return null;
}

export function exportToSvgString(
  elements: ExcaliElement[],
  appState: AppState,
  background = true
): string {
  const svgNS = 'http://www.w3.org/2000/svg';
  const padding = 24;
  const active = elements.filter((e) => !e.isDeleted);
  const bounds = getCommonBounds(active);
  const width = bounds ? Math.max(100, bounds.width + padding * 2) : 640;
  const height = bounds ? Math.max(100, bounds.height + padding * 2) : 400;

  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('xmlns', svgNS);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('width', String(Math.round(width)));
  svg.setAttribute('height', String(Math.round(height)));

  if (background) {
    const bg = document.createElementNS(svgNS, 'rect');
    bg.setAttribute('x', '0');
    bg.setAttribute('y', '0');
    bg.setAttribute('width', String(width));
    bg.setAttribute('height', String(height));
    bg.setAttribute('fill', appState.viewBackgroundColor);
    svg.appendChild(bg);
  }

  const rs = rough.svg(svg);
  const offsetX = bounds ? -bounds.minX + padding : 0;
  const offsetY = bounds ? -bounds.minY + padding : 0;

  for (const el of active) {
    const g = document.createElementNS(svgNS, 'g');
    const b = getElementAxisBounds(el);
    const transforms: string[] = [`translate(${offsetX}, ${offsetY})`];
    if (el.angle !== 0) {
      const deg = (el.angle * 180) / Math.PI;
      transforms.push(`rotate(${deg} ${b.cx} ${b.cy})`);
    }
    transforms.push(`translate(${el.x}, ${el.y})`);
    g.setAttribute('transform', transforms.join(' '));
    g.setAttribute('opacity', String(el.opacity / 100));

    const opts = {
      seed: el.seed,
      roughness: el.roughness,
      stroke: el.strokeColor,
      strokeWidth: el.strokeWidth,
      fill: el.backgroundColor === 'transparent' ? undefined : el.backgroundColor,
      fillStyle: el.fillStyle,
      disableMultiStroke: el.roughness === 0,
      bowing: el.roughness === 0 ? 0 : 1,
    };

    if (el.type === 'rectangle') {
      g.appendChild(rs.rectangle(0, 0, el.width, el.height, opts));
    } else if (el.type === 'ellipse') {
      g.appendChild(rs.ellipse(el.width / 2, el.height / 2, el.width, el.height, opts));
    } else if (el.type === 'diamond') {
      const hw = el.width / 2;
      const hh = el.height / 2;
      g.appendChild(rs.path(`M ${hw} 0 L ${el.width} ${hh} L ${hw} ${el.height} L 0 ${hh} Z`, opts));
    } else if (el.type === 'line' || el.type === 'arrow') {
      const linear = el as LinearElement;
      if (linear.points.length <= 2) {
        const p1 = linear.points[0] ?? [0, 0];
        const p2 = linear.points[1] ?? p1;
        g.appendChild(rs.line(p1[0], p1[1], p2[0], p2[1], opts));
      } else {
        g.appendChild(rs.linearPath(linear.points, opts));
      }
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
        const h1 = getSvgArrowhead(svgNS, pStart, pSecond, linear.startArrowhead, linear.strokeWidth, linear.strokeColor);
        const h2 = getSvgArrowhead(svgNS, pEnd, pPrev, linear.endArrowhead, linear.strokeWidth, linear.strokeColor);
        if (h1) g.appendChild(h1);
        if (h2) g.appendChild(h2);
      }
    } else if (el.type === 'freedraw') {
      const stroke = getStroke(
        el.points.map(([px, py], i) => [px, py, el.pressures?.[i] ?? 0.5]),
        { size: Math.max(2, el.strokeWidth * 2.5), thinning: 0.5, smoothing: 0.5, streamline: 0.5 }
      );
      if (stroke.length > 0) {
        const d = ['M', stroke[0][0], stroke[0][1], 'Q'];
        for (let i = 0; i < stroke.length; i++) {
          const [x0, y0] = stroke[i];
          const [x1, y1] = stroke[(i + 1) % stroke.length];
          d.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
        }
        d.push('Z');
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', d.join(' '));
        path.setAttribute('fill', el.strokeColor);
        g.appendChild(path);
      }
    } else if (el.type === 'text') {
      const lines = el.text.split('\n');
      const lineH = el.fontSize * (el.lineHeight || 1.25);
      for (let i = 0; i < lines.length; i++) {
        const t = document.createElementNS(svgNS, 'text');
        const anchor = el.textAlign === 'center' ? 'middle' : el.textAlign === 'right' ? 'end' : 'start';
        const tx = el.textAlign === 'center' ? el.width / 2 : el.textAlign === 'right' ? el.width - 4 : 4;
        t.setAttribute('x', String(tx));
        t.setAttribute('y', String(2 + el.fontSize + i * lineH));
        t.setAttribute('font-size', String(el.fontSize));
        t.setAttribute('font-family', getFontFamilyString(el.fontFamily));
        t.setAttribute('fill', el.strokeColor);
        t.setAttribute('text-anchor', anchor);
        t.textContent = lines[i];
        g.appendChild(t);
      }
    } else if (el.type === 'image') {
      const img = document.createElementNS(svgNS, 'image');
      img.setAttribute('href', el.dataUrl);
      img.setAttribute('x', '0');
      img.setAttribute('y', '0');
      img.setAttribute('width', String(el.width));
      img.setAttribute('height', String(el.height));
      img.setAttribute('preserveAspectRatio', 'none');
      g.appendChild(img);
    }

    svg.appendChild(g);
  }

  return new XMLSerializer().serializeToString(svg);
}
