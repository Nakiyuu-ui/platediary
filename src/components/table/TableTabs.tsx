"use client";

import { motion } from "framer-motion";
import { CalendarDays, Clock, List, MapPin, Users } from "lucide-react";
import type { TableTab } from "@/lib/types";
import { useDiary } from "@/context/DiaryContext";
import { cn } from "@/lib/utils";

interface TableTabsProps {
  active: TableTab;
  onChange: (tab: TableTab) => void;
}

export function TableTabs({ active, onChange }: TableTabsProps) {
  const { tr } = useDiary();

  const tabs: Array<{ id: TableTab; label: string; icon: typeof Clock }> = [
    { id: "moment", label: tr("tabMoment"), icon: Clock },
    { id: "calendar", label: tr("tabCalendar"), icon: CalendarDays },
    { id: "list", label: tr("tabList"), icon: List },
    { id: "map", label: tr("tabMap"), icon: MapPin },
    { id: "companions", label: tr("tabCompanions"), icon: Users },
  ];

  return (
    <div className="px-4 pb-3">
      <div className="bg-[#EAE4CE] rounded-full p-1 flex items-center justify-between gap-0.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              id={`tab-${tab.id}`}
              onClick={() => onChange(tab.id)}
              className={cn(
                "relative flex items-center justify-center gap-1.5 rounded-full py-2 transition-colors cursor-pointer",
                isActive ? "px-3.5 text-[#E07A5F] font-bold flex-[1.6]" : "px-2.5 text-[#6D708A] hover:text-[#3D405B] flex-1"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="pd-table-active-tab"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-[#FFFDF7] rounded-full shadow-[0_3px_10px_-2px_rgba(61,64,91,0.2)]"
                />
              )}
              <Icon className="w-[15px] h-[15px] relative z-10 shrink-0" strokeWidth={isActive ? 2.4 : 2} />
              {isActive && (
                <span className="text-[12px] relative z-10 whitespace-nowrap leading-none">
                  {tab.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
