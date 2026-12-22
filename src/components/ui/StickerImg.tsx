"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export function isSquarePhoto(src: string): boolean {
  if (!src) return false;
  return (
    src.startsWith("/dishes/") ||
    /\.(jpe?g)(\?|$)/i.test(src) ||
    src.startsWith("data:image/jpeg") ||
    src.startsWith("data:image/jpg")
  );
}

interface StickerImgProps {
  src: string;
  alt: string;
  size?: number;
  className?: string;
  rotate?: number;
  animatePop?: boolean;
  onClick?: () => void;
}

export function StickerImg({
  src,
  alt,
  size = 84,
  className,
  rotate = 0,
  animatePop = false,
  onClick,
}: StickerImgProps) {
  const square = isSquarePhoto(src);
  const style = {
    width: size,
    height: size,
    transform: rotate ? `rotate(${rotate}deg)` : undefined,
  };

  const imgClass = square
    ? cn(
        "w-full h-full object-cover border-2 border-white shadow-[0_6px_16px_-6px_rgba(61,64,91,0.34),0_2px_4px_rgba(61,64,91,0.12)] sticker-cutout pointer-events-none bg-[#F7EFD9]",
        size <= 48 ? "rounded-xl" : "rounded-2xl"
      )
    : "w-full h-full object-contain sticker-cutout pointer-events-none";

  if (animatePop) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        initial={{ scale: 0.72, opacity: 0, rotate: rotate - 4 }}
        animate={{ scale: 1, opacity: 1, rotate }}
        whileTap={{ scale: 0.93 }}
        transition={{ type: "spring", stiffness: 360, damping: 22 }}
        style={{ width: size, height: size }}
        className={cn(
          "relative flex items-center justify-center shrink-0 rounded-2xl",
          onClick && "cursor-pointer",
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className={imgClass}
          draggable={false}
        />
      </motion.button>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={alt}
        style={style}
        className={cn(
          "relative flex items-center justify-center shrink-0 rounded-2xl cursor-pointer",
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          className={imgClass}
          draggable={false}
        />
      </button>
    );
  }

  return (
    <div
      style={style}
      className={cn(
        "relative flex items-center justify-center shrink-0",
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className={imgClass}
        draggable={false}
      />
    </div>
  );
}
