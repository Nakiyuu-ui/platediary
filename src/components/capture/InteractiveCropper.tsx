"use client";

import { useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import type { NormalizedRect } from "@/lib/stickerEngine";

interface InteractiveCropperProps {
  imageUrl: string;
  rects: NormalizedRect[];
  onChange: (rects: NormalizedRect[]) => void;
  addLabel: string;
  hintText: string;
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
    e.currentTarget.setPointerCapture(e.pointerId);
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
      next = clampRect({ ...orig, w: orig.w + dx, h: orig.h + dy });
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

  const addBox = () => {
    if (rects.length >= 4) return;
    const offset = rects.length * 0.06;
    onChange([
      ...rects,
      clampRect({ x: 0.25 + offset, y: 0.25 + offset, w: 0.34, h: 0.34 }),
    ]);
  };

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full aspect-square rounded-[24px] overflow-hidden shadow-md bg-[#3D405B]/10 select-none touch-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt="Crop food"
          draggable={false}
          className="w-full h-full object-cover pointer-events-none"
        />

        {/* Subtle dark scrim for clear crop contrast */}
        <div className="absolute inset-0 bg-[#3D405B]/20 pointer-events-none" />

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
            className="absolute rounded-[18px] border-[2.5px] border-[#FFFDF7] shadow-[0_0_0_2.5px_#E07A5F,0_10px_24px_rgba(61,64,91,0.38)] bg-transparent cursor-move touch-none"
          >
            {/* Number badge */}
            <span className="absolute -top-3 -left-2.5 w-6 h-6 rounded-full bg-[#E07A5F] text-[#FFFDF7] text-[11px] font-extrabold flex items-center justify-center border-2 border-[#FFFDF7] shadow">
              {i + 1}
            </span>

            {/* Remove box button */}
            {rects.length > 1 && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onChange(rects.filter((_, idx) => idx !== i))}
                aria-label={`Remove crop box ${i + 1}`}
                className="absolute -top-3 -right-2.5 w-6 h-6 rounded-full bg-[#3D405B] text-[#FFFDF7] flex items-center justify-center border-2 border-[#FFFDF7] shadow cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}

            {/* NW resize handle */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerDown(e, "nw", i)}
              aria-label="Resize top left"
              className="absolute -bottom-2.5 -left-2.5 w-5 h-5 rounded-full bg-[#F2CC8F] border-2 border-[#FFFDF7] shadow cursor-nwse-resize hidden"
            />

            {/* SE resize handle (big touch target for thumbs) */}
            <button
              type="button"
              onPointerDown={(e) => handlePointerDown(e, "se", i)}
              aria-label="Resize crop box"
              className="absolute -bottom-3 -right-3 w-7 h-7 rounded-full bg-[#E07A5F] border-[2.5px] border-[#FFFDF7] shadow-md flex items-center justify-center cursor-nwse-resize touch-none"
            >
              <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-[#FFFDF7]" />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-[11px] font-medium text-[#6D708A] leading-snug">
          {hintText}
        </p>
        {rects.length < 4 && (
          <button
            type="button"
            onClick={addBox}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F7EFD9] text-[#3D405B] text-[11px] font-extrabold border border-[#F2CC8F] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#E07A5F]" />
            {addLabel}
          </button>
        )}
      </div>
    </div>
  );
}
