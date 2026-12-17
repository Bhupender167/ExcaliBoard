import React from 'react';
import {
  MousePointer2,
  Square,
  Diamond,
  Circle,
  ArrowRight,
  Minus,
  Pencil,
  Type,
  Image as ImageIcon,
  Eraser,
  Hand,
  Lock,
  Unlock,
} from 'lucide-react';
import { ToolType } from '@/types/drawing';
import { useDrawingStore } from '@/store/useDrawingStore';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface ToolDef {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOLS: ToolDef[] = [
  { id: 'selection', label: 'Selection', shortcut: 'V / 1', icon: MousePointer2 },
  { id: 'rectangle', label: 'Rectangle', shortcut: 'R / 2', icon: Square },
  { id: 'diamond', label: 'Diamond', shortcut: 'D / 3', icon: Diamond },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O / 4', icon: Circle },
  { id: 'arrow', label: 'Arrow', shortcut: 'A / 5', icon: ArrowRight },
  { id: 'line', label: 'Line', shortcut: 'L / 6', icon: Minus },
  { id: 'freedraw', label: 'Freehand', shortcut: 'P / 7', icon: Pencil },
  { id: 'text', label: 'Text', shortcut: 'T / 8', icon: Type },
  { id: 'image', label: 'Image', shortcut: 'I / 9', icon: ImageIcon },
  { id: 'eraser', label: 'Eraser', shortcut: 'E / 0', icon: Eraser },
  { id: 'hand', label: 'Hand (Pan)', shortcut: 'H / Space', icon: Hand },
];

const preventCanvasBlurOnlyWhenNotTyping = (e: React.MouseEvent) => {
  const active = document.activeElement;
  if (!(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) {
    e.preventDefault();
  }
};

interface LeftToolbarProps {
  onPickImage: () => void;
}

export const LeftToolbar: React.FC<LeftToolbarProps> = ({ onPickImage }) => {
  const activeTool = useDrawingStore((s) => s.appState.activeTool);
  const toolLocked = useDrawingStore((s) => s.appState.toolLocked);
  const setActiveTool = useDrawingStore((s) => s.setActiveTool);
  const toggleToolLocked = useDrawingStore((s) => s.toggleToolLocked);

  return (
    <aside
      aria-label="Drawing tools"
      className="fixed z-30 left-3 top-1/2 -translate-y-1/2 hidden sm:flex flex-col items-center gap-1 rounded-2xl border bg-card/95 p-1.5 shadow-md backdrop-blur-md"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onMouseDown={preventCanvasBlurOnlyWhenNotTyping}
            onClick={toggleToolLocked}
            aria-label="Keep selected tool active"
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-xl transition-colors',
              toolLocked
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            )}
          >
            {toolLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">
          {toolLocked ? 'Tool locked (stays active)' : 'Lock active tool'}
        </TooltipContent>
      </Tooltip>

      <div className="my-0.5 h-px w-6 bg-border" />

      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        return (
          <Tooltip key={tool.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid={`tool-${tool.id}`}
                aria-label={tool.label}
                aria-pressed={isActive}
                onMouseDown={preventCanvasBlurOnlyWhenNotTyping}
                onClick={() => {
                  if (tool.id === 'image') {
                    onPickImage();
                  } else {
                    setActiveTool(tool.id);
                  }
                }}
                className={cn(
                  'relative flex h-9 w-9 items-center justify-center rounded-xl transition-all',
                  isActive
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-foreground/80 hover:bg-accent hover:text-accent-foreground'
                )}
              >
                <Icon className="h-4 w-4" />
                <span
                  className={cn(
                    'absolute bottom-0.5 right-1 text-[9px] font-medium leading-none',
                    isActive ? 'text-primary-foreground/80' : 'text-muted-foreground'
                  )}
                >
                  {tool.shortcut.split(' / ')[1] ?? tool.shortcut[0]}
                </span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {tool.label} ({tool.shortcut})
            </TooltipContent>
          </Tooltip>
        );
      })}
    </aside>
  );
};

export const MobileBottomToolbar: React.FC<LeftToolbarProps> = ({ onPickImage }) => {
  const activeTool = useDrawingStore((s) => s.appState.activeTool);
  const setActiveTool = useDrawingStore((s) => s.setActiveTool);

  return (
    <nav
      aria-label="Mobile drawing tools"
      className="fixed bottom-3 left-1/2 z-30 flex sm:hidden -translate-x-1/2 max-w-[95vw] overflow-x-auto items-center gap-1 rounded-2xl border bg-card/95 p-1.5 shadow-lg backdrop-blur-md"
    >
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            aria-label={tool.label}
            onClick={() => (tool.id === 'image' ? onPickImage() : setActiveTool(tool.id))}
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
              isActive
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground/80 hover:bg-accent'
            )}
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}
    </nav>
  );
};
