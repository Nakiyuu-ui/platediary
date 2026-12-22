export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type CutoutMode = "square" | "ai" | "fast";

export interface RawCutoutResult {
  rawCutoutUrl: string;
  sourceCropUrl: string;
  engine: "square" | "removebg" | "isnet_fp16" | "isnet_quint8" | "fast_subject" | "color_fallback";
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
  maxDim = 540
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  // JPEG encodes ~10x faster than PNG and is far smaller to hand to the ONNX model
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not crop image"))),
      "image/jpeg",
      0.9
    );
  });
}

/**
 * Resize any whole uploaded photo down to maxDim (once, as JPEG 0.9) so AI inference stays fast.
 * Returns the original blob untouched when it is already small enough.
 */
export async function resizeImageBlob(blob: Blob, maxDim = 540): Promise<Blob> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objUrl);
    const w = img.naturalWidth || 800;
    const h = img.naturalHeight || 800;
    if (Math.max(w, h) <= maxDim) return blob;
    const scale = maxDim / Math.max(w, h);
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, dw, dh);
    return await new Promise<Blob>((resolve) => {
      canvas.toBlob((b) => resolve(b ?? blob), "image/jpeg", 0.9);
    });
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Encode a canvas to compact transparent WebP when supported (Chrome/Android/Firefox),
 * else fall back to PNG (Safari). 384px stickers land around 25-55 KB as WebP.
 */
function canvasToCompactDataUrl(canvas: HTMLCanvasElement, quality = 0.88): string {
  try {
    const url = canvas.toDataURL("image/webp", quality);
    if (url.startsWith("data:image/webp")) return url;
  } catch {
    // fall through to PNG
  }
  return canvas.toDataURL("image/png");
}

/**
 * Instant (~100-200ms) subject cutout with zero downloads:
 *  1. Sample 6% border strips into compact quantized colour clusters.
 *  2. Score each pixel by colour distance from the border palette, boosted by a centre Gaussian prior.
 *  3. Adaptive (Otsu) threshold, then perimeter BFS flood-fill marks only border-connected background,
 *     so interior bright/white food (rice, foam, plates) stays solid.
 *  4. Keep the main centre-weighted blob(s), 1 smoothing pass, soft edge, upscale mask to full size.
 * Returns a transparent-PNG/WebP data URL.
 */
export async function extractFastSubjectCutout(blob: Blob): Promise<string> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objUrl);
    const natW = img.naturalWidth || 400;
    const natH = img.naturalHeight || 400;

    // Full-size output canvas (already <= 540 from prepareBlob)
    const outScale = Math.min(1, 540 / Math.max(natW, natH));
    const ow = Math.max(1, Math.round(natW * outScale));
    const oh = Math.max(1, Math.round(natH * outScale));
    const out = document.createElement("canvas");
    out.width = ow;
    out.height = oh;
    const octx = out.getContext("2d");
    if (!octx) throw new Error("Canvas unsupported");
    octx.drawImage(img, 0, 0, ow, oh);

    // Small working grid for analysis
    const gScale = Math.min(1, 192 / Math.max(ow, oh));
    const w = Math.max(8, Math.round(ow * gScale));
    const h = Math.max(8, Math.round(oh * gScale));
    const small = document.createElement("canvas");
    small.width = w;
    small.height = h;
    const sctx = small.getContext("2d", { willReadFrequently: true });
    if (!sctx) throw new Error("Canvas unsupported");
    sctx.drawImage(img, 0, 0, w, h);
    const px = sctx.getImageData(0, 0, w, h).data;
    const n = w * h;

    // 1) Border palette: 4-bit-per-channel histogram, top clusters averaged
    const margin = Math.max(2, Math.round(Math.min(w, h) * 0.06));
    const hist = new Map<number, { c: number; r: number; g: number; b: number }>();
    let borderCount = 0;
    for (let y = 0; y < h; y++) {
      const inYStrip = y < margin || y >= h - margin;
      for (let x = 0; x < w; x++) {
        if (!inYStrip && x >= margin && x < w - margin) {
          x = w - margin - 1;
          continue;
        }
        const p = (y * w + x) * 4;
        const r = px[p];
        const g = px[p + 1];
        const b = px[p + 2];
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        const e = hist.get(key);
        if (e) {
          e.c++;
          e.r += r;
          e.g += g;
          e.b += b;
        } else {
          hist.set(key, { c: 1, r, g, b });
        }
        borderCount++;
      }
    }
    const palette = Array.from(hist.values())
      .sort((a, b) => b.c - a.c)
      .filter((e) => e.c >= borderCount * 0.04)
      .slice(0, 6)
      .map((e) => [e.r / e.c, e.g / e.c, e.b / e.c] as const);
    if (palette.length === 0) {
      const top = Array.from(hist.values()).sort((a, b) => b.c - a.c)[0];
      palette.push([top.r / top.c, top.g / top.c, top.b / top.c]);
    }

    // 2) Saliency = colour distance from border palette, centre-weighted
    const score = new Float32Array(n);
    const hbins = new Uint32Array(256);
    for (let y = 0; y < h; y++) {
      const dy = (y + 0.5) / h - 0.5;
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5) / w - 0.5;
        const p = (y * w + x) * 4;
        let best = 1e9;
        for (let k = 0; k < palette.length; k++) {
          const dr = px[p] - palette[k][0];
          const dg = px[p + 1] - palette[k][1];
          const db = px[p + 2] - palette[k][2];
          const d = dr * dr + dg * dg + db * db;
          if (d < best) best = d;
        }
        const centerPrior = Math.exp(-((dx * dx + dy * dy) / (2 * 0.32 * 0.32)));
        const s = Math.sqrt(best) * (0.6 + 0.4 * centerPrior);
        score[y * w + x] = s;
        hbins[Math.min(255, Math.round(s * 0.58))]++;
      }
    }

    // Otsu threshold over score histogram, clamped to a sane range
    let sumAll = 0;
    for (let i = 0; i < 256; i++) sumAll += i * hbins[i];
    let wB = 0;
    let sumB = 0;
    let bestVar = -1;
    let otsu = 40;
    for (let i = 0; i < 256; i++) {
      wB += hbins[i];
      if (wB === 0) continue;
      const wF = n - wB;
      if (wF === 0) break;
      sumB += i * hbins[i];
      const mB = sumB / wB;
      const mF = (sumAll - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > bestVar) {
        bestVar = v;
        otsu = i;
      }
    }
    let thr = Math.max(20, Math.min(62, otsu / 0.58 * 0.6));

    const qx = new Int32Array(n);
    const floodBackground = (t: number): Uint8Array => {
      const bg = new Uint8Array(n);
      let head = 0;
      let tail = 0;
      const seed = (idx: number) => {
        if (!bg[idx] && score[idx] < t) {
          bg[idx] = 1;
          qx[tail++] = idx;
        }
      };
      for (let x = 0; x < w; x++) {
        seed(x);
        seed((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        seed(y * w);
        seed(y * w + w - 1);
      }
      while (head < tail) {
        const idx = qx[head++];
        const cx = idx % w;
        const cy = (idx - cx) / w;
        if (cx > 0) seed(idx - 1);
        if (cx + 1 < w) seed(idx + 1);
        if (cy > 0) seed(idx - w);
        if (cy + 1 < h) seed(idx + w);
      }
      return bg;
    };

    let bg = floodBackground(thr);
    let fgCount = 0;
    for (let i = 0; i < n; i++) if (!bg[i]) fgCount++;
    // Food fills the crop & touches borders: relax threshold; give up (keep all) if still tiny
    if (fgCount < n * 0.06) {
      thr *= 0.5;
      bg = floodBackground(thr);
      fgCount = 0;
      for (let i = 0; i < n; i++) if (!bg[i]) fgCount++;
      if (fgCount < n * 0.06) bg.fill(0);
    }

    // 3) Keep the main centre-weighted foreground blob(s)
    const fg = new Uint8Array(n);
    for (let i = 0; i < n; i++) fg[i] = bg[i] ? 0 : 1;
    const label = new Int32Array(n);
    const areas: number[] = [0];
    const scores: number[] = [0];
    let nextLabel = 1;
    for (let s0 = 0; s0 < n; s0++) {
      if (!fg[s0] || label[s0]) continue;
      let head = 0;
      let tail = 0;
      label[s0] = nextLabel;
      qx[tail++] = s0;
      let area = 0;
      let sx = 0;
      let sy = 0;
      while (head < tail) {
        const idx = qx[head++];
        const cx = idx % w;
        const cy = (idx - cx) / w;
        area++;
        sx += cx;
        sy += cy;
        if (cx > 0 && fg[idx - 1] && !label[idx - 1]) {
          label[idx - 1] = nextLabel;
          qx[tail++] = idx - 1;
        }
        if (cx + 1 < w && fg[idx + 1] && !label[idx + 1]) {
          label[idx + 1] = nextLabel;
          qx[tail++] = idx + 1;
        }
        if (cy > 0 && fg[idx - w] && !label[idx - w]) {
          label[idx - w] = nextLabel;
          qx[tail++] = idx - w;
        }
        if (cy + 1 < h && fg[idx + w] && !label[idx + w]) {
          label[idx + w] = nextLabel;
          qx[tail++] = idx + w;
        }
      }
      const cd = Math.hypot(sx / area / w - 0.5, sy / area / h - 0.5);
      areas.push(area);
      scores.push(area * Math.max(0.25, 1.35 - 0.85 * cd));
      nextLabel++;
    }
    let bestLabel = 0;
    for (let l = 1; l < nextLabel; l++) {
      if (bestLabel === 0 || scores[l] > scores[bestLabel]) bestLabel = l;
    }
    const keepLabel = new Uint8Array(nextLabel);
    for (let l = 1; l < nextLabel; l++) {
      if (l === bestLabel || (areas[l] >= areas[bestLabel] * 0.25 && areas[l] > 24)) {
        keepLabel[l] = 1;
      }
    }

    // 4) One smoothing pass (3x3 box blur of the binary mask) -> soft alpha
    const alphaSmall = document.createElement("canvas");
    alphaSmall.width = w;
    alphaSmall.height = h;
    const actx = alphaSmall.getContext("2d");
    if (!actx) throw new Error("Canvas unsupported");
    const maskImg = actx.createImageData(w, h);
    const bin = new Uint8Array(n);
    for (let i = 0; i < n; i++) bin[i] = keepLabel[label[i]];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        let cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            sum += bin[yy * w + xx];
            cnt++;
          }
        }
        const a = sum / cnt;
        // Sharpen the blurred matte slightly so edges stay crisp but un-jagged
        const soft = Math.max(0, Math.min(1, (a - 0.25) / 0.5));
        const p = (y * w + x) * 4;
        maskImg.data[p] = 0;
        maskImg.data[p + 1] = 0;
        maskImg.data[p + 2] = 0;
        maskImg.data[p + 3] = Math.round(soft * 255);
      }
    }
    actx.putImageData(maskImg, 0, 0);

    octx.save();
    octx.globalCompositeOperation = "destination-in";
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(alphaSmall, 0, 0, ow, oh);
    octx.restore();

    return canvasToCompactDataUrl(out, 0.92);
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

// Module-level guard so model pre-warm only runs once per page session.
let cutoutModelPreloadStarted = false;

/** Shared config: preload() and removeBackground() must use identical keys to reuse the cached ONNX session. */
function aiModelConfig() {
  return { model: "isnet_quint8" as const, proxyToWorker: false, rescale: true };
}

/**
 * Silently warm the quantized IS-Net model (download + ONNX session) while the user picks/crops.
 * Idempotent: only triggers once per page session.
 */
export function preloadCutoutModel(): void {
  if (cutoutModelPreloadStarted || typeof window === "undefined") return;
  cutoutModelPreloadStarted = true;
  void import("@imgly/background-removal")
    .then(({ preload }) => preload(aiModelConfig()))
    .catch(() => {
      // allow a later retry if the network was down
      cutoutModelPreloadStarted = false;
    });
}

/**
 * Downscale once to <= maxDim as JPEG 0.9 (skips re-encoding when already small).
 */
async function prepareBlobForCutout(blob: Blob, maxDim = 540): Promise<Blob> {
  return resizeImageBlob(blob, maxDim);
}

export async function extractRawCutout(
  blob: Blob,
  options: {
    mode?: CutoutMode;
    removeBgApiKey?: string;
    onProgress?: (label: string, ratio: number) => void;
  }
): Promise<RawCutoutResult> {
  const preparedBlob = await prepareBlobForCutout(blob, 540);
  const sourceCropUrl = await fileToDataUrl(preparedBlob);

  // 0) Instant Kilat mode: no network, no model
  if (options.mode === "fast") {
    options.onProgress?.("Kilat: asingkan objek...", 0.5);
    const rawCutoutUrl = await extractFastSubjectCutout(preparedBlob);
    options.onProgress?.("Siap!", 1);
    return { rawCutoutUrl, sourceCropUrl, engine: "fast_subject" };
  }

  // 1) Poof AI API (BYOK in Settings OR server-side POOF_API_KEY env var)
  let usePoof = Boolean(options.removeBgApiKey?.trim());
  if (!usePoof && typeof window !== "undefined") {
    try {
      const cached = (window as Window & { __pdPoofConfigured?: boolean }).__pdPoofConfigured;
      if (typeof cached === "boolean") {
        usePoof = cached;
      } else {
        const cfgRes = await fetch("/api/removebg", { method: "GET", cache: "no-store" });
        if (cfgRes.ok) {
          const cfg = (await cfgRes.json()) as { configured?: boolean };
          usePoof = Boolean(cfg.configured);
          (window as Window & { __pdPoofConfigured?: boolean }).__pdPoofConfigured = usePoof;
        }
      }
    } catch {
      usePoof = false;
    }
  }

  if (usePoof) {
    try {
      options.onProgress?.("Tengah hantar ke Poof AI...", 0.35);
      const fd = new FormData();
      fd.append("image_file", preparedBlob, "dish.jpg");
      if (options.removeBgApiKey?.trim()) {
        fd.append("api_key", options.removeBgApiKey.trim());
      }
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

  // 2) Built-in free AI: @imgly/background-removal IS-Net quantized (small + fast)
  try {
    options.onProgress?.("Muat model AI (isnet_quint8)...", 0.14);
    const { removeBackground } = await import("@imgly/background-removal");
    const progress = (_key: string, current: number, total: number) => {
      if (total > 0) {
        options.onProgress?.("Tengah potong makanan...", 0.18 + (current / total) * 0.66);
      }
    };
    // NOTE: quint8 uses ConvInteger ops that WebGPU does not support, and a GPU attempt would also
    // miss the preloaded CPU session (memoized per config), so we stay on the warm CPU/WASM session.
    // GPU is only attempted if explicitly available AND the CPU path already failed below.
    let cutoutBlob: Blob;
    try {
      cutoutBlob = await removeBackground(preparedBlob, { ...aiModelConfig(), progress });
    } catch (cpuErr) {
      if (!(navigator as Navigator & { gpu?: unknown }).gpu) throw cpuErr;
      cutoutBlob = await removeBackground(preparedBlob, {
        ...aiModelConfig(),
        device: "gpu",
        progress,
      });
    }
    return {
      rawCutoutUrl: await fileToDataUrl(cutoutBlob),
      sourceCropUrl,
      engine: "isnet_quint8",
    };
  } catch {
    // 3) Offline / failed: instant perimeter-seeded subject cutout (NEVER a rounded square)
    options.onProgress?.("Mod luar talian: asingkan objek ikut warna...", 0.72);
    const fallbackUrl = await extractFastSubjectCutout(preparedBlob);
    return {
      rawCutoutUrl: fallbackUrl,
      sourceCropUrl,
      engine: "color_fallback",
    };
  }
}

/**
 * Draw crisp white die-cut outline + warm twilight shadow around a tightly cropped food canvas,
 * scaled BIG so the main food occupies ~84% of the 512x512 sticker frame.
 */
export function rebuildStickerFromCanvas(
  cutoutCanvas: HTMLCanvasElement,
  borderPx = 11,
  canvasSize = 384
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
    return canvasToCompactDataUrl(cutoutCanvas);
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

  // 16-direction radial stroke (with warm shadow), then 16 crisp solid white + 6 inner-ring passes
  const ringAt = (radius: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      ctx.drawImage(
        silhouette,
        ox + Math.cos(angle) * radius,
        oy + Math.sin(angle) * radius
      );
    }
  };

  ctx.save();
  ctx.shadowColor = "rgba(61, 64, 91, 0.24)";
  ctx.shadowBlur = Math.round(canvasSize * 0.027);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(canvasSize * 0.012);
  ringAt(borderPx, 16);
  ctx.restore();

  // Solid crisp white outline pass (removes any shadowed inner halo)
  ringAt(borderPx, 16);
  // Inner ring so thin protrusions never get gaps
  ringAt(borderPx * 0.55, 6);

  // Sharp food cutout on top
  ctx.drawImage(subject, ox, oy);
  return canvasToCompactDataUrl(out);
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
  const scale = Math.min(1, 440 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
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

  let cleanedCutoutUrl = "";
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
      cleanedCutoutUrl = canvasToCompactDataUrl(trimmed);
    }
  }
  if (!cleanedCutoutUrl) cleanedCutoutUrl = canvasToCompactDataUrl(work);

  const stickerUrl = rebuildStickerFromCanvas(
    work,
    options.borderPx ?? 11,
    options.canvasSize ?? 384
  );

  return {
    stickerUrl,
    cleanedCutoutUrl,
    objectCount,
    croppedCoverage: opaqueCount / Math.max(1, w * h),
  };
}

/**
 * Center-crop any food photo blob to a crisp 1:1 square JPEG data URL (<20ms, zero BG removal).
 */
export async function createSquarePhotoDataUrl(
  blob: Blob,
  size = 420
): Promise<string> {
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objUrl);
    const natW = img.naturalWidth || size;
    const natH = img.naturalHeight || size;
    const side = Math.max(1, Math.min(natW, natH));
    const sx = Math.round((natW - side) / 2);
    const sy = Math.round((natH - side) / 2);

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return await fileToDataUrl(blob);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.84);
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Re-encode oversized sticker or square photo data URLs into compact WebP/JPEG/PNG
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
    const isJpeg = url.startsWith("data:image/jpeg") || url.startsWith("data:image/jpg");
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
    if (isJpeg) {
      return canvas.toDataURL("image/jpeg", 0.8);
    }
    const webp = canvas.toDataURL("image/webp", 0.82);
    if (webp.startsWith("data:image/webp") && webp.length < url.length) {
      return webp;
    }
    return canvas.toDataURL("image/png");
  } catch {
    return url;
  }
}
