import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Undo2,
  Redo2,
  Download,
  Share2,
  BookOpen,
  Settings,
  HelpCircle,
  Check,
  Loader2,
  CloudOff,
  FileJson,
  FileImage,
  FileCode2,
  Copy,
  Upload,
  Plus,
  LayoutDashboard,
  Moon,
  Sun,
  Users,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useDrawingStore } from '@/store/useDrawingStore';
import { useAuthStore } from '@/store/useAuthStore';

interface TopToolbarProps {
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onCopyPng: () => void;
  onImportJson: () => void;
  onSaveCloud: () => void;
  onOpenShare: () => void;
  onOpenLibrary: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenMermaid: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  onExportPng,
  onExportSvg,
  onExportJson,
  onCopyPng,
  onImportJson,
  onSaveCloud,
  onOpenShare,
  onOpenLibrary,
  onOpenSettings,
  onOpenHelp,
  onOpenMermaid,
}) => {
  const drawingTitle = useDrawingStore((s) => s.drawingTitle);
  const drawingId = useDrawingStore((s) => s.drawingId);
  const setDrawingMeta = useDrawingStore((s) => s.setDrawingMeta);
  const autosaveStatus = useDrawingStore((s) => s.autosaveStatus);
  const canUndo = useDrawingStore((s) => s.canUndo);
  const canRedo = useDrawingStore((s) => s.canRedo);
  const undo = useDrawingStore((s) => s.undo);
  const redo = useDrawingStore((s) => s.redo);
  const newDocument = useDrawingStore((s) => s.newDocument);
  const theme = useDrawingStore((s) => s.appState.theme);
  const setTheme = useDrawingStore((s) => s.setTheme);
  const roomId = useDrawingStore((s) => s.roomId);
  const collaborators = useDrawingStore((s) => s.collaborators);
  const user = useAuthStore((s) => s.user);

  const [editingTitle, setEditingTitle] = useState(false);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
      {/* Left: Brand + File Menu + Title + Undo/Redo */}
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border bg-card/95 px-2.5 py-1.5 shadow-sm backdrop-blur-md">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-accent transition-colors"
          title="ExcaliBoard Home"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground font-hand text-lg font-bold shadow-sm">
            E
          </div>
          <span className="hidden font-semibold tracking-tight text-sm md:inline">
            ExcaliBoard
          </span>
        </Link>

        <div className="h-5 w-px bg-border mx-0.5" />

        {editingTitle ? (
          <input
            autoFocus
            value={drawingTitle}
            onChange={(e) => setDrawingMeta(drawingId, e.target.value)}
            onBlur={() => setEditingTitle(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false);
            }}
            className="h-7 w-36 sm:w-44 rounded-md border bg-background px-2 text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
          />
        ) : (
          <button
            onClick={() => setEditingTitle(true)}
            className="max-w-[140px] sm:max-w-[180px] truncate rounded-md px-2 py-1 text-xs font-medium hover:bg-accent text-left"
            title="Click to rename drawing"
          >
            {drawingTitle}
          </button>
        )}

        {/* Autosave status */}
        <div
          className="hidden sm:flex items-center gap-1 px-1.5 text-[11px] text-muted-foreground"
          title="Autosave status"
        >
          {autosaveStatus === 'saving' && (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Saving</span>
            </>
          )}
          {autosaveStatus === 'saved' && (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span>Saved</span>
            </>
          )}
          {autosaveStatus === 'unsaved' && <span>Edited</span>}
          {autosaveStatus === 'error' && (
            <>
              <CloudOff className="h-3 w-3 text-destructive" />
              <span>Offline</span>
            </>
          )}
        </div>

        <div className="h-5 w-px bg-border mx-0.5" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={!canUndo}
              onClick={undo}
              aria-label="Undo"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>Undo (Ctrl+Z)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={!canRedo}
              onClick={redo}
              aria-label="Redo"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>Redo (Ctrl+Shift+Z)</TooltipContent>
        </Tooltip>
      </div>

      {/* Right: Export, Library, Mermaid, Share, Theme, Help/Settings, Dashboard */}
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border bg-card/95 px-2 py-1.5 shadow-sm backdrop-blur-md">
        {/* File & Export Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs gap-1.5">
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={newDocument}>
              <Plus className="h-4 w-4" /> New Drawing
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onImportJson}>
              <Upload className="h-4 w-4" /> Open / Import JSON
            </DropdownMenuItem>
            {user && (
              <DropdownMenuItem onClick={onSaveCloud}>
                <Check className="h-4 w-4" /> Save to Cloud
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onExportPng}>
              <FileImage className="h-4 w-4" /> Export as PNG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportSvg}>
              <FileCode2 className="h-4 w-4" /> Export as SVG
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportJson}>
              <FileJson className="h-4 w-4" /> Save as JSON
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onCopyPng}>
              <Copy className="h-4 w-4" /> Copy Image to Clipboard
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Mermaid Diagram */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs gap-1 hidden md:inline-flex"
              onClick={onOpenMermaid}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Mermaid</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>Insert Mermaid Diagram</TooltipContent>
        </Tooltip>

        {/* Library */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-xs gap-1.5"
              onClick={onOpenLibrary}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Library</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>Shape & Component Library</TooltipContent>
        </Tooltip>

        {/* Share / Collaboration */}
        <Button
          variant={roomId ? 'default' : 'secondary'}
          size="sm"
          className="h-8 px-2.5 text-xs gap-1.5"
          onClick={onOpenShare}
        >
          {roomId ? <Users className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{roomId ? `Live (${collaborators.length + 1})` : 'Share'}</span>
        </Button>

        <div className="h-5 w-px bg-border mx-0.5 hidden sm:block" />

        {/* Theme toggle */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 transition-none"
              onMouseDown={(e) => {
                const active = document.activeElement;
                if (!(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) {
                  e.preventDefault();
                }
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                setTheme(theme === 'dark' ? 'light' : 'dark');
              }}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>
            Toggle Light / Dark Mode
          </TooltipContent>
        </Tooltip>

        {/* Settings */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onOpenSettings}
              aria-label="Canvas settings"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>
            Canvas Settings
          </TooltipContent>
        </Tooltip>

        {/* Help */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onOpenHelp}
              aria-label="Keyboard shortcuts and help"
            >
              <HelpCircle className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>
            Shortcuts & Help
          </TooltipContent>
        </Tooltip>

        {/* Dashboard / Sign in */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 px-2.5 text-xs gap-1.5" asChild>
              <Link to={user ? '/dashboard' : '/login'}>
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{user ? 'Dashboard' : 'Sign In'}</span>
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" collisionPadding={8}>
            {user ? `Signed in as ${user.name}` : 'Sign in for cloud drawings'}
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
};
