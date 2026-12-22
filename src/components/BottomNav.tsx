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

  const items = [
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

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-full max-w-[430px] px-4 pointer-events-none">
      <div className="flex items-center gap-2.5 justify-between pointer-events-auto">
        <nav
          aria-label="Primary navigation"
          className="flex-1 flex items-center justify-between bg-[#FFFDF7]/92 backdrop-blur-xl rounded-full p-1.5 shadow-[0_12px_34px_-10px_rgba(61,64,91,0.28),0_2px_8px_rgba(61,64,91,0.08)] border border-white/80"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                data-haptic="light"
                className={cn(
                  "relative flex-1 flex flex-col items-center justify-center py-2 px-1.5 rounded-full transition-colors",
                  item.active ? "text-[#E07A5F]" : "text-[#6D708A] hover:text-[#3D405B]"
                )}
              >
                {item.active && (
                  <motion.span
                    layoutId="pd-bottom-nav-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-[#FDECE6] rounded-full -z-10"
                  />
                )}
                <Icon className="w-[18px] h-[18px]" strokeWidth={item.active ? 2.4 : 1.9} />
                <span className={cn("text-[10px] mt-0.5 leading-none", item.active ? "font-bold" : "font-medium")}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <motion.button
          type="button"
          id="fab-capture-button"
          data-haptic="medium"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => openCapture()}
          aria-label="Capture food moment"
          className="w-[58px] h-[58px] rounded-full bg-[#E07A5F] text-white flex items-center justify-center shrink-0 shadow-[0_12px_26px_-6px_rgba(61,64,91,0.62),0_4px_10px_rgba(61,64,91,0.12)] border-[2.5px] border-white/90 cursor-pointer"
        >
          <Camera className="w-6 h-6" strokeWidth={2.2} />
        </motion.button>
      </div>
    </div>
  );
}
