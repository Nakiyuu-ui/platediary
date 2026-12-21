"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Download, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import type { ShareCardTarget } from "@/lib/types";
import { cn, formatFullDate, formatTime12h } from "@/lib/utils";

type CardTheme = "lavender" | "receipt" | "royal";
type Aspect = "4:5" | "9:16";

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function ShareCardModal({
  target,
  onClose,
}: {
  target: ShareCardTarget;
  onClose: () => void;
}) {
  const { moments, placeMap, companionMap, tr, showToast } = useDiary();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<CardTheme>("lavender");
  const [aspect, setAspect] = useState<Aspect>("4:5");
  const [rendering, setRendering] = useState(false);

  const resolveData = useCallback(() => {
    if (target.type === "stamp" && target.placeId) {
      const p = placeMap.get(target.placeId);
      const visits = moments.filter((m) => m.placeId === target.placeId);
      return {
        eyebrow: `${p?.countryCode ?? "MY"} · STAMP CARD`,
        title: p?.name ?? "Favorite Spot",
        subtitle: `${visits.length} visits · ${p?.address ?? ""}`,
        quote: visits[0]?.notes || "Every visit, postmarked.",
        stickers: visits.flatMap((v) => v.saves).slice(0, 4),
      };
    }
    if (target.type === "served" && target.servedPeriod) {
      const sub = moments.filter((m) => target.servedPeriod!.momentIds.includes(m.id));
      const saves = sub.flatMap((m) => m.saves);
      return {
        eyebrow: `${target.servedPeriod.subtitle} · SERVED`,
        title: `${target.servedPeriod.title} served.`,
        subtitle: `${saves.length} bites saved · ${sub.length} moments`,
        quote: "Your table, remembered.",
        stickers: saves.slice(0, 4),
      };
    }
    const m = moments.find((x) => x.id === target.momentId) ?? moments[0];
    const friends = m?.companionIds.map((id) => companionMap.get(id)?.name).filter(Boolean).join(", ");
    return {
      eyebrow: m ? `${formatFullDate(m.date)} · ${formatTime12h(m.time)}` : "PLATEDIARY",
      title: m?.placeName ?? "PlateDiary.",
      subtitle: friends ? `with ${friends}` : m?.placeAddress ?? "Everything worth a bite",
      quote: m?.notes || "Everything worth a bite.",
      stickers: m?.saves.slice(0, 4) ?? [],
    };
  }, [target, moments, placeMap, companionMap]);

  useEffect(() => {
    let active = true;
    const draw = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      setRendering(true);
      const data = resolveData();

      const W = 900;
      const H = aspect === "9:16" ? 1600 : 1125;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Background
      if (theme === "royal") {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#2D4BA6");
        g.addColorStop(1, "#142254");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } else if (theme === "receipt") {
        ctx.fillStyle = "#FAF6EE";
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "#DED5C1";
        ctx.lineWidth = 4;
        ctx.setLineDash([14, 10]);
        ctx.strokeRect(48, 48, W - 96, H - 96);
        ctx.setLineDash([]);
      } else {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, "#F5F3FF");
        g.addColorStop(1, "#E5EBFA");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(56, 72, W - 112, H - 144, 52);
        ctx.fill();
      }

      const ink = theme === "royal" ? "#FFFFFF" : theme === "receipt" ? "#2E2620" : "#17203A";
      const accent = theme === "royal" ? "#FFDFA3" : theme === "receipt" ? "#7A3E48" : "#2D4BA6";
      const muted = theme === "royal" ? "rgba(255,255,255,0.75)" : "#66708A";

      // Eyebrow
      ctx.fillStyle = accent;
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(data.eyebrow.toUpperCase(), W / 2, aspect === "9:16" ? 210 : 165);

      // Title
      ctx.fillStyle = ink;
      ctx.font = "800 58px system-ui, sans-serif";
      ctx.fillText(data.title.slice(0, 26), W / 2, aspect === "9:16" ? 290 : 240);

      // Subtitle
      ctx.fillStyle = muted;
      ctx.font = "600 28px system-ui, sans-serif";
      ctx.fillText(data.subtitle.slice(0, 42), W / 2, aspect === "9:16" ? 345 : 292);

      // Stickers collage tray
      const trayY = aspect === "9:16" ? 440 : 350;
      const trayH = aspect === "9:16" ? 720 : 480;
      if (theme === "lavender") {
        ctx.fillStyle = "#EFF1FA";
        ctx.beginPath();
        ctx.roundRect(108, trayY, W - 216, trayH, 40);
        ctx.fill();
      }

      const imgs = await Promise.all(data.stickers.map((s) => loadCanvasImage(s.imageUrl)));
      if (!active) return;

      const count = imgs.length;
      if (count > 0) {
        const cols = count === 1 ? 1 : 2;
        const rows = Math.ceil(count / cols);
        const cellW = (W - 260) / cols;
        const cellH = (trayH - 40) / rows;
        const stickerSize = Math.min(cellW * 0.82, cellH * 0.78, 250);

        imgs.forEach((img, idx) => {
          if (!img) return;
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const cx = 130 + c * cellW + cellW / 2;
          const cy = trayY + 20 + r * cellH + cellH / 2 - 14;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((idx % 2 === 0 ? -4 : 4) * (Math.PI / 180));
          ctx.drawImage(img, -stickerSize / 2, -stickerSize / 2, stickerSize, stickerSize);
          ctx.restore();

          ctx.fillStyle = theme === "royal" ? "#FFFFFF" : "#3A4563";
          ctx.font = "italic 600 26px system-ui, sans-serif";
          ctx.fillText(
            data.stickers[idx].label.slice(0, 18),
            cx,
            cy + stickerSize / 2 + 22
          );
        });
      }

      // Quote
      ctx.fillStyle = ink;
      ctx.font = "italic 600 32px system-ui, sans-serif";
      ctx.fillText(`"${data.quote.slice(0, 44)}"`, W / 2, trayY + trayH + 86);

      // Footer Brand
      ctx.fillStyle = accent;
      ctx.font = "800 34px system-ui, sans-serif";
      ctx.fillText("PlateDiary.", W / 2, H - (aspect === "9:16" ? 165 : 132));
      ctx.fillStyle = muted;
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.fillText("Everything worth a bite", W / 2, H - (aspect === "9:16" ? 130 : 98));

      setRendering(false);
    };
    draw();
    return () => {
      active = false;
    };
  }, [theme, aspect, resolveData]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `platediary-card-${theme}.png`;
    a.click();
    showToast("Share card downloaded!");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#17203A]/55 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        className="w-full max-w-[396px] max-h-[92dvh] overflow-y-auto bg-white rounded-[28px] p-4 shadow-2xl space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-[#17203A]">{tr("shareCard")}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F1F3FB] flex items-center justify-center text-[#66708A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden bg-[#ECEFFD] flex items-center justify-center p-2">
          <canvas
            ref={canvasRef}
            className={cn(
              "rounded-xl shadow-md max-h-[380px] w-auto object-contain",
              rendering && "opacity-60"
            )}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1 bg-[#F1F3FB] p-1 rounded-full">
            {(["lavender", "receipt", "royal"] as CardTheme[]).map((th) => (
              <button
                key={th}
                type="button"
                onClick={() => setTheme(th)}
                className={cn(
                  "px-3 py-1 rounded-full text-[11px] font-bold capitalize cursor-pointer",
                  theme === th ? "bg-white text-[#2D4BA6] shadow-sm" : "text-[#66708A]"
                )}
              >
                {th}
              </button>
            ))}
          </div>
          <div className="flex gap-1 bg-[#F1F3FB] p-1 rounded-full">
            {(["4:5", "9:16"] as Aspect[]).map((asp) => (
              <button
                key={asp}
                type="button"
                onClick={() => setAspect(asp)}
                className={cn(
                  "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer",
                  aspect === asp ? "bg-white text-[#2D4BA6] shadow-sm" : "text-[#66708A]"
                )}
              >
                {asp}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          className="w-full py-3 rounded-full bg-[#2D4BA6] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {tr("downloadPng")}
        </button>
      </motion.div>
    </motion.div>
  );
}
