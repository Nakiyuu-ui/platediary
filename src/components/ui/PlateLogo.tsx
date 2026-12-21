"use client";

import { cn } from "@/lib/utils";

interface PlateLogoProps {
  size?: number;
  className?: string;
}

export function PlateLogo({ size = 38, className }: PlateLogoProps) {
  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        "rounded-full bg-[#E07A5F] flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(224,122,95,0.52)] shrink-0",
        className
      )}
    >
      <svg
        width={size * 0.62}
        height={size * 0.62}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="12" cy="12" r="9.5" stroke="#F4F1DE" strokeWidth="1.9" />
        <circle cx="12" cy="12" r="6.2" fill="#F4F1DE" />
        <path
          d="M9.6 8.6V15.4M8.5 8.6V11.2C8.5 11.7 8.9 12.1 9.6 12.1C10.3 12.1 10.7 11.7 10.7 11.2V8.6"
          stroke="#3D405B"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <path
          d="M14.4 8.6V15.4M14.4 8.6C15.3 8.6 15.7 9.6 15.7 10.6C15.7 11.5 15.2 12.1 14.4 12.1"
          stroke="#3D405B"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
