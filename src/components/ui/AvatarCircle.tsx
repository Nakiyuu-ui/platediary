"use client";

import type { Companion } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AvatarCircleProps {
  companion?: Pick<Companion, "name" | "initials" | "color" | "avatarUrl">;
  size?: number;
  className?: string;
  ring?: boolean;
}

export function AvatarCircle({
  companion,
  size = 40,
  className,
  ring = false,
}: AvatarCircleProps) {
  const name = companion?.name ?? "?";
  const initials = companion?.initials ?? name.slice(0, 1).toUpperCase();
  const color = companion?.color ?? "#2D4BA6";

  return (
    <div
      style={{ width: size, height: size, backgroundColor: companion?.avatarUrl ? "#E8EEFC" : color }}
      className={cn(
        "rounded-full flex items-center justify-center overflow-hidden shrink-0 text-white font-bold select-none",
        ring && "ring-[3px] ring-white shadow-md",
        className
      )}
      title={name}
    >
      {companion?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={companion.avatarUrl}
          alt={name}
          className="w-full h-full object-cover"
        />
      ) : (
        <span style={{ fontSize: Math.max(10, Math.round(size * 0.42)) }}>
          {initials}
        </span>
      )}
    </div>
  );
}
