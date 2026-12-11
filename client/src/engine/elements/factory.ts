import { nanoid } from 'nanoid';
import {
  AppState,
  ExcaliElement,
  FreedrawElement,
  GenericElement,
  ImageElement,
  LinearElement,
  TextElement,
} from '@/types/drawing';
import { randomNonce, randomSeed } from '@/lib/utils';
import { measureTextDimensions } from '@/engine/geometry/math';

function createBase(
  type: ExcaliElement['type'],
  x: number,
  y: number,
  width: number,
  height: number,
  appState: AppState
) {
  return {
    id: nanoid(12),
    type,
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor: appState.currentItemStrokeColor,
    backgroundColor: appState.currentItemBackgroundColor,
    fillStyle: appState.currentItemFillStyle,
    strokeWidth: appState.currentItemStrokeWidth,
    strokeStyle: appState.currentItemStrokeStyle,
    roughness: appState.currentItemRoughness,
    opacity: appState.currentItemOpacity,
    roundness: appState.currentItemRoundness,
    seed: randomSeed(),
    version: 1,
    versionNonce: randomNonce(),
    isDeleted: false,
    groupIds: [],
    locked: false,
    boundElements: null,
    updated: Date.now(),
  };
}

export function createShapeElement(
  type: 'rectangle' | 'diamond' | 'ellipse',
  x: number,
  y: number,
  width: number,
  height: number,
  appState: AppState
): GenericElement {
  return {
    ...createBase(type, x, y, width, height, appState),
    type,
  };
}

export function createLinearElement(
  type: 'line' | 'arrow',
  x: number,
  y: number,
  points: [number, number][],
  appState: AppState
): LinearElement {
  return {
    ...createBase(type, x, y, 1, 1, appState),
    type,
    points,
    startBinding: null,
    endBinding: null,
    startArrowhead: 'none',
    endArrowhead: type === 'arrow' ? 'arrow' : 'none',
  };
}

export function createFreedrawElement(
  x: number,
  y: number,
  points: [number, number][],
  appState: AppState,
  pressures: number[] = []
): FreedrawElement {
  return {
    ...createBase('freedraw', x, y, 1, 1, appState),
    type: 'freedraw',
    points,
    pressures,
  };
}

export function createTextElement(
  x: number,
  y: number,
  text: string,
  appState: AppState,
  containerId: string | null = null
): TextElement {
  const lineHeight = 1.25;
  const dims = measureTextDimensions(
    text || 'Text',
    appState.currentItemFontSize,
    appState.currentItemFontFamily,
    lineHeight
  );
  return {
    ...createBase('text', x, y, dims.width, dims.height, appState),
    type: 'text',
    backgroundColor: 'transparent',
    text,
    fontSize: appState.currentItemFontSize,
    fontFamily: appState.currentItemFontFamily,
    textAlign: appState.currentItemTextAlign,
    containerId,
    lineHeight,
  };
}

export function createImageElement(
  x: number,
  y: number,
  width: number,
  height: number,
  dataUrl: string,
  naturalWidth: number,
  naturalHeight: number,
  appState: AppState
): ImageElement {
  return {
    ...createBase('image', x, y, width, height, appState),
    type: 'image',
    backgroundColor: 'transparent',
    fileId: nanoid(10),
    dataUrl,
    naturalWidth,
    naturalHeight,
  };
}

export function cloneElementsWithNewIds(elements: ExcaliElement[], offsetX = 20, offsetY = 20): ExcaliElement[] {
  const idMap = new Map<string, string>();
  const groupMap = new Map<string, string>();

  for (const el of elements) {
    idMap.set(el.id, nanoid(12));
    for (const gid of el.groupIds) {
      if (!groupMap.has(gid)) {
        groupMap.set(gid, nanoid(10));
      }
    }
  }

  return elements.map((el) => {
    const newId = idMap.get(el.id)!;
    const cloned = structuredClone(el);
    cloned.id = newId;
    cloned.x += offsetX;
    cloned.y += offsetY;
    cloned.seed = randomSeed();
    cloned.version = 1;
    cloned.versionNonce = randomNonce();
    cloned.updated = Date.now();
    cloned.groupIds = el.groupIds.map((g) => groupMap.get(g) ?? g);
    cloned.boundElements = null;

    if (cloned.type === 'line' || cloned.type === 'arrow') {
      if (cloned.startBinding) {
        const mapped = idMap.get(cloned.startBinding.elementId);
        cloned.startBinding = mapped ? { ...cloned.startBinding, elementId: mapped } : null;
      }
      if (cloned.endBinding) {
        const mapped = idMap.get(cloned.endBinding.elementId);
        cloned.endBinding = mapped ? { ...cloned.endBinding, elementId: mapped } : null;
      }
    }
    return cloned;
  });
}
