import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Trash2,
  Copy,
  Pencil,
  LogOut,
  FileCode2,
  Clock,
  Moon,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/store/useAuthStore';
import { useDrawingStore } from '@/store/useDrawingStore';
import { api } from '@/services/api';
import { DrawingRecord } from '@/types/drawing';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const logout = useAuthStore((s) => s.logout);
  const theme = useDrawingStore((s) => s.appState.theme);
  const setTheme = useDrawingStore((s) => s.setTheme);

  const [drawings, setDrawings] = useState<DrawingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  useEffect(() => {
    if (initialized && !user) {
      navigate('/login');
    }
  }, [initialized, user, navigate]);

  const fetchDrawings = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await api.listDrawings(q);
      setDrawings(res.drawings);
    } catch {
      setDrawings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => fetchDrawings(search), 200);
    return () => clearTimeout(t);
  }, [user, search, fetchDrawings]);

  const handleCreateDrawing = async () => {
    try {
      const { drawing } = await api.createDrawing({
        title: 'Untitled Drawing',
        elements: [],
        appState: { viewBackgroundColor: theme === 'dark' ? '#121216' : '#ffffff', theme },
      });
      navigate(`/board/${drawing._id}`);
    } catch {
      useDrawingStore.getState().newDocument();
      navigate('/app');
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      const { drawing } = await api.duplicateDrawing(id);
      setDrawings((prev) => [drawing, ...prev]);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteDrawing(id);
      setDrawings((prev) => prev.filter((d) => d._id !== id));
    } catch {
      // ignore
    }
  };

  const handleRenameSubmit = async (id: string) => {
    const trimmed = renameText.trim();
    setRenamingId(null);
    if (!trimmed) return;
    try {
      const { drawing } = await api.updateDrawing(id, { title: trimmed });
      setDrawings((prev) => prev.map((d) => (d._id === id ? drawing : d)));
    } catch {
      // ignore
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-hand text-xl font-bold">
              E
            </div>
            <span className="font-bold tracking-tight">ExcaliBoard</span>
          </Link>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="transition-none"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.currentTarget.blur();
                setTheme(theme === 'dark' ? 'light' : 'dark');
              }}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <div className="hidden sm:flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                {user.name[0]?.toUpperCase()}
              </div>
              <span className="text-xs font-medium">{user.name}</span>
            </div>

            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                logout();
                navigate('/');
              }}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        {/* Top bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Your Drawings</h1>
            <p className="text-sm text-muted-foreground">
              Manage, search, and collaborate on your saved whiteboards.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild>
              <Link to="/app">Quick Local Canvas</Link>
            </Button>
            <Button onClick={handleCreateDrawing} className="gap-2">
              <Plus className="h-4 w-4" /> New Drawing
            </Button>
          </div>
        </div>

        {/* Search + View Toggle */}
        <div className="flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search drawings..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center rounded-lg border bg-card p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`rounded-md p-1.5 ${
                viewMode === 'grid' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`rounded-md p-1.5 ${
                viewMode === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawings Grid / List */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl border bg-muted/40" />
            ))}
          </div>
        ) : drawings.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-16 text-center space-y-3">
            <FileCode2 className="h-10 w-10 text-muted-foreground/60" />
            <div className="space-y-1">
              <h3 className="font-semibold">No drawings yet</h3>
              <p className="text-sm text-muted-foreground">
                Create your first cloud whiteboard to access it from anywhere.
              </p>
            </div>
            <Button onClick={handleCreateDrawing} className="gap-2">
              <Plus className="h-4 w-4" /> Create Drawing
            </Button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {drawings.map((d) => (
              <div
                key={d._id}
                className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all hover:border-primary/50 hover:shadow-md"
              >
                <Link
                  to={`/board/${d._id}`}
                  className="flex h-40 items-center justify-center overflow-hidden border-b bg-muted/20 p-3"
                >
                  {d.thumbnail ? (
                    <img
                      src={d.thumbnail}
                      alt={d.title}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="font-hand text-xl text-muted-foreground/60">
                      Empty Canvas
                    </span>
                  )}
                </Link>
                <div className="flex items-center justify-between gap-2 p-3.5">
                  <div className="min-w-0 flex-1">
                    {renamingId === d._id ? (
                      <Input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={() => handleRenameSubmit(d._id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameSubmit(d._id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="h-7 text-sm"
                      />
                    ) : (
                      <Link
                        to={`/board/${d._id}`}
                        className="block truncate font-semibold text-sm hover:text-primary"
                      >
                        {d.title}
                      </Link>
                    )}
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(d.updatedAt).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Rename"
                      onClick={() => {
                        setRenamingId(d._id);
                        setRenameText(d.title);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Duplicate"
                      onClick={() => handleDuplicate(d._id)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      title="Delete"
                      onClick={() => handleDelete(d._id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y rounded-2xl border bg-card">
            {drawings.map((d) => (
              <div
                key={d._id}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-muted/30"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/20">
                    {d.thumbnail ? (
                      <img src={d.thumbnail} alt="" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <FileCode2 className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    {renamingId === d._id ? (
                      <Input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={() => handleRenameSubmit(d._id)}
                        onKeyDown={(e) => e.key === 'Enter' && handleRenameSubmit(d._id)}
                        className="h-7 text-sm"
                      />
                    ) : (
                      <Link
                        to={`/board/${d._id}`}
                        className="block truncate font-medium text-sm hover:text-primary"
                      >
                        {d.title}
                      </Link>
                    )}
                    <div className="text-xs text-muted-foreground">
                      Updated {new Date(d.updatedAt).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      setRenamingId(d._id);
                      setRenameText(d.title);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handleDuplicate(d._id)}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={() => handleDelete(d._id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
