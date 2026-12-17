import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Pencil,
  Users,
  Download,
  Layers,
  Sparkles,
  Zap,
  Moon,
  Sun,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/useAuthStore';
import { useDrawingStore } from '@/store/useDrawingStore';

const FEATURES = [
  {
    icon: Pencil,
    title: 'Authentic Hand-Drawn Style',
    desc: 'Powered by Rough.js and perfect-freehand for natural, sketchy strokes, hachure fills, and organic edges.',
  },
  {
    icon: Zap,
    title: 'Smart Shape Connectors',
    desc: 'Snap arrows directly to rectangles, diamonds, and ellipses. Move shapes freely while connectors stay attached.',
  },
  {
    icon: Users,
    title: 'Real-Time Collaboration',
    desc: 'Share a room link and sketch together with live collaborator cursors and conflict-free element syncing.',
  },
  {
    icon: Layers,
    title: 'Complete Diagramming Toolkit',
    desc: 'Grouping, rotation, alignment, layer ordering, inline text, image cropping, reusable libraries, and Mermaid.',
  },
  {
    icon: Download,
    title: 'Flexible Export & Persistence',
    desc: 'Export crisp PNGs, scalable SVGs, editable JSON files, or save drawings in your cloud dashboard.',
  },
  {
    icon: Sparkles,
    title: 'Infinite Smooth Canvas',
    desc: 'Pan, pinch, zoom to fit, or zoom to selection effortlessly across hundreds of elements at 60fps.',
  },
];

export const LandingPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const theme = useDrawingStore((s) => s.appState.theme);
  const setTheme = useDrawingStore((s) => s.setTheme);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-hand text-2xl font-bold shadow-sm">
              E
            </div>
            <span className="text-lg font-bold tracking-tight">ExcaliBoard</span>
          </Link>

          <div className="flex items-center gap-2">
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
            {user ? (
              <Button variant="outline" asChild>
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <Button variant="ghost" asChild>
                <Link to="/login">Sign In</Link>
              </Button>
            )}
            <Button asChild className="gap-1.5">
              <Link to="/app">
                Start Drawing <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border bg-accent/60 px-3 py-1 text-xs font-medium text-accent-foreground">
                <Sparkles className="h-3.5 w-3.5" />
                Hand-drawn virtual whiteboard for engineers & designers
              </div>
              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl leading-[1.1]">
                Sketch ideas that feel{' '}
                <span className="font-hand text-primary text-5xl sm:text-6xl lg:text-7xl">
                  effortlessly human
                </span>
              </h1>
              <p className="max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed">
                Create system architecture diagrams, flowcharts, wireframes, and UML sketches on an
                infinite hand-drawn canvas with real-time multiplayer collaboration.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button size="lg" asChild className="gap-2 h-12 px-6 text-base">
                  <Link to="/app">
                    Start Drawing Now <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild className="h-12 px-6 text-base">
                  <Link to={user ? '/dashboard' : '/register'}>
                    {user ? 'Open Dashboard' : 'Create Free Account'}
                  </Link>
                </Button>
              </div>
            </div>

            {/* Hand-drawn SVG Illustration Card */}
            <div className="relative rounded-2xl border bg-card p-6 shadow-xl">
              <div className="mb-3 flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  architecture-v2.excaliboard
                </span>
              </div>
              <svg viewBox="0 0 460 280" className="w-full h-auto">
                <rect
                  x="24"
                  y="32"
                  width="125"
                  height="64"
                  rx="8"
                  fill="#a5d8ff"
                  fillOpacity="0.65"
                  stroke="#1971c2"
                  strokeWidth="2.5"
                />
                <text
                  x="86"
                  y="69"
                  textAnchor="middle"
                  className="font-hand text-[22px] fill-current"
                >
                  Client App
                </text>

                <path
                  d="M 154 64 Q 188 60 218 64"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M 210 58 L 220 64 L 210 70"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />

                <polygon
                  points="290,22 364,64 290,106 216,64"
                  fill="#ffec99"
                  fillOpacity="0.7"
                  stroke="#f08c00"
                  strokeWidth="2.5"
                />
                <text
                  x="290"
                  y="70"
                  textAnchor="middle"
                  className="font-hand text-[20px] fill-current"
                >
                  Gateway
                </text>

                <path
                  d="M 290 110 Q 294 140 290 166"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M 284 158 L 290 168 L 296 158"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />

                <ellipse
                  cx="290"
                  cy="214"
                  rx="76"
                  ry="38"
                  fill="#b2f2bb"
                  fillOpacity="0.7"
                  stroke="#2f9e44"
                  strokeWidth="2.5"
                />
                <text
                  x="290"
                  y="220"
                  textAnchor="middle"
                  className="font-hand text-[22px] fill-current"
                >
                  MongoDB
                </text>

                <rect
                  x="32"
                  y="174"
                  width="136"
                  height="68"
                  rx="10"
                  fill="#d0bfff"
                  fillOpacity="0.7"
                  stroke="#6741d9"
                  strokeWidth="2.5"
                />
                <text
                  x="100"
                  y="214"
                  textAnchor="middle"
                  className="font-hand text-[22px] fill-current"
                >
                  Socket.IO
                </text>
                <path
                  d="M 172 208 L 210 212"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeDasharray="6 5"
                />
              </svg>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t bg-muted/30 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 text-center space-y-2">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Everything you need to think visually
              </h2>
              <p className="text-muted-foreground">
                Built for speed, clarity, and expressive technical diagramming.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="rounded-2xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mb-1.5 font-semibold">{f.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        ExcaliBoard — Production Excalidraw-Inspired Collaborative Whiteboard
      </footer>
    </div>
  );
};
