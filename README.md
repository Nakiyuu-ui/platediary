# MakanPaDia.

**Semua sedap kome, rugi tak simpan!**

A mobile-first, local-first food memory diary PWA in warm retro colors (`Eggshell #f4f1de`, `Burnt Peach #e07a5f`, `Twilight Indigo #3d405b`, `Muted Teal #81b29a`, `Apricot Cream #f2cc8f`), featuring **Pekat Loghat Perak** by default (plus live **BM Biasa** and **EN** switching in Settings) and a dedicated **remove.bg-grade AI food cutout studio**.

## Highlights

- **Upgraded AI Cutout Studio (Camera FAB)**
  - **Interactive Draggable / Resizable Cropper (`InteractiveCropper`)**: Frame only the food/drink (excluding glasses, hands, and table clutter) on single or multi-dish photos before running AI segmentation.
  - **Free In-Browser AI (`@imgly/background-removal` IS-Net FP16 → quint8 fallback)**: Real transparency removal with optional `remove.bg` API key support (`/api/removebg`) in Settings.
  - **Center-Weighted Object Isolation**: 2D connected-component filtering automatically drops stray edge objects while keeping paired food items (with an instant **Objek Utama Je / Semua Objek** toggle).
  - **Interior Pinhole Fill & BIG Auto-Crop**: Restores enclosed white rice/foam holes, crops tightly to the dish bounding box, scales it up to **84% of a 512×512 sticker canvas**, and adds a 32-step smooth white die-cut outline.
  - **Manual Touch-Up Brush (`TouchupCanvasModal`)**: Checkerboard **Padam / Pulih** eraser/restore brush with undo stack and instant sticker rebuild.
- **Table (`/`)**: `Momen`, `Kalendar`, `Senarai`, `Peta` (OpenStreetMap), and `Kome` (bubble orbit map).
- **Kome Detail (`/companions/[id]`)**: Hero avatar with orbiting food stickers, stats, `MULA-MULA LEPAK`, and `PORT BIASA KOME`.
- **Cop Port (`/stamps` & `/stamps/[id]`)**: Muted-teal postage stamp hero, one-tap place stamping, embedded map, and terracotta circular rubber postmarks.
- **Alatan (`/tools`)**: 3×3 hanging clothesline (`Koleksi`, `Cop Port`, `Kad kongsi`, `Tag`, `Mood`, `Teman`, `Paling Sayang`, `Peta`, `Sandaran`).
- **Teman (`/you`)**: Summary card, **Twilight Indigo `DAH HIDANG.`** interactive story cards, and local zero-key **Tanya MakanPaDia**.
- **Share Card PNG Studio**: Export `4:5` / `9:16` cards in **Cream**, **Resit**, and **Indigo** themes with `MakanPaDia.` branding.
- **100% Local-First PWA**: IndexedDB persistence (`idb`), automatic v2 schema migration, offline service worker (`makanpadia-v3`), and JSON export/import.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
