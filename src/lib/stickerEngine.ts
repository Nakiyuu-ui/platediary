export interface StickerOptions {
  mode: "ai" | "fast";
  borderPx?: number;
  onProgress?: (label: string, ratio: number) => void;
}

export interface StickerResult {
  dataUrl: string;
  usedFallback: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function applyDieCutBorder(
  img: HTMLImageElement,
  borderPx = 11,
  maxSize = 420
): string {
  const scale = Math.min(1, (maxSize - borderPx * 4) / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 300) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 300) * scale));
  const pad = borderPx * 2 + 12;

  const cw = w + pad * 2;
  const ch = h + pad * 2;

  const silhouette = document.createElement("canvas");
  silhouette.width = w;
  silhouette.height = h;
  const sCtx = silhouette.getContext("2d");
  if (!sCtx) throw new Error("Canvas unsupported");
  sCtx.drawImage(img, 0, 0, w, h);
  sCtx.globalCompositeOperation = "source-in";
  sCtx.fillStyle = "#FFFFFF";
  sCtx.fillRect(0, 0, w, h);

  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");

  // Paint white silhouette radially for smooth die-cut border
  ctx.save();
  ctx.shadowColor = "rgba(45, 75, 166, 0.22)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 5;
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const dx = Math.cos(angle) * borderPx;
    const dy = Math.sin(angle) * borderPx;
    ctx.drawImage(silhouette, pad + dx, pad + dy);
  }
  ctx.restore();

  // Second crisp white pass without shadows so outline is solid pure white
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const dx = Math.cos(angle) * borderPx;
    const dy = Math.sin(angle) * borderPx;
    ctx.drawImage(silhouette, pad + dx, pad + dy);
  }

  // Original cutout centered cleanly inside border
  ctx.drawImage(img, pad, pad, w, h);

  return canvas.toDataURL("image/png");
}

function makeFastRoundedSticker(img: HTMLImageElement, maxSize = 420): string {
  const natW = img.naturalWidth || 300;
  const natH = img.naturalHeight || 300;
  const side = Math.min(natW, natH);
  const sx = (natW - side) / 2;
  const sy = (natH - side) / 2;

  const targetInner = maxSize - 56;
  const border = 11;
  const canvas = document.createElement("canvas");
  canvas.width = maxSize;
  canvas.height = maxSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");

  const cx = maxSize / 2;
  const cy = maxSize / 2 - 2;
  const outerR = targetInner / 2 + border;
  const innerR = targetInner / 2;

  // Soft shadow + white circular/squircle die-cut backing
  ctx.save();
  ctx.shadowColor = "rgba(45, 75, 166, 0.2)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(cx - outerR, cy - outerR, outerR * 2, outerR * 2, outerR * 0.62);
  ctx.fill();
  ctx.restore();

  // Clipped food photo inside
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2, innerR * 0.58);
  ctx.clip();
  ctx.drawImage(img, sx, sy, side, side, cx - innerR, cy - innerR, innerR * 2, innerR * 2);
  ctx.restore();

  return canvas.toDataURL("image/png");
}

export async function createStickerFromBlob(
  blob: Blob,
  options: StickerOptions
): Promise<StickerResult> {
  if (options.mode === "ai") {
    try {
      options.onProgress?.("Loading AI cutout...", 0.15);
      const { removeBackground } = await import("@imgly/background-removal");
      const cutoutBlob = await removeBackground(blob, {
        progress: (_key: string, current: number, total: number) => {
          if (total > 0) {
            options.onProgress?.("Lifting dish...", 0.2 + (current / total) * 0.65);
          }
        },
      });
      const objUrl = URL.createObjectURL(cutoutBlob);
      try {
        const img = await loadImage(objUrl);
        options.onProgress?.("Adding white sticker border...", 0.92);
        const dataUrl = applyDieCutBorder(img, options.borderPx ?? 11);
        return { dataUrl, usedFallback: false };
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    } catch {
      // Graceful fallback to instant die-cut sticker if WASM/network unavailable
      const objUrl = URL.createObjectURL(blob);
      try {
        const img = await loadImage(objUrl);
        return { dataUrl: makeFastRoundedSticker(img), usedFallback: true };
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }
  }

  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImage(objUrl);
    return { dataUrl: makeFastRoundedSticker(img), usedFallback: false };
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

export interface NormalizedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export async function cropImageRegion(
  imageSrc: string,
  rect: NormalizedRect
): Promise<Blob> {
  const img = await loadImage(imageSrc);
  const sx = Math.max(0, Math.round(rect.x * img.naturalWidth));
  const sy = Math.max(0, Math.round(rect.y * img.naturalHeight));
  const sw = Math.max(10, Math.round(rect.w * img.naturalWidth));
  const sh = Math.max(10, Math.round(rect.h * img.naturalHeight));

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not crop image"))),
      "image/jpeg",
      0.92
    );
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
