"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Download, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import type { ShareCardTarget } from "@/lib/types";
import { cn, formatFullDate, formatTime12h } from "@/lib/utils";
import { formatKcal, sumMomentCalories } from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { isSquarePhoto } from "@/components/ui/StickerImg";

type CardTheme = "eggshell" | "receipt" | "indigo";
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
  const { moments, placeMap, companionMap, lang, tr, showToast } = useDiary();
  const calorieOn = useCalorieTracking();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [theme, setTheme] = useState<CardTheme>("eggshell");
  const [aspect, setAspect] = useState<Aspect>("4:5");
  const [rendering, setRendering] = useState(false);

  const resolveData = useCallback(() => {
    if (target.type === "stamp" && target.placeId) {
      const p = placeMap.get(target.placeId);
      const visits = moments.filter((m) => m.placeId === target.placeId);
      return {
        eyebrow: `${p?.countryCode ?? "MY"} · COP PORT`,
        title: p?.name ?? "Port Kome",
        subtitle: `${visits.length} singgah · ${p?.address ?? ""}`,
        quote: visits[0]?.notes || "Tiap kali singgah, kome cop tarikh.",
        stickers: visits.flatMap((v) => v.saves).slice(0, 4),
      };
    }
    if (target.type === "served" && target.servedPeriod) {
      const sub = moments.filter((m) => target.servedPeriod!.momentIds.includes(m.id));
      const saves = sub.flatMap((m) => m.saves);
      return {
        eyebrow: `${target.servedPeriod.subtitle} · DAH HIDANG`,
        title: `${target.servedPeriod.title} dah hidang.`,
        subtitle: `${saves.length} gambo · ${sub.length} lepak`,
        quote: "Meja mike, semua teman ingatkan.",
        stickers: saves.slice(0, 4),
      };
    }
    const m = moments.find((x) => x.id === target.momentId) ?? moments[0];
    const friends = m?.companionIds.map((id) => companionMap.get(id)?.name).filter(Boolean).join(", ");
    const mealKcal = calorieOn && m ? sumMomentCalories(m) : 0;
    const baseSub = friends ? `ngan ${friends}` : m?.placeAddress ?? "Semua sedap kome!";
    return {
      eyebrow: m ? `${formatFullDate(m.date, lang)} · ${formatTime12h(m.time)}` : "MAKANPADIA.",
      title: m?.placeName ?? "MakanPaDia.",
      subtitle: mealKcal > 0 ? `${baseSub} · ${formatKcal(mealKcal)}` : baseSub,
      quote: m?.notes || "Semua sedap kome, rugi tak simpan!",
      stickers: m?.saves.slice(0, 4) ?? [],
    };
  }, [target, moments, placeMap, companionMap, lang, calorieOn]);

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

      if (theme === "indigo") {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, "#3D405B");
        g.addColorStop(1, "#26283B");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } else if (theme === "receipt") {
        ctx.fillStyle = "#FAF4E4";
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "#E07A5F";
        ctx.lineWidth = 4;
        ctx.setLineDash([14, 10]);
        ctx.strokeRect(48, 48, W - 96, H - 96);
        ctx.setLineDash([]);
      } else {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, "#F4F1DE");
        g.addColorStop(1, "#F2CC8F");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = "#FFFDF7";
        ctx.beginPath();
        ctx.roundRect(56, 72, W - 112, H - 144, 52);
        ctx.fill();
      }

      const ink = theme === "indigo" ? "#F4F1DE" : "#3D405B";
      const accent = theme === "indigo" ? "#F2CC8F" : "#E07A5F";
      const muted = theme === "indigo" ? "rgba(244,241,222,0.75)" : "#6D708A";

      ctx.fillStyle = accent;
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(data.eyebrow.toUpperCase(), W / 2, aspect === "9:16" ? 210 : 165);

      ctx.fillStyle = ink;
      ctx.font = "800 56px system-ui, sans-serif";
      ctx.fillText(data.title.slice(0, 26), W / 2, aspect === "9:16" ? 290 : 240);

      ctx.fillStyle = muted;
      ctx.font = "600 28px system-ui, sans-serif";
      ctx.fillText(data.subtitle.slice(0, 46), W / 2, aspect === "9:16" ? 345 : 292);

      const trayY = aspect === "9:16" ? 440 : 350;
      const trayH = aspect === "9:16" ? 720 : 480;
      if (theme === "eggshell") {
        ctx.fillStyle = "#F7EFD9";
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
        const stickerSize = Math.min(cellW * 0.84, cellH * 0.8, 260);

        imgs.forEach((img, idx) => {
          if (!img) return;
          const s = data.stickers[idx];
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const cx = 130 + c * cellW + cellW / 2;
          const cy = trayY + 20 + r * cellH + cellH / 2 - 14;
          const sq = isSquarePhoto(s.imageUrl);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((idx % 2 === 0 ? -4 : 4) * (Math.PI / 180));
          if (sq) {
            const half = stickerSize / 2;
            const pad = 10;
            ctx.fillStyle = "#FFFFFF";
            ctx.shadowColor = "rgba(61,64,91,0.22)";
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 8;
            ctx.beginPath();
            ctx.roundRect(-half - pad, -half - pad, stickerSize + pad * 2, stickerSize + pad * 2, 26);
            ctx.fill();
            ctx.shadowColor = "transparent";
            ctx.beginPath();
            ctx.roundRect(-half, -half, stickerSize, stickerSize, 20);
            ctx.clip();
            const natW = img.naturalWidth || 1;
            const natH = img.naturalHeight || 1;
            const side = Math.min(natW, natH);
            ctx.drawImage(
              img,
              (natW - side) / 2,
              (natH - side) / 2,
              side,
              side,
              -half,
              -half,
              stickerSize,
              stickerSize
            );
          } else {
            ctx.drawImage(img, -stickerSize / 2, -stickerSize / 2, stickerSize, stickerSize);
          }
          ctx.restore();

          ctx.fillStyle = theme === "indigo" ? "#F4F1DE" : "#3D405B";
          ctx.font = "italic 600 26px system-ui, sans-serif";
          ctx.fillText(
            s.label.slice(0, 18),
            cx,
            cy + stickerSize / 2 + (sq ? 34 : 22)
          );
        });
      }

      ctx.fillStyle = ink;
      ctx.font = "italic 600 32px system-ui, sans-serif";
      ctx.fillText(`"${data.quote.slice(0, 44)}"`, W / 2, trayY + trayH + 86);

      ctx.fillStyle = accent;
      ctx.font = "800 36px system-ui, sans-serif";
      ctx.fillText("MakanPaDia.", W / 2, H - (aspect === "9:16" ? 165 : 132));
      ctx.fillStyle = muted;
      ctx.font = "600 20px system-ui, sans-serif";
      ctx.fillText("Semua sedap kome, rugi tak simpan!", W / 2, H - (aspect === "9:16" ? 130 : 98));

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
    a.download = `makanpadia-${theme}.png`;
    a.click();
    showToast("Kad kongsi dah siap dimuat turun!");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#3D405B]/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        className="w-full max-w-[396px] max-h-[92dvh] overflow-y-auto bg-[#FFFDF7] rounded-[28px] p-4 shadow-2xl space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-[#3D405B]">{tr("shareCard")}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("close")}
            className="w-8 h-8 rounded-full bg-[#F4F1DE] flex items-center justify-center text-[#575A76] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl overflow-hidden bg-[#F7EFD9] flex items-center justify-center p-2">
          <canvas
            ref={canvasRef}
            className={cn(
              "rounded-xl shadow-md max-h-[380px] w-auto object-contain",
              rendering && "opacity-60"
            )}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1 bg-[#F4F1DE] p-1 rounded-full">
            {(["eggshell", "receipt", "indigo"] as CardTheme[]).map((th) => (
              <button
                key={th}
                type="button"
                onClick={() => setTheme(th)}
                className={cn(
                  "px-3 py-1 rounded-full text-[11px] font-bold capitalize cursor-pointer",
                  theme === th ? "bg-[#E07A5F] text-white shadow-sm" : "text-[#6D708A]"
                )}
              >
                {th === "eggshell" ? "Cream" : th === "receipt" ? "Resit" : "Indigo"}
              </button>
            ))}
          </div>
          <div className="flex gap-1 bg-[#F4F1DE] p-1 rounded-full">
            {(["4:5", "9:16"] as Aspect[]).map((asp) => (
              <button
                key={asp}
                type="button"
                onClick={() => setAspect(asp)}
                className={cn(
                  "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer",
                  aspect === asp ? "bg-[#3D405B] text-white shadow-sm" : "text-[#6D708A]"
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
          className="w-full py-3 rounded-full bg-[#E07A5F] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {tr("downloadPng")}
        </button>
      </motion.div>
    </motion.div>
  );
}
