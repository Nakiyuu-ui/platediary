"use client";

import { useRef, useState } from "react";
import { Focus, Maximize2, Plus, X } from "lucide-react";
import { triggerFeedback } from "@/lib/haptics";
import type { NormalizedRect } from "@/lib/stickerEngine";
import { cn } from "@/lib/utils";

const PRESET_CENTER: NormalizedRect = { x: 0.12, y: 0.12, w: 0.76, h: 0.76 };
const PRESET_FULL: NormalizedRect = { x: 0.02, y: 0.02, w: 0.96, h: 0.96 };

interface InteractiveCropperProps {
  imageUrl: string;
  rects: NormalizedRect[];
  onChange: (rects: NormalizedRect[]) => void;
  addLabel: string;
  hintText: string;
  centerLabel?: string;
  fullLabel?: string;
}

type DragState =
  | {
      type: "move" | "se" | "nw";
      index: number;
      startX: number;
      startY: number;
      orig: NormalizedRect;
    }
  | null;

export function InteractiveCropper({
  imageUrl,
  rects,
  onChange,
  addLabel,
  hintText,
  centerLabel = "Tengah",
  fullLabel = "Penuh",
}: InteractiveCropperProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<DragState>(null);

  const clampRect = (r: NormalizedRect): NormalizedRect => {
    const minSize = 0.14;
    const w = Math.max(minSize, Math.min(1, r.w));
    const h = Math.max(minSize, Math.min(1, r.h));
    const x = Math.max(0, Math.min(1 - w, r.x));
    const y = Math.max(0, Math.min(1 - h, r.y));
    return { x, y, w, h };
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    type: "move" | "se" | "nw",
    index: number
  ) => {
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without an active pointer
    }
    setDrag({
      type,
      index,
      startX: e.clientX,
      startY: e.clientY,
      orig: rects[index],
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drag || !containerRef.current) return;
    const bounds = containerRef.current.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dx = (e.clientX - drag.startX) / bounds.width;
    const dy = (e.clientY - drag.startY) / bounds.height;

    const orig = drag.orig;
    let next: NormalizedRect = orig;
    if (drag.type === "move") {
      next = clampRect({ ...orig, x: orig.x + dx, y: orig.y + dy });
    } else if (drag.type === "se") {
      next = clampRect({
        ...orig,
        w: Math.max(0.14, Math.min(1 - orig.x, orig.w + dx)),
        h: Math.max(0.14, Math.min(1 - orig.y, orig.h + dy)),
      });
    } else {
      const nx = Math.max(0, Math.min(orig.x + orig.w - 0.14, orig.x + dx));
      const ny = Math.max(0, Math.min(orig.y + orig.h - 0.14, orig.y + dy));
      next = clampRect({
        x: nx,
        y: ny,
        w: orig.w - (nx - orig.x),
        h: orig.h - (ny - orig.y),
      });
    }

    onChange(rects.map((r, i) => (i === drag.index ? next : r)));
  };

  const handlePointerUp = () => {
    setDrag(null);
  };

  const isPresetActive = (target: NormalizedRect) => {
    if (rects.length !== 1) return false;
    const r = rects[0];
    return (
      Math.abs(r.x - target.x) < 0.015 &&
      Math.abs(r.y - target.y) < 0.015 &&
      Math.abs(r.w - target.w) < 0.015 &&
      Math.abs(r.h - target.h) < 0.015
    );
  };

  const applyPreset = (preset: NormalizedRect) => {
    triggerFeedback("light");
    onChange([{ ...preset }]);
  };

  const addBox = () => {
    if (rects.length >= 4) return;
    triggerFeedback("light");
    const offset = rects.length * 0.06;
    onChange([
      ...rects,
      clampRect({ x: 0.25 + offset, y: 0.25 + offset, w: 0.34, h: 0.34 }),
    ]);
  };

  const removeBox = (index: number) => {
    triggerFeedback("light");
    onChange(rects.filter((_, idx) => idx !== index));
  };

  const centerActive = isPresetActive(PRESET_CENTER);
  const fullActive = isPresetActive(PRESET_FULL);

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative my-1 w-full aspect-square rounded-[24px] shadow-md bg-[#3D405B]/10 select-none touch-none"
      >
        <div className="absolute inset-0 rounded-[24px] overflow-hidden pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="Crop food"
            draggable={false}
            className="w-full h-full object-cover"
          />

          {/* Subtle dark scrim for clear crop contrast */}
          <div className="absolute inset-0 bg-[#3D405B]/20" />
        </div>

        {rects.map((rect, i) => (
          <div
            key={i}
            onPointerDown={(e) => handlePointerDown(e, "move", i)}
            style={{
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.w * 100}%`,
              height: `${rect.h * 100}%`,
            }}
            className="absolute rounded-[18px] border-[2.5px] border-[#FFFDF7] shadow-[0_0_0_2.5px_#E07A5F,0_10px_24px_rgba(61,64,91,0.34)] bg-transparent cursor-move touch-none"
          >
            {/* NW resize handle (visible thumb-friendly target) */}
            <button
              type="button"
              data-haptic="light"
              onPointerDown={(e) => handlePointerDown(e, "nw", i)}
              aria-label={`Resize top left crop box ${i + 1}`}
              className="absolute -top-3 -left-3 w-7 h-7 rounded-full bg-[#E07A5F] border-[2.5px] border-[#FFFDF7] shadow-md flex items-center justify-center cursor-nwse-resize touch-none"
            >
              <span className="w-2.5 h-2.5 border-l-2 border-t-2 border-[#FFFDF7]" />
            </button>

            {/* Remove box button */}
            {rects.length > 1 && (
              <button
                type="button"
                data-haptic="none"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => removeBox(i)}
                aria-label={`Remove crop box ${i + 1}`}
                className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-[#3D405B] text-[#FFFDF7] flex items-center justify-center border-2 border-[#FFFDF7] shadow cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}

            {/* Number badge at bottom-left so it never collides with NW/SE handles */}
            <span className="absolute -bottom-2.5 -left-2.5 w-6 h-6 rounded-full bg-[#3D405B] text-[#FFFDF7] text-[10.5px] font-extrabold flex items-center justify-center border-2 border-[#FFFDF7] shadow pointer-events-none">
              {i + 1}
            </span>

            {/* SE resize handle (big touch target for thumbs) */}
            <button
              type="button"
              data-haptic="light"
              onPointerDown={(e) => handlePointerDown(e, "se", i)}
              aria-label={`Resize bottom right crop box ${i + 1}`}
              className="absolute -bottom-3 -right-3 w-7 h-7 rounded-full bg-[#E07A5F] border-[2.5px] border-[#FFFDF7] shadow-md flex items-center justify-center cursor-nwse-resize touch-none"
            >
              <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-[#FFFDF7]" />
            </button>
          </div>
        ))}
      </div>

      {/* 1-tap quick presets + Add dish */}
      <div className="flex items-center justify-between gap-1.5 pt-0.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-haptic="none"
            onClick={() => applyPreset(PRESET_CENTER)}
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold border transition-colors cursor-pointer",
              centerActive
                ? "bg-[#3D405B] text-[#FFFDF7] border-[#3D405B] shadow-sm"
                : "bg-[#FFFDF7] text-[#3D405B] border-[#E6DFC5] hover:bg-[#F7EFD9]"
            )}
          >
            <Focus className="w-3 h-3" />
            {centerLabel}
          </button>
          <button
            type="button"
            data-haptic="none"
            onClick={() => applyPreset(PRESET_FULL)}
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-extrabold border transition-colors cursor-pointer",
              fullActive
                ? "bg-[#3D405B] text-[#FFFDF7] border-[#3D405B] shadow-sm"
                : "bg-[#FFFDF7] text-[#3D405B] border-[#E6DFC5] hover:bg-[#F7EFD9]"
            )}
          >
            <Maximize2 className="w-3 h-3" />
            {fullLabel}
          </button>
        </div>

        {rects.length < 4 && (
          <button
            type="button"
            data-haptic="none"
            onClick={addBox}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F7EFD9] text-[#3D405B] text-[11px] font-extrabold border border-[#F2CC8F] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#E07A5F]" />
            {addLabel}
          </button>
        )}
      </div>

      <p className="text-[11px] font-medium text-[#6D708A] leading-snug px-0.5">
        {hintText}
      </p>
    </div>
  );
}
