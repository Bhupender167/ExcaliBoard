# ExcaliBoard — Collaborative Hand-Drawn Whiteboard

A full-stack, production-quality Excalidraw-inspired diagramming and whiteboarding application built with **React, TypeScript, Vite, Tailwind CSS, Rough.js, Zustand, Node.js, Express, MongoDB/Mongoose, JWT, and Socket.IO**.

## Features

- **Hand-Drawn Drawing Engine**: Powered by Rough.js & `perfect-freehand` with deterministic seeds, hachure/cross-hatch/solid fills, roughness presets, solid/dashed/dotted strokes, and rounded/sharp edges.
- **Complete Toolset**: Selection (`V`/`1`), Rectangle (`R`/`2`), Diamond (`D`/`3`), Ellipse (`O`/`4`), Arrow (`A`/`5`), Line (`L`/`6`), Freehand (`P`/`7`), Text (`T`/`8`), Image (`I`/`9`), Eraser (`E`/`0`), and Hand/Pan (`H` / `Space + Drag`).
- **Editing & Connectors**: Multi-select marquee, 8-handle resize, rotation with 15° Shift-snap, smart boundary connector snapping that follows moved/resized/rotated shapes, grouping, locking, layer z-ordering, alignment & distribution, and inline multiline text editing.
- **Import / Export & Library**: Native JSON export/import, PNG & vector SVG export, Clipboard PNG copy, image upload/drop/paste with crop presets, reusable component library, and Mermaid diagram insertion.
- **Dashboard & Real-Time Collaboration**: JWT authentication, MongoDB drawing persistence with thumbnails, search, grid/list views, and live Socket.IO rooms with conflict-free versioned element merging and live collaborator cursors.

## Local Development

```bash
# Install dependencies
npm --prefix client install
npm --prefix server install

# Run backend (port 4000) and frontend (port 5173)
npm run dev:server
npm run dev:client
```

## Build & Test

```bash
npm run test:client
npm run build
```

## Deployment (No Docker Required)

### Backend on Render (Free Tier Node.js)
- Uses native Node.js via `render.yaml` (`runtime: node`, `rootDir: server`, `plan: free`)
- **Build Command**: `npm install --include=dev && npm run build`
- **Start Command**: `NODE_ENV=production npm start`
- **Environment Variables**: `MONGODB_URI` (MongoDB Atlas), `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), `USE_IN_MEMORY_DB=false`

### Frontend on Vercel
- Set **Root Directory** to `client` (configured via `client/vercel.json`)
- Set **Environment Variable** `VITE_API_URL` to your Render backend URL (e.g. `https://excaliboard-api.onrender.com`)
