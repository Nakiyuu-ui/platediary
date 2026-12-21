# PlateDiary.

**Everything worth a bite.**

A mobile-first, local-first food memory diary PWA inspired by sticker scrapbooks. Turn every food photo into a die-cut sticker organized by moments, places, and the people you ate with.

## Features

- **Table (`/`)** — Five views synced to URL tabs:
  - **Moment Timeline**: `LATEST MOMENT` hero card with handwritten dish labels (`Caveat`), monthly grouped vertical timeline rail, cozy/compact view toggle.
  - **Calendar**: Month view displaying die-cut food stickers directly inside date cells with category filter pills (`All`, `Food`, `Drinks`, `Others`, `Notes`) and daily preview cards.
  - **List**: Scannable vertical day-numbered list with quick month jump chips.
  - **Map**: Interactive Leaflet (`OpenStreetMap`) map with cobalt visit-count pins, circular sticker pins, category filters, and bottom place preview drawers.
  - **Companions**: Orbit bubble map surrounding a central food collage, sort tabs (`Most shared`, `Latest`, `A–Z`), and friend rows with overlapping sticker previews.
- **Companion Detail (`/companions/[id]`)** — Centered avatar with photo upload, orbiting food stickers, `Times together / Places / Saves` stats cards, `WHERE IT STARTED`, `YOUR USUAL TOGETHER`, and one-tap `Save new Moment`.
- **Stamps (`/stamps` & `/stamps/[id]`)** — Serrated green postage stamp regular card, one-tap stamping for unstamped spots, embedded map, warm cream circular burgundy rubber-stamp postmarks per visit, and editable place badges.
- **Capture Flow (Camera FAB)** — Snap or upload multiple food photos, lift dishes using in-browser AI background removal (`@imgly/background-removal`) with radial crisp white die-cut borders (plus instant Fast Cutout fallback & multi-crop table picker), autocomplete places via saved spots or OpenStreetMap Nominatim, tag companions, moods, ratings, and notes.
- **Tools (`/tools`)** — 3×3 hanging receipt clothesline with Collections, Stamps, Share Cards PNG Studio, Tags explorer, Mood diary, You, Favorites, Map, and JSON Backup/Import.
- **You (`/you`)** — Summary hero with 3-tone blue category breakdown, interactive tap-through **Served** story recaps, and zero-API-key **Ask PlateDiary** local diary search.
- **Share Card PNG Studio** — Export high-resolution `4:5` or `9:16` cards in Scrapbook Lavender, Cafe Receipt, or Royal Blue Story themes.
- **EN / BM Language Toggle** — Switch between English and Bahasa Melayu live in Settings.
- **100% Local-First PWA** — IndexedDB persistence (`idb`), installable manifest, offline service worker, zero login required, JSON export/import, Malaysian demo data with one-tap clear/restore.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS v4
- Framer Motion
- Leaflet (`OpenStreetMap` tiles)
- `@imgly/background-removal` (in-browser WASM cutout)
- IndexedDB via `idb`
- Lucide Icons
