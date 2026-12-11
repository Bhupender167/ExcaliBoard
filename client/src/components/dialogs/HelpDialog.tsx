import React from 'react';
import { HelpCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface HelpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Drawing Tools',
    items: [
      ['V / 1', 'Selection tool'],
      ['R / 2', 'Rectangle'],
      ['D / 3', 'Diamond'],
      ['O / 4', 'Ellipse'],
      ['A / 5', 'Arrow (snaps to shapes)'],
      ['L / 6', 'Line'],
      ['P / 7', 'Freehand draw'],
      ['T / 8', 'Text (double-click any shape to label)'],
      ['I / 9', 'Insert image'],
      ['E / 0', 'Eraser'],
      ['H', 'Hand / Pan tool'],
    ],
  },
  {
    title: 'Editing & Navigation',
    items: [
      ['Ctrl + Z', 'Undo'],
      ['Ctrl + Shift + Z', 'Redo'],
      ['Ctrl + C / V', 'Copy / Paste elements or images'],
      ['Ctrl + D', 'Duplicate selected'],
      ['Ctrl + A', 'Select all'],
      ['Ctrl + G / Shift+G', 'Group / Ungroup'],
      ['Delete / Backspace', 'Delete selected'],
      ['[ / ]', 'Send backward / Bring forward'],
      ['Space + Drag', 'Pan canvas'],
      ['Mouse Wheel', 'Zoom toward cursor'],
      ['Shift + Drag', 'Constrain proportions / angles'],
    ],
  },
];

export const HelpDialog: React.FC<HelpDialogProps> = ({ open, onOpenChange }) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-primary" />
            Keyboard Shortcuts & Tips
          </DialogTitle>
          <DialogDescription>
            Master the infinite canvas with keyboard shortcuts and gesture tips.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {group.title}
              </h4>
              <div className="space-y-1.5">
                {group.items.map(([key, desc]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-2.5 py-1.5 text-xs"
                  >
                    <span className="text-muted-foreground">{desc}</span>
                    <kbd className="shrink-0 rounded border bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                      {key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};
