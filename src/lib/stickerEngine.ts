export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RawCutoutResult {
  rawCutoutUrl: string;
  sourceCropUrl: string;
  engine: "removebg" | "isnet_fp16" | "isnet_quint8" | "color_fallback";
}

export interface RefinedStickerResult {
  stickerUrl: string;
  cleanedCutoutUrl: string;
  objectCount: number;
  croppedCoverage: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal muat gambar (${src.slice(0, 60)})`));
    img.src = src;
  });
}

export async function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function cropImageRegion(
  imageSrc: string,
  rect: NormalizedRect,
  maxDim = 1024
): Promise<Blob> {
  const img = await loadImage(imageSrc);
  const natW = img.naturalWidth || 800;
  const natH = img.naturalHeight || 800;

  const sx = Math.max(0, Math.min(natW - 10, Math.round(rect.x * natW)));
  const sy = Math.max(0, Math.min(natH - 10, Math.round(rect.y * natH)));
  const sw = Math.max(10, Math.min(natW - sx, Math.round(rect.w * natW)));
  const sh = Math.max(10, Math.min(natH - sy, Math.round(rect.h * natH)));

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not crop image"))),
      "image/png"
    );
  });
}

/**
 * Resize any whole uploaded photo down to maxDim so AI inference stays fast & crisp.
 */
export async function resizeImageBlob(blob: Blob, maxDim = 1024): Promise<Blob> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objUrl);
    const w = img.naturalWidth || 800;
    const h = img.naturalHeight || 800;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0, dw, dh);
    return await new Promise<Blob>((resolve) => {
      canvas.toBlob((b) => resolve(b ?? blob), "image/png");
    });
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Real perimeter-seeded background removal fallback (never returns a dumb square photo).
 * Samples border colors and BFS-flood-fills connected background pixels inward.
 */
async function removeBackgroundColorFallback(blob: Blob): Promise<string> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objUrl);
    const scale = Math.min(1, 480 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 400) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 400) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unsupported");
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    const visited = new Uint8Array(w * h);
    const bgMask = new Uint8Array(w * h);

    // Sample corner/edge reference colors
    const sampleStep = Math.max(1, Math.floor(Math.min(w, h) / 20));
    const refs: Array<[number, number, number]> = [];
    const addRef = (x: number, y: number) => {
      const i = (y * w + x) * 4;
      refs.push([data[i], data[i + 1], data[i + 2]]);
    };
    for (let x = 0; x < w; x += sampleStep) {
      addRef(x, 0);
      addRef(x, h - 1);
    }
    for (let y = 0; y < h; y += sampleStep) {
      addRef(0, y);
      addRef(w - 1, y);
    }

    const isCloseToBg = (r: number, g: number, b: number, tol: number) => {
      for (let k = 0; k < refs.length; k++) {
        const dr = r - refs[k][0];
        const dg = g - refs[k][1];
        const db = b - refs[k][2];
        if (dr * dr + dg * dg + db * db <= tol * tol) return true;
      }
      return false;
    };

    const queueX = new Int32Array(w * h);
    const queueY = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const push = (x: number, y: number) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      if (isCloseToBg(data[p], data[p + 1], data[p + 2], 46)) {
        visited[idx] = 1;
        bgMask[idx] = 1;
        queueX[tail] = x;
        queueY[tail] = y;
        tail++;
      }
    };

    for (let x = 0; x < w; x++) {
      push(x, 0);
      push(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      push(0, y);
      push(w - 1, y);
    }

    while (head < tail) {
      const cx = queueX[head];
      const cy = queueY[head];
      head++;
      const cp = (cy * w + cx) * 4;
      const cr = data[cp];
      const cg = data[cp + 1];
      const cb = data[cp + 2];

      const neighbors = [
        [cx - 1, cy],
        [cx + 1, cy],
        [cx, cy - 1],
        [cx, cy + 1],
      ];
      for (let n = 0; n < 4; n++) {
        const nx = neighbors[n][0];
        const ny = neighbors[n][1];
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const nIdx = ny * w + nx;
        if (visited[nIdx]) continue;
        const np = nIdx * 4;
        const dr = data[np] - cr;
        const dg = data[np + 1] - cg;
        const db = data[np + 2] - cb;
        const localDiff = dr * dr + dg * dg + db * db;
        if (localDiff <= 28 * 28 || isCloseToBg(data[np], data[np + 1], data[np + 2], 38)) {
          visited[nIdx] = 1;
          bgMask[nIdx] = 1;
          queueX[tail] = nx;
          queueY[tail] = ny;
          tail++;
        }
      }
    }

    for (let i = 0; i < w * h; i++) {
      if (bgMask[i]) {
        data[i * 4 + 3] = 0;
      }
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

export async function extractRawCutout(
  blob: Blob,
  options: {
    removeBgApiKey?: string;
    onProgress?: (label: string, ratio: number) => void;
  }
): Promise<RawCutoutResult> {
  const preparedBlob = await resizeImageBlob(blob, 1024);
  const sourceCropUrl = await fileToDataUrl(preparedBlob);

  // 1) Optional remove.bg API when user provides key in Settings
  if (options.removeBgApiKey?.trim()) {
    try {
      options.onProgress?.("Tengah hantar ke remove.bg...", 0.35);
      const fd = new FormData();
      fd.append("image_file", preparedBlob, "dish.png");
      fd.append("api_key", options.removeBgApiKey.trim());
      const res = await fetch("/api/removebg", { method: "POST", body: fd });
      if (res.ok) {
        const outBlob = await res.blob();
        options.onProgress?.("Kemaskan tepi hidangan...", 0.9);
        return {
          rawCutoutUrl: await fileToDataUrl(outBlob),
          sourceCropUrl,
          engine: "removebg",
        };
      }
    } catch {
      // fall through cleanly to free in-browser AI model
    }
  }

  // 2) Built-in free AI: @imgly/background-removal IS-Net FP16
  try {
    options.onProgress?.("Muat turun model AI (isnet_fp16)...", 0.14);
    const { removeBackground } = await import("@imgly/background-removal");
    const cutoutBlob = await removeBackground(preparedBlob, {
      model: "isnet_fp16",
      proxyToWorker: false,
      output: { format: "image/png", quality: 1 },
      progress: (_key: string, current: number, total: number) => {
        if (total > 0) {
          options.onProgress?.("Tengah potong makanan...", 0.18 + (current / total) * 0.66);
        }
      },
    });
    return {
      rawCutoutUrl: await fileToDataUrl(cutoutBlob),
      sourceCropUrl,
      engine: "isnet_fp16",
    };
  } catch {
    // 3) Retry with lighter quantized model (isnet_quint8) for low-RAM phones
    try {
      options.onProgress?.("Cuba model AI ringan (isnet_quint8)...", 0.25);
      const { removeBackground } = await import("@imgly/background-removal");
      const cutoutBlob = await removeBackground(preparedBlob, {
        model: "isnet_quint8",
        proxyToWorker: false,
        output: { format: "image/png", quality: 1 },
        progress: (_key: string, current: number, total: number) => {
          if (total > 0) {
            options.onProgress?.("Tengah asingkan objek...", 0.28 + (current / total) * 0.58);
          }
        },
      });
      return {
        rawCutoutUrl: await fileToDataUrl(cutoutBlob),
        sourceCropUrl,
        engine: "isnet_quint8",
      };
    } catch {
      // 4) Last resort if completely offline: real perimeter color flood-fill (NEVER rounded square!)
      options.onProgress?.("Mod luar talian: buang latar ikut warna...", 0.72);
      const fallbackUrl = await removeBackgroundColorFallback(preparedBlob);
      return {
        rawCutoutUrl: fallbackUrl,
        sourceCropUrl,
        engine: "color_fallback",
      };
    }
  }
}

/**
 * Draw crisp white die-cut outline + warm twilight shadow around a tightly cropped food canvas,
 * scaled BIG so the main food occupies ~84% of the 512x512 sticker frame.
 */
export function rebuildStickerFromCanvas(
  cutoutCanvas: HTMLCanvasElement,
  borderPx = 14,
  canvasSize = 512
): string {
  const w = cutoutCanvas.width;
  const h = cutoutCanvas.height;
  const ctxRead = cutoutCanvas.getContext("2d");
  if (!ctxRead) throw new Error("Canvas unsupported");
  const imgData = ctxRead.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Tight bounding box on alpha >= 40
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= 40) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) {
    return cutoutCanvas.toDataURL("image/png");
  }

  const cropW = Math.max(1, maxX - minX + 1);
  const cropH = Math.max(1, maxY - minY + 1);

  // Target food to fill ~84% of sticker canvas (leaving clean room for white outline + shadow)
  const targetMax = Math.round(canvasSize * 0.84) - borderPx * 1.4;
  const scale = targetMax / Math.max(cropW, cropH);
  const drawW = Math.max(1, Math.round(cropW * scale));
  const drawH = Math.max(1, Math.round(cropH * scale));

  // Build clean scaled subject canvas
  const subject = document.createElement("canvas");
  subject.width = drawW;
  subject.height = drawH;
  const subCtx = subject.getContext("2d");
  if (!subCtx) throw new Error("Canvas unsupported");
  subCtx.imageSmoothingEnabled = true;
  subCtx.imageSmoothingQuality = "high";
  subCtx.drawImage(cutoutCanvas, minX, minY, cropW, cropH, 0, 0, drawW, drawH);

  // Build pure white silhouette canvas
  const silhouette = document.createElement("canvas");
  silhouette.width = drawW;
  silhouette.height = drawH;
  const silCtx = silhouette.getContext("2d");
  if (!silCtx) throw new Error("Canvas unsupported");
  silCtx.drawImage(subject, 0, 0);
  silCtx.globalCompositeOperation = "source-in";
  silCtx.fillStyle = "#FFFFFF";
  silCtx.fillRect(0, 0, drawW, drawH);

  const out = document.createElement("canvas");
  out.width = canvasSize;
  out.height = canvasSize;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");

  const ox = Math.round((canvasSize - drawW) / 2);
  const oy = Math.round((canvasSize - drawH) / 2) - 3;

  // 32-direction radial stroke for ultra-smooth rounded die-cut sticker outline + warm shadow
  const steps = 32;
  ctx.save();
  ctx.shadowColor = "rgba(61, 64, 91, 0.24)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 6;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    ctx.drawImage(
      silhouette,
      ox + Math.cos(angle) * borderPx,
      oy + Math.sin(angle) * borderPx
    );
  }
  ctx.restore();

  // Solid crisp white outline pass (removes any shadowed inner halo)
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    ctx.drawImage(
      silhouette,
      ox + Math.cos(angle) * borderPx,
      oy + Math.sin(angle) * borderPx
    );
  }
  // Fill inner ring step too so thin protrusions never get gaps
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    ctx.drawImage(
      silhouette,
      ox + Math.cos(angle) * (borderPx * 0.55),
      oy + Math.sin(angle) * (borderPx * 0.55)
    );
  }

  // Sharp food cutout on top
  ctx.drawImage(subject, ox, oy);
  return out.toDataURL("image/png");
}

/**
 * Post-process raw AI cutout like a dedicated background remover:
 * 1. Alpha matte hardening & shadow haze removal
 * 2. Center-weighted connected-component isolation (nukes edge junk like spek mata, fingertips, crumbs)
 * 3. Interior pinhole fill (protects white rice / milk foam / white ceramic bowls)
 * 4. Tight bbox crop + BIG 84% scale-up + crisp 32-step white die-cut border
 */
export async function refineFoodCutout(
  rawCutoutUrl: string,
  options: {
    isolateMainObject?: boolean;
    borderPx?: number;
    canvasSize?: number;
  } = {}
): Promise<RefinedStickerResult> {
  const isolate = options.isolateMainObject ?? true;
  const img = await loadImage(rawCutoutUrl);
  const scale = Math.min(1, 640 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 400) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 400) * scale));

  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const wCtx = work.getContext("2d");
  if (!wCtx) throw new Error("Canvas unsupported");
  wCtx.drawImage(img, 0, 0, w, h);

  const imgData = wCtx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // 1) Alpha matte cleanup: remove hazy table shadow pixels & harden core
  for (let i = 0; i < w * h; i++) {
    const aIdx = i * 4 + 3;
    const a = data[aIdx];
    if (a < 58) {
      data[aIdx] = 0;
    } else if (a > 195) {
      data[aIdx] = 255;
    } else {
      data[aIdx] = Math.round(((a - 58) / (195 - 58)) * 255);
    }
  }

  let objectCount = 1;

  // 2) Connected-component isolation on downsampled 220px mask
  const gScale = Math.min(1, 220 / Math.max(w, h));
  const gw = Math.max(8, Math.round(w * gScale));
  const gh = Math.max(8, Math.round(h * gScale));
  const fg = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    const sy = Math.min(h - 1, Math.floor((gy / gh) * h));
    for (let gx = 0; gx < gw; gx++) {
      const sx = Math.min(w - 1, Math.floor((gx / gw) * w));
      if (data[(sy * w + sx) * 4 + 3] >= 90) {
        fg[gy * gw + gx] = 1;
      }
    }
  }

  const labels = new Int32Array(gw * gh);
  interface BlobInfo {
    id: number;
    area: number;
    sumX: number;
    sumY: number;
    borderHits: number;
    score: number;
    centerDist: number;
    borderFrac: number;
  }
  const blobs: BlobInfo[] = [];
  const qx = new Int32Array(gw * gh);
  const qy = new Int32Array(gw * gh);
  let nextLabel = 1;

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const startIdx = y * gw + x;
      if (!fg[startIdx] || labels[startIdx] !== 0) continue;

      let head = 0;
      let tail = 0;
      labels[startIdx] = nextLabel;
      qx[tail] = x;
      qy[tail] = y;
      tail++;

      let area = 0;
      let sumX = 0;
      let sumY = 0;
      let borderHits = 0;

      while (head < tail) {
        const cx = qx[head];
        const cy = qy[head];
        head++;
        area++;
        sumX += cx;
        sumY += cy;
        if (cx === 0 || cy === 0 || cx === gw - 1 || cy === gh - 1) borderHits++;

        if (cx > 0) {
          const idx = cy * gw + (cx - 1);
          if (fg[idx] && !labels[idx]) {
            labels[idx] = nextLabel;
            qx[tail] = cx - 1;
            qy[tail] = cy;
            tail++;
          }
        }
        if (cx + 1 < gw) {
          const idx = cy * gw + (cx + 1);
          if (fg[idx] && !labels[idx]) {
            labels[idx] = nextLabel;
            qx[tail] = cx + 1;
            qy[tail] = cy;
            tail++;
          }
        }
        if (cy > 0) {
          const idx = (cy - 1) * gw + cx;
          if (fg[idx] && !labels[idx]) {
            labels[idx] = nextLabel;
            qx[tail] = cx;
            qy[tail] = cy - 1;
            tail++;
          }
        }
        if (cy + 1 < gh) {
          const idx = (cy + 1) * gw + cx;
          if (fg[idx] && !labels[idx]) {
            labels[idx] = nextLabel;
            qx[tail] = cx;
            qy[tail] = cy + 1;
            tail++;
          }
        }
      }

      if (area >= 12) {
        const meanX = sumX / area / gw;
        const meanY = sumY / area / gh;
        const centerDist = Math.hypot(meanX - 0.5, meanY - 0.5);
        const borderFrac = borderHits / area;
        const score = area * Math.max(0.25, 1.35 - 0.85 * centerDist) * Math.max(0.3, 1 - 0.55 * borderFrac);
        blobs.push({ id: nextLabel, area, sumX, sumY, borderHits, score, centerDist, borderFrac });
      }
      nextLabel++;
    }
  }

  blobs.sort((a, b) => b.score - a.score);
  objectCount = blobs.length;

  if (isolate && blobs.length > 1) {
    const main = blobs[0];
    const keep = new Set<number>([main.id]);
    for (let i = 1; i < blobs.length; i++) {
      const b = blobs[i];
      // Preserve intentional paired items (e.g. toast + soft-boiled eggs) while nuking spek mata / edge junk
      if (b.area >= main.area * 0.25 && b.centerDist < 0.34 && b.borderFrac < 0.08) {
        keep.add(b.id);
      }
    }

    // Build keep grid with 1-cell safety dilation
    const keepGrid = new Uint8Array(gw * gh);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        if (keep.has(labels[y * gw + x])) {
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = x + dx;
              const ny = y + dy;
              if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) {
                keepGrid[ny * gw + nx] = 1;
              }
            }
          }
        }
      }
    }

    for (let y = 0; y < h; y++) {
      const gy = Math.min(gh - 1, Math.floor((y / h) * gh));
      for (let x = 0; x < w; x++) {
        const gx = Math.min(gw - 1, Math.floor((x / w) * gw));
        if (!keepGrid[gy * gw + gx]) {
          data[(y * w + x) * 4 + 3] = 0;
        }
      }
    }
  }

  // 3) Interior pinhole fill (keep white rice, cream foam, white saucers solid)
  const visitedBg = new Uint8Array(w * h);
  const bhx = new Int32Array(w * h);
  const bhy = new Int32Array(w * h);
  let hHead = 0;
  let hTail = 0;
  const pushOuter = (x: number, y: number) => {
    const idx = y * w + x;
    if (visitedBg[idx] || data[idx * 4 + 3] > 20) return;
    visitedBg[idx] = 1;
    bhx[hTail] = x;
    bhy[hTail] = y;
    hTail++;
  };
  for (let x = 0; x < w; x++) {
    pushOuter(x, 0);
    pushOuter(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushOuter(0, y);
    pushOuter(w - 1, y);
  }
  while (hHead < hTail) {
    const cx = bhx[hHead];
    const cy = bhy[hHead];
    hHead++;
    if (cx > 0) pushOuter(cx - 1, cy);
    if (cx + 1 < w) pushOuter(cx + 1, cy);
    if (cy > 0) pushOuter(cx, cy - 1);
    if (cy + 1 < h) pushOuter(cx, cy + 1);
  }

  const maxHolePixels = Math.round(w * h * 0.018);
  let filled = 0;
  const holeIndices: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!visitedBg[i] && data[i * 4 + 3] === 0) {
      holeIndices.push(i);
    }
  }
  if (holeIndices.length > 0 && holeIndices.length <= maxHolePixels) {
    for (const idx of holeIndices) {
      data[idx * 4 + 3] = 255;
      filled++;
    }
  }

  // Soft edge feather: check pixels touching transparency and clamp harsh dark fringe slightly
  let opaqueCount = 0;
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] >= 120) opaqueCount++;
  }
  void filled;

  wCtx.putImageData(imgData, 0, 0);

  // Extract tightly cropped cleaned cutout canvas so Touchup modal shows BIG food too
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let any = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= 40) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        any = true;
      }
    }
  }

  let cleanedCutoutUrl = work.toDataURL("image/png");
  if (any) {
    const pad = 12;
    const tx = Math.max(0, minX - pad);
    const ty = Math.max(0, minY - pad);
    const tw = Math.min(w - tx, maxX - minX + 1 + pad * 2);
    const th = Math.min(h - ty, maxY - minY + 1 + pad * 2);
    const trimmed = document.createElement("canvas");
    trimmed.width = tw;
    trimmed.height = th;
    const tCtx = trimmed.getContext("2d");
    if (tCtx) {
      tCtx.drawImage(work, tx, ty, tw, th, 0, 0, tw, th);
      cleanedCutoutUrl = trimmed.toDataURL("image/png");
    }
  }

  const stickerUrl = rebuildStickerFromCanvas(
    work,
    options.borderPx ?? 14,
    options.canvasSize ?? 512
  );

  return {
    stickerUrl,
    cleanedCutoutUrl,
    objectCount,
    croppedCoverage: opaqueCount / Math.max(1, w * h),
  };
}

/**
 * Re-encode oversized sticker data URLs into compact transparent WebP/PNG
 * so every Firestore Moment document stays comfortably under the 1 MiB limit.
 */
export async function compressDataUrlForFirestore(
  url: string,
  maxDim = 340
): Promise<string> {
  if (!url || !url.startsWith("data:")) return url;
  // Already compact (< 95 KB)
  if (url.length <= 95_000) return url;
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const dw = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
    const dh = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return url;
    ctx.drawImage(img, 0, 0, dw, dh);
    const webp = canvas.toDataURL("image/webp", 0.82);
    if (webp.startsWith("data:image/webp") && webp.length < url.length) {
      return webp;
    }
    return canvas.toDataURL("image/png");
  } catch {
    return url;
  }
}
