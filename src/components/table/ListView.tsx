"use client";

import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import {
  cn,
  formatDayMarker,
  formatMonthYear,
  formatShortDate,
  formatTime12h,
  groupMomentsByMonth,
} from "@/lib/utils";
import { formatKcal, sumMomentCalories } from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { PlaceBadge } from "@/components/ui/PlaceBadge";
import { StickerImg } from "@/components/ui/StickerImg";

export function ListView() {
  const { moments, lang, tr, openMomentDetail, openSaveDetail } = useDiary();
  const calorieOn = useCalorieTracking();
  const groups = useMemo(() => groupMomentsByMonth(moments), [moments]);
  const [selectedYM, setSelectedYM] = useState<string>("all");

  const visibleGroups =
    selectedYM === "all" ? groups : groups.filter((g) => g.yearMonth === selectedYM);

  return (
    <div className="px-4 space-y-4 pb-6">
      {/* Quick date filter bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[11px] font-bold text-[#7F8199] uppercase tracking-wider mr-1 shrink-0">
          {tr("quickDate")}
        </span>
        <button
          type="button"
          onClick={() => setSelectedYM("all")}
          className={cn(
            "px-3 py-1 rounded-full text-[11.5px] font-bold shrink-0 cursor-pointer",
            selectedYM === "all" ? "bg-[#E07A5F] text-white" : "bg-[#FFFDF7] text-[#575A76]"
          )}
        >
          {tr("all")}
        </button>
        {groups.map((g) => (
          <button
            key={g.yearMonth}
            type="button"
            onClick={() => setSelectedYM(g.yearMonth)}
            className={cn(
              "px-3 py-1 rounded-full text-[11.5px] font-bold shrink-0 cursor-pointer",
              selectedYM === g.yearMonth ? "bg-[#E07A5F] text-white" : "bg-[#FFFDF7] text-[#575A76]"
            )}
          >
            {formatMonthYear(g.yearMonth, lang).split(" ")[0].slice(0, 3)}
          </button>
        ))}
      </div>

      {visibleGroups.map((g) => (
        <section key={g.yearMonth} className="space-y-2.5">
          <div className="flex items-baseline justify-between px-0.5">
            <h2 className="text-[18px] font-extrabold text-[#3D405B]">
              {formatMonthYear(g.yearMonth, lang)}
            </h2>
            <span className="text-[11px] font-medium text-[#575A76]">
              {g.saveCount} {g.saveCount === 1 ? tr("save") : tr("saves")} ·{" "}
              {g.moments.length} {g.moments.length === 1 ? tr("moment") : tr("moments")}
            </span>
          </div>

          <div className="pd-card divide-y divide-[#ECE6CE] overflow-hidden">
            {g.moments.map((m) => {
              const marker = formatDayMarker(m.date, lang);
              const kcal = sumMomentCalories(m);
              return (
                <div
                  key={m.id}
                  className="p-3 flex items-center gap-3 hover:bg-[#FCF8EC] transition-colors"
                >
                  <div className="w-9 text-center shrink-0">
                    <div className="text-[15px] font-extrabold text-[#3D405B] leading-none">
                      {marker.day}
                    </div>
                    <div className="text-[9px] font-bold text-[#7F8199] mt-0.5">
                      {marker.weekday}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => openMomentDetail(m.id)}
                      className="w-full text-left flex items-center gap-2 cursor-pointer"
                    >
                      <PlaceBadge initials={m.placeInitials} color={m.placeColor} size={22} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-[13px] font-extrabold text-[#3D405B] truncate">
                            {formatShortDate(m.date, lang)} · {m.placeName}
                          </p>
                          {calorieOn && kcal > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E8F3ED] text-[#3F735B] text-[9.5px] font-extrabold tabular-nums shrink-0">
                              {formatKcal(kcal)}
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-[#575A76] truncate">
                          {formatTime12h(m.time)}
                          {m.notes ? ` · ${m.notes}` : ""}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 mt-1.5 pl-7">
                      {m.saves.slice(0, 4).map((s) => (
                        <StickerImg
                          key={s.id}
                          src={s.imageUrl}
                          alt={s.label}
                          size={44}
                          onClick={() => openSaveDetail(m.id, s.id)}
                        />
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openMomentDetail(m.id)}
                    aria-label={`Open ${m.placeName}`}
                    className="p-1 text-[#9193A8] hover:text-[#E07A5F] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
