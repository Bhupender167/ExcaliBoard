import React, { useEffect, useState } from 'react';
import mermaid from 'mermaid';
import { Sparkles } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useDrawingStore } from '@/store/useDrawingStore';
import { createImageElement } from '@/engine/elements/factory';

interface MermaidDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  getCenterWorld: () => { x: number; y: number };
}

const DEFAULT_MERMAID = `flowchart TD
  Client[Browser Client] --> API[API Gateway]
  API --> Auth[JWT Auth]
  API --> Socket[Socket.IO Hub]
  API --> DB[(MongoDB)]`;

export const MermaidDialog: React.FC<MermaidDialogProps> = ({
  open,
  onOpenChange,
  getCenterWorld,
}) => {
  const [code, setCode] = useState(DEFAULT_MERMAID);
  const [svgPreview, setSvgPreview] = useState('');
  const [error, setError] = useState('');
  const theme = useDrawingStore((s) => s.appState.theme);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const renderPreview = async () => {
      try {
        mermaid.initialize({
          startOnLoad: false,
          theme: theme === 'dark' ? 'dark' : 'default',
        });
        const id = `mmd_${Date.now()}`;
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) {
          setSvgPreview(svg);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Invalid Mermaid syntax');
        }
      }
    };
    const timer = setTimeout(renderPreview, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, open, theme]);

  const handleInsert = () => {
    if (!svgPreview) return;
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgPreview, 'image/svg+xml');
    const svgEl = doc.querySelector('svg');
    let w = 480;
    let h = 320;
    if (svgEl) {
      const vb = svgEl.getAttribute('viewBox')?.split(/\s+/).map(Number);
      if (vb && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
        w = Math.round(vb[2]);
        h = Math.round(vb[3]);
      }
      svgEl.setAttribute('width', String(w));
      svgEl.setAttribute('height', String(h));
    }
    const serialized = new XMLSerializer().serializeToString(svgEl ?? doc.documentElement);
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;

    const store = useDrawingStore.getState();
    const center = getCenterWorld();
    const scale = w > 520 ? 520 / w : 1;
    const el = createImageElement(
      center.x - (w * scale) / 2,
      center.y - (h * scale) / 2,
      Math.round(w * scale),
      Math.round(h * scale),
      dataUrl,
      w,
      h,
      store.appState
    );
    store.setElements([...store.elements, el], { recordHistory: true });
    store.selectElements([el.id]);
    store.setActiveTool('selection');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Mermaid Diagram to Canvas
          </DialogTitle>
          <DialogDescription>
            Write Mermaid syntax (flowcharts, sequence diagrams, ERDs) and insert it onto the board.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Mermaid Syntax</label>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={12}
              className="w-full rounded-xl border bg-background p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Preview</label>
            <div className="flex min-h-[250px] items-center justify-center overflow-auto rounded-xl border bg-muted/20 p-3">
              {error ? (
                <p className="text-xs text-destructive">{error}</p>
              ) : (
                <div
                  className="max-w-full"
                  dangerouslySetInnerHTML={{ __html: svgPreview }}
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleInsert} disabled={!svgPreview || !!error}>
            Insert onto Canvas
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
