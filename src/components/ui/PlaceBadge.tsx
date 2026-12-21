"use client";

import { cn } from "@/lib/utils";

interface PlaceBadgeProps {
  initials: string;
  color: string;
  size?: number;
  className?: string;
}

export function PlaceBadge({
  initials,
  color,
  size = 28,
  className,
}: PlaceBadgeProps) {
  return (
    <span
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        fontSize: Math.max(9, Math.round(size * 0.36)),
      }}
      className={cn(
        "inline-flex items-center justify-center rounded-[8px] text-white font-extrabold tracking-tight shrink-0 shadow-sm",
        className
      )}
    >
      {initials.slice(0, 2).toUpperCase()}
    </span>
  );
}
