import React, { useState } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDrawingStore } from '@/store/useDrawingStore';
import { ExcaliElement, LibraryItem } from '@/types/drawing';
import { createLinearElement, createShapeElement, createTextElement } from '@/engine/elements/factory';

interface LibraryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  getCenterWorld: () => { x: number; y: number };
}

function buildBuiltinLibrary(appState: ReturnType<typeof useDrawingStore.getState>['appState']): LibraryItem[] {
  const serviceBox = createShapeElement('rectangle', 0, 0, 160, 72, {
    ...appState,
    currentItemBackgroundColor: '#a5d8ff',
    currentItemFillStyle: 'hachure',
  });
  const serviceLabel = createTextElement(42, 24, 'Service', appState);

  const decisionNode = createShapeElement('diamond', 0, 0, 140, 110, {
    ...appState,
    currentItemBackgroundColor: '#ffec99',
    currentItemFillStyle: 'hachure',
  });
  const decisionLabel = createTextElement(34, 42, 'Check?', appState);

  const dbEllipse = createShapeElement('ellipse', 0, 0, 120, 70, {
    ...appState,
    currentItemBackgroundColor: '#b2f2bb',
    currentItemFillStyle: 'cross-hatch',
  });
  const dbLabel = createTextElement(34, 22, 'DB', appState);

  const flowA = createShapeElement('rectangle', 0, 0, 120, 60, {
    ...appState,
    currentItemBackgroundColor: '#d0bfff',
  });
  const flowArrow = createLinearElement('arrow', 124, 30, [[0, 0], [66, 0]], appState);
  const flowB = createShapeElement('rectangle', 194, 0, 120, 60, {
    ...appState,
    currentItemBackgroundColor: '#99e9f2',
  });

  const actorHead = createShapeElement('ellipse', 18, 0, 34, 34, appState);
  const actorBody = createLinearElement('line', 35, 34, [[0, 0], [0, 44]], appState);
  const actorArms = createLinearElement('line', 10, 50, [[0, 0], [50, 0]], appState);
  const actorLegL = createLinearElement('line', 35, 78, [[0, 0], [-20, 30]], appState);
  const actorLegR = createLinearElement('line', 35, 78, [[0, 0], [20, 30]], appState);

  return [
    { id: 'builtin-service', name: 'Service Node', elements: [serviceBox, serviceLabel], createdAt: 0 },
    { id: 'builtin-decision', name: 'Decision Node', elements: [decisionNode, decisionLabel], createdAt: 0 },
    { id: 'builtin-db', name: 'Data Store', elements: [dbEllipse, dbLabel], createdAt: 0 },
    { id: 'builtin-flow', name: '2-Step Flow', elements: [flowA, flowArrow, flowB], createdAt: 0 },
    {
      id: 'builtin-actor',
      name: 'UML Actor',
      elements: [actorHead, actorBody, actorArms, actorLegL, actorLegR] as ExcaliElement[],
      createdAt: 0,
    },
  ];
}

export const LibraryDialog: React.FC<LibraryDialogProps> = ({
  open,
  onOpenChange,
  getCenterWorld,
}) => {
  const libraryItems = useDrawingStore((s) => s.libraryItems);
  const elements = useDrawingStore((s) => s.elements);
  const selectedIds = useDrawingStore((s) => s.selectedIds);
  const appState = useDrawingStore((s) => s.appState);
  const addLibraryItem = useDrawingStore((s) => s.addLibraryItem);
  const removeLibraryItem = useDrawingStore((s) => s.removeLibraryItem);
  const insertLibraryItem = useDrawingStore((s) => s.insertLibraryItem);

  const [itemName, setItemName] = useState('');
  const selectedElements = elements.filter((e) => selectedIds.has(e.id) && !e.isDeleted);
  const builtins = buildBuiltinLibrary(appState);

  const handleSaveSelection = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedElements.length === 0) return;
    addLibraryItem(itemName || `Component (${selectedElements.length})`, selectedElements);
    setItemName('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Element Library
          </DialogTitle>
          <DialogDescription>
            Insert reusable diagram shapes or save your selected elements for quick reuse.
          </DialogDescription>
        </DialogHeader>

        {selectedElements.length > 0 && (
          <form onSubmit={handleSaveSelection} className="flex gap-2 rounded-lg border bg-muted/40 p-2.5">
            <Input
              placeholder="Name for selected elements..."
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
            />
            <Button type="submit" size="sm" className="shrink-0 gap-1">
              <Plus className="h-4 w-4" /> Save
            </Button>
          </form>
        )}

        <div className="space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Starter Components
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {builtins.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  insertLibraryItem(item, getCenterWorld());
                  onOpenChange(false);
                }}
                className="flex flex-col items-start justify-between rounded-xl border p-3 text-left transition-colors hover:border-primary hover:bg-accent/50"
              >
                <span className="text-sm font-medium">{item.name}</span>
                <span className="text-[11px] text-muted-foreground">
                  {item.elements.length} elements
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Saved Library ({libraryItems.length})
          </h4>
          {libraryItems.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Select elements on the canvas and click "Add to Library" to save them here.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {libraryItems.map((item) => (
                <div
                  key={item.id}
                  className="group relative flex flex-col justify-between rounded-xl border p-3 hover:border-primary hover:bg-accent/40"
                >
                  <button
                    type="button"
                    onClick={() => {
                      insertLibraryItem(item, getCenterWorld());
                      onOpenChange(false);
                    }}
                    className="text-left"
                  >
                    <div className="text-sm font-medium truncate pr-5">{item.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {item.elements.length} elements
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLibraryItem(item.id)}
                    aria-label="Remove library item"
                    className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
