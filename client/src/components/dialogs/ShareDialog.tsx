import React, { useState } from 'react';
import { Copy, Check, Users, Link2, LogOut } from 'lucide-react';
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
import { api } from '@/services/api';

interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStartRoom: (roomId: string) => void;
  onStopRoom: () => void;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({
  open,
  onOpenChange,
  onStartRoom,
  onStopRoom,
}) => {
  const roomId = useDrawingStore((s) => s.roomId);
  const drawingId = useDrawingStore((s) => s.drawingId);
  const collaborators = useDrawingStore((s) => s.collaborators);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [error, setError] = useState('');

  const shareUrl = roomId
    ? `${window.location.origin}/app?room=${encodeURIComponent(roomId)}`
    : '';

  const handleCreateSession = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.createRoom(drawingId);
      onStartRoom(res.roomId);
    } catch {
      // Fallback local room id if backend is unreachable
      const fallbackId = Math.random().toString(36).slice(2, 10);
      onStartRoom(fallbackId);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinInput.trim();
    if (!raw) return;
    try {
      const url = new URL(raw);
      const param = url.searchParams.get('room');
      onStartRoom(param || raw);
    } catch {
      onStartRoom(raw);
    }
    setJoinInput('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Live Collaboration
          </DialogTitle>
          <DialogDescription>
            Share a real-time room link so teammates can draw and see cursors simultaneously.
          </DialogDescription>
        </DialogHeader>

        {roomId ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Shareable Room Link
              </label>
              <div className="flex gap-2">
                <Input readOnly value={shareUrl} className="font-mono text-xs" />
                <Button onClick={handleCopy} variant="secondary" className="shrink-0 gap-1.5">
                  {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>

            <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
              <div className="text-xs font-semibold flex items-center justify-between">
                <span>Active Participants</span>
                <span className="text-muted-foreground">{collaborators.length + 1} online</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs font-medium">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  You
                </span>
                {collaborators.map((c) => (
                  <span
                    key={c.socketId}
                    className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-0.5 text-xs font-medium"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                    {c.name}
                  </span>
                ))}
              </div>
            </div>

            <Button
              variant="destructive"
              className="w-full gap-2"
              onClick={() => {
                onStopRoom();
                onOpenChange(false);
              }}
            >
              <LogOut className="h-4 w-4" /> Stop Collaboration Session
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button onClick={handleCreateSession} disabled={loading} className="w-full gap-2">
              <Link2 className="h-4 w-4" />
              {loading ? 'Starting Session...' : 'Start Live Session'}
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or join existing room</span>
              </div>
            </div>

            <form onSubmit={handleJoin} className="flex gap-2">
              <Input
                placeholder="Paste room ID or share link..."
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
              />
              <Button type="submit" variant="outline">
                Join
              </Button>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
