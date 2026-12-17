import React from 'react';
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  ArrowUpToLine,
  ArrowDownToLine,
  ChevronUp,
  ChevronDown,
  Copy,
  Trash2,
  Lock,
  Unlock,
  Group,
  Ungroup,
  BookmarkPlus,
  Crop,
} from 'lucide-react';
import { useDrawingStore } from '@/store/useDrawingStore';
import {
  ArrowheadType,
  EdgeStyle,
  FillStyle,
  FontFamily,
  ImageElement,
  LinearElement,
  StrokeStyle,
  TextAlign,
  TextElement,
} from '@/types/drawing';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { BACKGROUND_PALETTE, cn, STROKE_PALETTE } from '@/lib/utils';

export const PropertiesPanel: React.FC = () => {
  const elements = useDrawingStore((s) => s.elements);
  const selectedIds = useDrawingStore((s) => s.selectedIds);
  const appState = useDrawingStore((s) => s.appState);
  const updateSelectedElements = useDrawingStore((s) => s.updateSelectedElements);
  const reorderSelected = useDrawingStore((s) => s.reorderSelected);
  const alignSelected = useDrawingStore((s) => s.alignSelected);
  const distributeSelected = useDrawingStore((s) => s.distributeSelected);
  const duplicateSelected = useDrawingStore((s) => s.duplicateSelected);
  const deleteSelected = useDrawingStore((s) => s.deleteSelected);
  const toggleLockSelected = useDrawingStore((s) => s.toggleLockSelected);
  const groupSelected = useDrawingStore((s) => s.groupSelected);
  const ungroupSelected = useDrawingStore((s) => s.ungroupSelected);
  const addLibraryItem = useDrawingStore((s) => s.addLibraryItem);

  const selected = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted);
  const primary = selected[0];

  const isDrawingTool =
    appState.activeTool !== 'selection' &&
    appState.activeTool !== 'hand' &&
    appState.activeTool !== 'eraser' &&
    appState.activeTool !== 'image';

  // Only show panel when something is selected or a drawing tool is active
  if (selected.length === 0 && !isDrawingTool) {
    return null;
  }

  const strokeColor = primary?.strokeColor ?? appState.currentItemStrokeColor;
  const backgroundColor = primary?.backgroundColor ?? appState.currentItemBackgroundColor;
  const strokeWidth = primary?.strokeWidth ?? appState.currentItemStrokeWidth;
  const strokeStyle = primary?.strokeStyle ?? appState.currentItemStrokeStyle;
  const fillStyle = primary?.fillStyle ?? appState.currentItemFillStyle;
  const roughness = primary?.roughness ?? appState.currentItemRoughness;
  const opacity = primary?.opacity ?? appState.currentItemOpacity;
  const roundness = primary?.roundness ?? appState.currentItemRoundness;

  const hasShapeWithFill =
    selected.some(
      (e) => e.type === 'rectangle' || e.type === 'diamond' || e.type === 'ellipse'
    ) ||
    appState.activeTool === 'rectangle' ||
    appState.activeTool === 'diamond' ||
    appState.activeTool === 'ellipse';

  const hasText =
    selected.some((e) => e.type === 'text') || appState.activeTool === 'text';
  const textEl = selected.find((e) => e.type === 'text') as TextElement | undefined;
  const fontFamily: FontFamily = textEl?.fontFamily ?? appState.currentItemFontFamily;
  const fontSize: number = textEl?.fontSize ?? appState.currentItemFontSize;
  const textAlign: TextAlign = textEl?.textAlign ?? appState.currentItemTextAlign;

  const linearEl = selected.find(
    (e) => e.type === 'arrow' || e.type === 'line'
  ) as LinearElement | undefined;

  const imageEl =
    selected.length === 1 && selected[0].type === 'image'
      ? (selected[0] as ImageElement)
      : undefined;

  const allLocked = selected.length > 0 && selected.every((e) => e.locked);
  const hasGroup = selected.some((e) => e.groupIds.length > 0);

  return (
    <aside
      aria-label="Element properties"
      onMouseDown={(e) => {
        const el = e.target as HTMLElement;
        if (el.tagName !== 'INPUT' && el.tagName !== 'SELECT') {
          e.preventDefault();
        }
      }}
      className="fixed right-3 top-16 z-30 max-h-[calc(100vh-5.5rem)] w-60 overflow-y-auto panel-scroll rounded-2xl border bg-card/95 p-3 shadow-md backdrop-blur-md space-y-3.5"
    >
      {/* Stroke Color */}
      <div>
        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Stroke
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {STROKE_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => updateSelectedElements({ strokeColor: c })}
              style={{ backgroundColor: c }}
              className={cn(
                'h-6 w-6 rounded-md border transition-transform hover:scale-110',
                strokeColor.toLowerCase() === c.toLowerCase() &&
                  'ring-2 ring-primary ring-offset-1'
              )}
              title={c}
            />
          ))}
          <label
            className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border bg-gradient-to-tr from-rose-400 via-amber-300 to-sky-500 text-[10px] font-bold"
            title="Custom stroke color"
          >
            <input
              type="color"
              value={strokeColor.startsWith('#') ? strokeColor : '#1e1e1e'}
              onChange={(e) => updateSelectedElements({ strokeColor: e.target.value })}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Background Color */}
      {hasShapeWithFill && (
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Background
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {BACKGROUND_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => updateSelectedElements({ backgroundColor: c })}
                style={{
                  backgroundColor: c === 'transparent' ? 'transparent' : c,
                  backgroundImage:
                    c === 'transparent'
                      ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                      : undefined,
                  backgroundSize: c === 'transparent' ? '8px 8px' : undefined,
                }}
                className={cn(
                  'h-6 w-6 rounded-md border transition-transform hover:scale-110',
                  backgroundColor.toLowerCase() === c.toLowerCase() &&
                    'ring-2 ring-primary ring-offset-1'
                )}
                title={c}
              />
            ))}
            <label
              className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border bg-gradient-to-tr from-indigo-400 via-emerald-300 to-amber-300"
              title="Custom fill color"
            >
              <input
                type="color"
                value={backgroundColor.startsWith('#') ? backgroundColor : '#a5d8ff'}
                onChange={(e) => updateSelectedElements({ backgroundColor: e.target.value })}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* Fill Style */}
      {hasShapeWithFill && backgroundColor !== 'transparent' && (
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Fill Style
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['hachure', 'cross-hatch', 'solid'] as FillStyle[]).map((fs) => (
              <button
                key={fs}
                type="button"
                onClick={() => updateSelectedElements({ fillStyle: fs })}
                className={cn(
                  'rounded-lg border px-1.5 py-1 text-[11px] font-medium capitalize transition-colors',
                  fillStyle === fs
                    ? 'border-primary bg-accent text-accent-foreground'
                    : 'hover:bg-muted'
                )}
              >
                {fs === 'cross-hatch' ? 'Cross' : fs}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stroke Width & Style */}
      {!hasText && !imageEl && (
        <>
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Stroke Width
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[1, 2, 4, 6].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => updateSelectedElements({ strokeWidth: w })}
                  className={cn(
                    'flex h-8 items-center justify-center rounded-lg border transition-colors',
                    strokeWidth === w
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                  title={`${w}px`}
                >
                  <span
                    className="w-4 rounded-full bg-current"
                    style={{ height: `${Math.min(6, w)}px` }}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Stroke Style
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => updateSelectedElements({ strokeStyle: st })}
                  className={cn(
                    'rounded-lg border px-2 py-1 text-[11px] font-medium capitalize transition-colors',
                    strokeStyle === st
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Roughness */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Sloppiness
            </div>
            <div className="grid grid-cols-3 gap-1">
              {[
                { label: 'Clean', val: 0 },
                { label: 'Artist', val: 1 },
                { label: 'Sketch', val: 2.2 },
              ].map((r) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => updateSelectedElements({ roughness: r.val })}
                  className={cn(
                    'rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors',
                    roughness === r.val
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Edge style */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Edges
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(['sharp', 'round'] as EdgeStyle[]).map((edge) => (
                <button
                  key={edge}
                  type="button"
                  onClick={() => updateSelectedElements({ roundness: edge })}
                  className={cn(
                    'rounded-lg border px-2 py-1 text-[11px] font-medium capitalize transition-colors',
                    roundness === edge
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  {edge}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Text Options */}
      {hasText && (
        <>
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Font Family
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'hand', label: 'Hand' },
                  { id: 'sans', label: 'Sans' },
                  { id: 'mono', label: 'Mono' },
                ] as { id: FontFamily; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => updateSelectedElements({ fontFamily: f.id } as Partial<TextElement>)}
                  className={cn(
                    'rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors',
                    fontFamily === f.id
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Font Size ({fontSize}px)
            </div>
            <div className="grid grid-cols-4 gap-1">
              {[
                { label: 'S', val: 16 },
                { label: 'M', val: 24 },
                { label: 'L', val: 34 },
                { label: 'XL', val: 46 },
              ].map((sz) => (
                <button
                  key={sz.label}
                  type="button"
                  onClick={() => updateSelectedElements({ fontSize: sz.val } as Partial<TextElement>)}
                  className={cn(
                    'rounded-lg border py-1 text-[11px] font-medium transition-colors',
                    fontSize === sz.val
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Text Align
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'left', icon: AlignLeft },
                  { id: 'center', icon: AlignCenter },
                  { id: 'right', icon: AlignRight },
                ] as { id: TextAlign; icon: React.ComponentType<{ className?: string }> }[]
              ).map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSelectedElements({ textAlign: id } as Partial<TextElement>)}
                  className={cn(
                    'flex h-8 items-center justify-center rounded-lg border transition-colors',
                    textAlign === id
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Arrowheads for linear elements */}
      {linearEl && (
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Arrowheads
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <label className="space-y-1">
              <span className="text-muted-foreground">Start</span>
              <select
                value={linearEl.startArrowhead}
                onChange={(e) =>
                  updateSelectedElements({
                    startArrowhead: e.target.value as ArrowheadType,
                  } as Partial<LinearElement>)
                }
                className="w-full rounded-md border bg-background px-1.5 py-1 text-xs"
              >
                <option value="none">None</option>
                <option value="arrow">Arrow</option>
                <option value="triangle">Triangle</option>
                <option value="dot">Dot</option>
                <option value="bar">Bar</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-muted-foreground">End</span>
              <select
                value={linearEl.endArrowhead}
                onChange={(e) =>
                  updateSelectedElements({
                    endArrowhead: e.target.value as ArrowheadType,
                  } as Partial<LinearElement>)
                }
                className="w-full rounded-md border bg-background px-1.5 py-1 text-xs"
              >
                <option value="none">None</option>
                <option value="arrow">Arrow</option>
                <option value="triangle">Triangle</option>
                <option value="dot">Dot</option>
                <option value="bar">Bar</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {/* Image Crop Presets */}
      {imageEl && (
        <div>
          <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Crop className="h-3 w-3" /> Image Crop
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() =>
                updateSelectedElements({
                  crop: { x: 0, y: 0, width: 1, height: 1 },
                  height: Math.round(imageEl.width * (imageEl.naturalHeight / imageEl.naturalWidth)),
                } as Partial<ImageElement>)
              }
              className="rounded-lg border px-1.5 py-1 text-[11px] hover:bg-muted"
            >
              Original
            </button>
            <button
              type="button"
              onClick={() => {
                const s = Math.min(1, imageEl.naturalWidth / imageEl.naturalHeight);
                const wNorm = s === 1 ? 1 : imageEl.naturalHeight / imageEl.naturalWidth;
                const hNorm = s === 1 ? imageEl.naturalWidth / imageEl.naturalHeight : 1;
                updateSelectedElements({
                  crop: { x: (1 - wNorm) / 2, y: (1 - hNorm) / 2, width: wNorm, height: hNorm },
                  height: imageEl.width,
                } as Partial<ImageElement>);
              }}
              className="rounded-lg border px-1.5 py-1 text-[11px] hover:bg-muted"
            >
              1:1 Square
            </button>
            <button
              type="button"
              onClick={() =>
                updateSelectedElements({
                  crop: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
                } as Partial<ImageElement>)
              }
              className="rounded-lg border px-1.5 py-1 text-[11px] hover:bg-muted"
            >
              Zoom 80%
            </button>
          </div>
        </div>
      )}

      {/* Opacity */}
      <div>
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Opacity</span>
          <span>{opacity}%</span>
        </div>
        <Slider
          value={[opacity]}
          min={10}
          max={100}
          step={5}
          onValueChange={([val]) => updateSelectedElements({ opacity: val })}
        />
      </div>

      {/* Layers & Actions when elements selected */}
      {selected.length > 0 && (
        <>
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Layers
            </div>
            <div className="grid grid-cols-4 gap-1">
              <Button variant="outline" size="icon" className="h-7 w-full" title="Send to back" onClick={() => reorderSelected('back')}>
                <ArrowDownToLine className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="icon" className="h-7 w-full" title="Send backward" onClick={() => reorderSelected('backward')}>
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="icon" className="h-7 w-full" title="Bring forward" onClick={() => reorderSelected('forward')}>
                <ChevronUp className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="icon" className="h-7 w-full" title="Bring to front" onClick={() => reorderSelected('front')}>
                <ArrowUpToLine className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {selected.length >= 2 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Align
              </div>
              <div className="grid grid-cols-6 gap-1">
                <Button variant="outline" size="icon" className="h-7 w-full" title="Align left" onClick={() => alignSelected('left')}>
                  <AlignHorizontalJustifyStart className="h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-full" title="Align center" onClick={() => alignSelected('center')}>
                  <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-full" title="Align right" onClick={() => alignSelected('right')}>
                  <AlignHorizontalJustifyEnd className="h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-full" title="Align top" onClick={() => alignSelected('top')}>
                  <AlignVerticalJustifyStart className="h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-full" title="Align middle" onClick={() => alignSelected('middle')}>
                  <AlignVerticalJustifyCenter className="h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-full" title="Align bottom" onClick={() => alignSelected('bottom')}>
                  <AlignVerticalJustifyEnd className="h-3.5 w-3.5" />
                </Button>
              </div>
              {selected.length >= 3 && (
                <div className="mt-1 grid grid-cols-2 gap-1">
                  <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => distributeSelected('horizontal')}>
                    Distribute H
                  </Button>
                  <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => distributeSelected('vertical')}>
                    Distribute V
                  </Button>
                </div>
              )}
            </div>
          )}

          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Actions
            </div>
            <div className="grid grid-cols-4 gap-1">
              <Button variant="outline" size="icon" className="h-8 w-full" title="Duplicate (Ctrl+D)" onClick={duplicateSelected}>
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-full"
                title={allLocked ? 'Unlock' : 'Lock'}
                onClick={toggleLockSelected}
              >
                {allLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              </Button>
              {selected.length >= 2 ? (
                <Button variant="outline" size="icon" className="h-8 w-full" title="Group (Ctrl+G)" onClick={groupSelected}>
                  <Group className="h-3.5 w-3.5" />
                </Button>
              ) : hasGroup ? (
                <Button variant="outline" size="icon" className="h-8 w-full" title="Ungroup (Ctrl+Shift+G)" onClick={ungroupSelected}>
                  <Ungroup className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-full"
                  title="Save to Library"
                  onClick={() => addLibraryItem(`Component (${selected.length})`, selected)}
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-full text-destructive hover:text-destructive"
                title="Delete (Del)"
                onClick={deleteSelected}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
            {(selected.length >= 2 || hasGroup) && (
              <Button
                variant="outline"
                size="sm"
                className="mt-1.5 h-7 w-full text-[11px] gap-1.5"
                onClick={() => addLibraryItem(`Group (${selected.length})`, selected)}
              >
                <BookmarkPlus className="h-3.5 w-3.5" /> Add to Library
              </Button>
            )}
          </div>
        </>
      )}
    </aside>
  );
};
