import React from 'react';
import { Settings, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { useDrawingStore } from '@/store/useDrawingStore';
import { CANVAS_BACKGROUNDS, cn } from '@/lib/utils';

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SettingsDialog: React.FC<SettingsDialogProps> = ({ open, onOpenChange }) => {
  const appState = useDrawingStore((s) => s.appState);
  const elements = useDrawingStore((s) => s.elements);
  const setAppState = useDrawingStore((s) => s.setAppState);
  const setTheme = useDrawingStore((s) => s.setTheme);
  const setElements = useDrawingStore((s) => s.setElements);
  const clearSelection = useDrawingStore((s) => s.clearSelection);

  const handleClearCanvas = () => {
    if (elements.length === 0) return;
    setElements([], { recordHistory: true });
    clearSelection();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-primary" />
            Canvas & Preferences
          </DialogTitle>
          <DialogDescription>
            Customize appearance, canvas background, grid visibility, and connector snapping.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Dark Mode</div>
              <div className="text-xs text-muted-foreground">Switch UI and canvas palette</div>
            </div>
            <Switch
              checked={appState.theme === 'dark'}
              onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Show Background Grid</div>
              <div className="text-xs text-muted-foreground">Toggle subtle alignment grid</div>
            </div>
            <Switch
              checked={appState.showGrid}
              onCheckedChange={(checked) => setAppState({ showGrid: checked })}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Snap Connectors to Shapes</div>
              <div className="text-xs text-muted-foreground">
                Automatically bind arrows to shape boundaries
              </div>
            </div>
            <Switch
              checked={appState.snapToObjects}
              onCheckedChange={(checked) => setAppState({ snapToObjects: checked })}
            />
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium">Canvas Background</div>
            <div className="flex items-center gap-2">
              {CANVAS_BACKGROUNDS.map((bg) => {
                const color = appState.theme === 'dark' ? bg.dark : bg.light;
                return (
                  <button
                    key={bg.label}
                    type="button"
                    onClick={() => setAppState({ viewBackgroundColor: color })}
                    style={{ backgroundColor: color }}
                    className={cn(
                      'h-8 w-8 rounded-lg border transition-transform hover:scale-105',
                      appState.viewBackgroundColor.toLowerCase() === color.toLowerCase() &&
                        'ring-2 ring-primary ring-offset-1'
                    )}
                    title={bg.label}
                  />
                );
              })}
              <label className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border bg-gradient-to-tr from-rose-300 via-amber-200 to-sky-300 text-xs font-bold">
                <input
                  type="color"
                  value={appState.viewBackgroundColor}
                  onChange={(e) => setAppState({ viewBackgroundColor: e.target.value })}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="pt-2 border-t">
            <Button
              variant="destructive"
              className="w-full gap-2"
              onClick={handleClearCanvas}
              disabled={elements.filter((e) => !e.isDeleted).length === 0}
            >
              <Trash2 className="h-4 w-4" /> Clear Canvas
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
