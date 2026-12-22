"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Eraser, Paintbrush, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { triggerFeedback } from "@/lib/haptics";
import { rebuildStickerFromCanvas } from "@/lib/stickerEngine";

interface TouchupCanvasModalProps {
  cleanedCutoutUrl: string;
  sourceCropUrl: string;
  onApply: (newStickerUrl: string, newCleanedUrl: string) => void;
  onClose: () => void;
  labels: {
    title: string;
    erase: string;
    restore: string;
    undo: string;
    done: string;
  };
}

export function TouchupCanvasModal({
  cleanedCutoutUrl,
  sourceCropUrl,
  onApply,
  onClose,
  labels,
}: TouchupCanvasModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);
  const historyRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);

  const [tool, setTool] = useState<"erase" | "restore">("erase");
  const [brushSize, setBrushSize] = useState(24);
  const [canUndo, setCanUndo] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const cutImg = new Image();
      cutImg.crossOrigin = "anonymous";
      cutImg.src = cleanedCutoutUrl;

      const srcImg = new Image();
      srcImg.crossOrigin = "anonymous";
      srcImg.src = sourceCropUrl;

      await Promise.all([
        new Promise((r) => {
          cutImg.onload = r;
          cutImg.onerror = r;
        }),
        new Promise((r) => {
          srcImg.onload = r;
          srcImg.onerror = r;
        }),
      ]);

      if (!active || !canvasRef.current) return;
      sourceImgRef.current = srcImg;

      const canvas = canvasRef.current;
      const side = 360;
      canvas.width = side;
      canvas.height = side;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, side, side);
      const scale = Math.min(
        (side - 28) / Math.max(1, cutImg.naturalWidth),
        (side - 28) / Math.max(1, cutImg.naturalHeight)
      );
      const dw = cutImg.naturalWidth * scale;
      const dh = cutImg.naturalHeight * scale;
      ctx.drawImage(cutImg, (side - dw) / 2, (side - dh) / 2, dw, dh);
      historyRef.current = [ctx.getImageData(0, 0, side, side)];
      setCanUndo(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [cleanedCutoutUrl, sourceCropUrl]);

  const paintAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (tool === "erase") {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (sourceImgRef.current && sourceImgRef.current.naturalWidth > 0) {
      // Restore soft circle from original crop photo centered on canvas
      const src = sourceImgRef.current;
      const side = canvas.width;
      const scale = Math.min(
        (side - 28) / src.naturalWidth,
        (side - 28) / src.naturalHeight
      );
      const dw = src.naturalWidth * scale;
      const dh = src.naturalHeight * scale;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(src, (side - dw) / 2, (side - dh) / 2, dw, dh);
      ctx.restore();
    }
  };

  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      historyRef.current = [...historyRef.current.slice(-10), ctx.getImageData(0, 0, canvas.width, canvas.height)];
      setCanUndo(true);
    }
    drawingRef.current = true;
    paintAt(e.clientX, e.clientY);
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drawingRef.current) return;
    paintAt(e.clientX, e.clientY);
  };

  const onUp = () => {
    drawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || historyRef.current.length <= 1) return;
    const prev = historyRef.current.pop();
    if (prev) ctx.putImageData(prev, 0, 0);
    setCanUndo(historyRef.current.length > 1);
  };

  const handleDone = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const newCleaned = canvas.toDataURL("image/png");
    const newSticker = rebuildStickerFromCanvas(canvas, 11, 384);
    triggerFeedback("success");
    onApply(newSticker, newCleaned);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[70] bg-[#3D405B]/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        className="w-full max-w-[396px] bg-[#FFFDF7] rounded-[28px] p-4 shadow-2xl space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-[#3D405B]">{labels.title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close touch-up editor"
            className="w-8 h-8 rounded-full bg-[#F4F1DE] flex items-center justify-center text-[#3D405B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="pd-checkerboard rounded-[22px] overflow-hidden border border-[#E6DFC5] flex items-center justify-center touch-none">
          <canvas
            ref={canvasRef}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className="w-full aspect-square cursor-crosshair touch-none"
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex bg-[#F4F1DE] p-1 rounded-full gap-1">
            <button
              type="button"
              onClick={() => setTool("erase")}
              className={cn(
                "px-3 py-1.5 rounded-full text-[11.5px] font-bold flex items-center gap-1 cursor-pointer",
                tool === "erase" ? "bg-[#E07A5F] text-white" : "text-[#3D405B]"
              )}
            >
              <Eraser className="w-3.5 h-3.5" />
              {labels.erase}
            </button>
            <button
              type="button"
              onClick={() => setTool("restore")}
              className={cn(
                "px-3 py-1.5 rounded-full text-[11.5px] font-bold flex items-center gap-1 cursor-pointer",
                tool === "restore" ? "bg-[#3F735B] text-white" : "text-[#3D405B]"
              )}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              {labels.restore}
            </button>
          </div>

          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            className="px-3 py-1.5 rounded-full bg-[#F4F1DE] text-[#3D405B] text-[11.5px] font-bold inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            {labels.undo}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 px-1">
          <span className="text-[11px] font-bold text-[#6D708A]">Saiz berus</span>
          <div className="flex items-center gap-2">
            {[14, 24, 38].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setBrushSize(sz)}
                className={cn(
                  "rounded-full border-2 flex items-center justify-center cursor-pointer",
                  brushSize === sz ? "border-[#E07A5F] bg-[#FDECE6]" : "border-[#D8D1B8] bg-[#FFFDF7]"
                )}
                style={{ width: 32, height: 32 }}
              >
                <span
                  className="rounded-full bg-[#3D405B]"
                  style={{ width: Math.round(sz * 0.45), height: Math.round(sz * 0.45) }}
                />
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDone}
          className="w-full py-3 rounded-full bg-[#E07A5F] text-white text-[13.5px] font-extrabold shadow-md cursor-pointer"
        >
          {labels.done}
        </button>
      </motion.div>
    </motion.div>
  );
}
