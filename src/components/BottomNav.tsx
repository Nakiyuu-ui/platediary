"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Camera, Grid2x2, Stamp, User, UtensilsCrossed } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();
  const { tr, openCapture } = useDiary();

  const leftItems = [
    {
      href: "/",
      label: tr("navTable"),
      icon: UtensilsCrossed,
      active: pathname === "/" || pathname.startsWith("/companions"),
    },
    {
      href: "/stamps",
      label: tr("navStamps"),
      icon: Stamp,
      active: pathname.startsWith("/stamps"),
    },
  ];

  const rightItems = [
    {
      href: "/tools",
      label: tr("navTools"),
      icon: Grid2x2,
      active: pathname.startsWith("/tools"),
    },
    {
      href: "/you",
      label: tr("navYou"),
      icon: User,
      active: pathname.startsWith("/you"),
    },
  ];

  const renderLink = (item: (typeof leftItems)[number]) => {
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        data-haptic="light"
        className={cn(
          "relative flex-1 flex flex-col items-center justify-center py-2 px-1 rounded-full transition-colors min-w-0",
          item.active ? "text-[#A8452D]" : "text-[#575A76] hover:text-[#3D405B]"
        )}
      >
        {item.active && (
          <motion.span
            layoutId="pd-bottom-nav-pill"
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute inset-0 bg-[#FDECE6] rounded-full -z-10"
          />
        )}
        <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={item.active ? 2.4 : 1.9} />
        <span
          className={cn(
            "text-[10px] mt-0.5 leading-none whitespace-nowrap",
            item.active ? "font-bold" : "font-medium"
          )}
        >
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-full max-w-[430px] px-3.5 pointer-events-none">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto flex items-center justify-between gap-1 bg-[#FFFDF7]/95 backdrop-blur-xl rounded-[28px] px-2 py-1.5 shadow-[0_12px_34px_-10px_rgba(61,64,91,0.28),0_2px_8px_rgba(61,64,91,0.08)] border border-white/85"
      >
        <div className="flex-1 flex items-center gap-0.5 min-w-0">
          {leftItems.map(renderLink)}
        </div>

        <motion.button
          type="button"
          id="fab-capture-button"
          data-haptic="medium"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => openCapture()}
          aria-label="Tangkap gambo makan"
          className="relative -mt-7 mb-0.5 mx-1 w-[68px] h-[68px] rounded-full bg-[#B85037] text-white flex items-center justify-center shrink-0 shadow-[0_14px_28px_-6px_rgba(184,80,55,0.58),0_4px_12px_rgba(61,64,91,0.2)] border-[3.5px] border-[#FFFDF7] cursor-pointer"
        >
          <Camera className="w-8 h-8" strokeWidth={2.2} />
        </motion.button>

        <div className="flex-1 flex items-center gap-0.5 min-w-0">
          {rightItems.map(renderLink)}
        </div>
      </nav>
    </div>
  );
}
