"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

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
  const style = {
    width: size,
    height: size,
    transform: rotate ? `rotate(${rotate}deg)` : undefined,
  };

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
          className="w-full h-full object-contain sticker-cutout pointer-events-none"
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
          className="w-full h-full object-contain sticker-cutout pointer-events-none"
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
        className="w-full h-full object-contain sticker-cutout pointer-events-none"
        draggable={false}
      />
    </div>
  );
}
