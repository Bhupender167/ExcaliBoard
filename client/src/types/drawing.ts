export type ToolType =
  | 'selection'
  | 'rectangle'
  | 'diamond'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'freedraw'
  | 'text'
  | 'image'
  | 'eraser'
  | 'hand';

export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type FillStyle = 'solid' | 'hachure' | 'cross-hatch';
export type EdgeStyle = 'sharp' | 'round';
export type FontFamily = 'hand' | 'sans' | 'mono';
export type TextAlign = 'left' | 'center' | 'right';
export type ArrowheadType = 'none' | 'arrow' | 'dot' | 'bar' | 'triangle';

export interface Point {
  x: number;
  y: number;
}

export interface PointBinding {
  elementId: string;
  /** -1..1 offset along the edge or normalized anchor angle */
  focus: number;
  gap: number;
  /** Optional anchor side hint */
  anchor?: 'top' | 'right' | 'bottom' | 'left' | 'center';
}

export interface BoundElementRef {
  id: string;
  type: 'arrow' | 'text';
}

export interface BaseElement {
  id: string;
  type: 'rectangle' | 'diamond' | 'ellipse' | 'line' | 'arrow' | 'freedraw' | 'text' | 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number; // radians
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  roughness: number; // 0, 1, 2
  opacity: number; // 0..100
  roundness: EdgeStyle;
  seed: number;
  version: number;
  versionNonce: number;
  isDeleted: boolean;
  groupIds: string[];
  locked: boolean;
  boundElements: BoundElementRef[] | null;
  updated: number;
}

export interface GenericElement extends BaseElement {
  type: 'rectangle' | 'diamond' | 'ellipse';
}

export interface LinearElement extends BaseElement {
  type: 'line' | 'arrow';
  points: [number, number][]; // relative to (x, y), first point is [0, 0]
  startBinding: PointBinding | null;
  endBinding: PointBinding | null;
  startArrowhead: ArrowheadType;
  endArrowhead: ArrowheadType;
}

export interface FreedrawElement extends BaseElement {
  type: 'freedraw';
  points: [number, number][]; // relative to (x, y)
  pressures?: number[];
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: FontFamily;
  textAlign: TextAlign;
  containerId: string | null;
  lineHeight: number;
}

export interface ImageCrop {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  width: number; // 0..1 normalized
  height: number; // 0..1 normalized
}

export interface ImageElement extends BaseElement {
  type: 'image';
  fileId: string;
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  crop?: ImageCrop;
}

export type ExcaliElement =
  | GenericElement
  | LinearElement
  | FreedrawElement
  | TextElement
  | ImageElement;

export interface AppState {
  viewBackgroundColor: string;
  zoom: number; // e.g. 1 = 100%
  scrollX: number;
  scrollY: number;
  showGrid: boolean;
  gridSize: number;
  snapToObjects: boolean;
  theme: 'light' | 'dark';
  activeTool: ToolType;
  toolLocked: boolean;
  // Default style properties for newly created elements
  currentItemStrokeColor: string;
  currentItemBackgroundColor: string;
  currentItemFillStyle: FillStyle;
  currentItemStrokeWidth: number;
  currentItemStrokeStyle: StrokeStyle;
  currentItemRoughness: number;
  currentItemOpacity: number;
  currentItemRoundness: EdgeStyle;
  currentItemFontFamily: FontFamily;
  currentItemFontSize: number;
  currentItemTextAlign: TextAlign;
}

export interface LibraryItem {
  id: string;
  name: string;
  elements: ExcaliElement[];
  createdAt: number;
}

export interface Collaborator {
  socketId: string;
  userId?: string;
  name: string;
  color: string;
  pointer?: { x: number; y: number };
  button?: 'up' | 'down';
  selectedElementIds?: string[];
}

export interface ExcalidrawDocumentFile {
  type: 'excaliboard';
  version: number;
  source: string;
  title?: string;
  elements: ExcaliElement[];
  appState: Partial<AppState>;
}

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
  createdAt?: string;
}

export interface DrawingRecord {
  _id: string;
  title: string;
  ownerId: string;
  elements: ExcaliElement[];
  appState: Partial<AppState>;
  thumbnail?: string;
  collaborators?: string[];
  createdAt: string;
  updatedAt: string;
}
