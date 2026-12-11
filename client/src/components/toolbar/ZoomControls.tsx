import React from 'react';
import { Minus, Plus, Maximize2, Focus } from 'lucide-react';
import { useDrawingStore } from '@/store/useDrawingStore';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface ZoomControlsProps {
  getViewportSize: () => { width: number; height: number };
}

export const ZoomControls: React.FC<ZoomControlsProps> = ({ getViewportSize }) => {
  const zoom = useDrawingStore((s) => s.appState.zoom);
  const selectedCount = useDrawingStore((s) => s.selectedIds.size);
  const zoomIn = useDrawingStore((s) => s.zoomIn);
  const zoomOut = useDrawingStore((s) => s.zoomOut);
  const resetZoom = useDrawingStore((s) => s.resetZoom);
  const zoomToFit = useDrawingStore((s) => s.zoomToFit);
  const zoomToSelection = useDrawingStore((s) => s.zoomToSelection);

  const pct = Math.round(zoom * 100);

  return (
    <div className="fixed bottom-16 sm:bottom-3 left-3 z-30 flex items-center gap-1 rounded-xl border bg-card/95 p-1 shadow-sm backdrop-blur-md">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              const { width, height } = getViewportSize();
              zoomOut(width, height);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-accent"
            aria-label="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>Zoom Out (Ctrl+-)</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              const { width, height } = getViewportSize();
              resetZoom(width, height);
            }}
            className="min-w-[3.25rem] rounded-lg px-2 py-1 text-xs font-medium tabular-nums hover:bg-accent"
            aria-label="Reset zoom"
          >
            {pct}%
          </button>
        </TooltipTrigger>
        <TooltipContent>Reset Zoom to 100% (Ctrl+0)</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              const { width, height } = getViewportSize();
              zoomIn(width, height);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-accent"
            aria-label="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>Zoom In (Ctrl++)</TooltipContent>
      </Tooltip>

      <div className="h-4 w-px bg-border mx-0.5" />

      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              const { width, height } = getViewportSize();
              zoomToFit(width, height);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-accent"
            aria-label="Zoom to fit"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>Zoom to Fit Content</TooltipContent>
      </Tooltip>

      {selectedCount > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => {
                const { width, height } = getViewportSize();
                zoomToSelection(width, height);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-accent"
              aria-label="Zoom to selection"
            >
              <Focus className="h-3.5 w-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent>Zoom to Selection</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
};
