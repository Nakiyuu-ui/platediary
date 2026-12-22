"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, StickyNote } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import type { SaveCategory } from "@/lib/types";
import {
  clampLabel,
  cn,
  formatDayHeading,
  formatMonthYear,
  formatTime12h,
  todayLocalDate,
} from "@/lib/utils";
import { sumDateCalories, formatKcal } from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { StickerImg, isSquarePhoto } from "@/components/ui/StickerImg";
import { PlaceBadge } from "@/components/ui/PlaceBadge";

type CalFilter = "all" | SaveCategory | "notes";

export function CalendarView() {
  const { moments, lang, tr, openMomentDetail, openSaveDetail } = useDiary();
  const calorieOn = useCalorieTracking();
  const [filter, setFilter] = useState<CalFilter>("all");
  // Default to December 2026 (where latest demo moments sit) or current month if user cleared data
  const initialYM = moments[0]?.date.slice(0, 7) ?? todayLocalDate().slice(0, 7);
  const [yearMonth, setYearMonth] = useState(initialYM);
  const [selectedDay, setSelectedDay] = useState<string>(moments[0]?.date ?? todayLocalDate());

  const [year, month] = yearMonth.split("-").map(Number);

  const shiftMonth = (delta: number) => {
    const dt = new Date(year, month - 1 + delta, 1);
    setYearMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
  };

  const monthMoments = useMemo(() => {
    return moments.filter((m) => {
      if (!m.date.startsWith(yearMonth)) return false;
      if (filter === "notes") return Boolean(m.notes?.trim());
      if (filter === "all") return true;
      return m.saves.some((s) => s.category === filter);
    });
  }, [moments, yearMonth, filter]);

  const byDate = useMemo(() => {
    const map = new Map<string, typeof monthMoments>();
    for (const m of monthMoments) {
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    }
    return map;
  }, [monthMoments]);

  const daysGrid = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1);
    // Monday-first grid matching PlateDiary screenshot (M T W T F S S)
    const offset = (firstDay.getDay() + 6) % 7;
    const totalDays = new Date(year, month, 0).getDate();
    const cells: Array<{ date: string | null; day: number | null }> = [];
    for (let i = 0; i < offset; i++) cells.push({ date: null, day: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        date: `${yearMonth}-${String(d).padStart(2, "0")}`,
        day: d,
      });
    }
    return cells;
  }, [year, month, yearMonth]);

  const monthSaveCount = monthMoments.reduce((sum, m) => {
    if (filter === "food" || filter === "drink" || filter === "other") {
      return sum + m.saves.filter((s) => s.category === filter).length;
    }
    return sum + m.saves.length;
  }, 0);

  const selectedMoments = byDate.get(selectedDay) ?? [];

  const filterPills: Array<{ id: CalFilter; label: string }> = [
    { id: "all", label: tr("all") },
    { id: "food", label: tr("foodTab") },
    { id: "drink", label: tr("drinksTab") },
    { id: "other", label: tr("othersTab") },
    { id: "notes", label: tr("notesTab") },
  ];

  return (
    <div className="px-4 space-y-4 pb-6">
      {/* Category filter pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {filterPills.map((p) => {
          const active = filter === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setFilter(p.id)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors shrink-0 cursor-pointer",
                active
                  ? "bg-[#E07A5F] text-white shadow-[0_4px_12px_-3px_rgba(61,64,91,0.45)]"
                  : "bg-[#FFFDF7] text-[#575A76] hover:text-[#3D405B] shadow-sm"
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Month Card */}
      <section className="pd-card p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#3D405B]">
              {formatMonthYear(yearMonth, lang)}
            </h2>
            <p className="text-[11.5px] font-medium text-[#6D708A]">
              {monthSaveCount} {tr("saves")} · {monthMoments.length}{" "}
              {monthMoments.length === 1 ? tr("moment") : tr("moments")}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="w-8 h-8 rounded-full bg-[#F4EFDC] text-[#E07A5F] flex items-center justify-center hover:bg-[#F9DDD3] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="w-8 h-8 rounded-full bg-[#F4EFDC] text-[#E07A5F] flex items-center justify-center hover:bg-[#F9DDD3] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
          {(lang === "en"
            ? ["M", "T", "W", "T", "F", "S", "S"]
            : ["I", "S", "R", "K", "J", "S", "A"]
          ).map((wd, i) => (
            <span key={i} className="text-[10px] font-bold text-[#7F8199]">
              {wd}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-2 gap-x-0.5">
          {daysGrid.map((cell, i) => {
            if (!cell.date || !cell.day) return <div key={`empty-${i}`} className="h-[54px]" />;
            const items = byDate.get(cell.date) ?? [];
            const saves = items.flatMap((m) =>
              filter === "food" || filter === "drink" || filter === "other"
                ? m.saves.filter((s) => s.category === filter)
                : m.saves
            );
            const isSelected = selectedDay === cell.date;
            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setSelectedDay(cell.date!)}
                className={cn(
                  "h-[56px] rounded-2xl flex flex-col items-center justify-start pt-1 relative transition-colors cursor-pointer",
                  isSelected
                    ? "bg-[#FDECE6] ring-2 ring-[#E07A5F]/45"
                    : "hover:bg-[#F5F6FC]"
                )}
              >
                <span
                  className={cn(
                    "text-[10px] font-bold leading-none",
                    isSelected ? "text-[#E07A5F]" : saves.length > 0 ? "text-[#3D405B]" : "text-[#9193A8]"
                  )}
                >
                  {cell.day}
                </span>

                {saves.length > 0 && (
                  <div className="relative mt-0.5 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={saves[0].imageUrl}
                      alt={saves[0].label}
                      className={cn(
                        "w-9 h-9",
                        isSquarePhoto(saves[0].imageUrl)
                          ? "object-cover rounded-lg border border-white shadow-sm"
                          : "object-contain"
                      )}
                    />
                    {saves.length > 1 && (
                      <span className="absolute -top-0.5 -right-2 px-1 min-w-[16px] h-[14px] rounded-full bg-[#F2CC8F] text-[#E07A5F] text-[8.5px] font-extrabold flex items-center justify-center border border-white">
                        +{saves.length - 1}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 pt-2.5 border-t border-[#ECE6CE] flex items-center justify-between text-[11px] font-semibold text-[#6D708A]">
          <span>{tr("daysAtTable", { count: byDate.size })}</span>
          <span className="text-[#E07A5F]">{selectedDay.slice(5)}</span>
        </div>
      </section>

      {/* Selected Day Preview */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#E07A5F]" />
            <h3 className="text-[15px] font-extrabold text-[#3D405B]">
              {formatDayHeading(selectedDay, lang)}
            </h3>
          </div>
          <span className="text-[11px] font-medium text-[#6D708A] tabular-nums">
            {selectedMoments.reduce((n, m) => n + m.saves.length, 0)} {tr("saves")}
            {(() => {
              if (!calorieOn) return null;
              const dayKcal = sumDateCalories(moments, selectedDay);
              return dayKcal > 0 ? ` · ${formatKcal(dayKcal)}` : "";
            })()}
          </span>
        </div>

        {selectedMoments.length === 0 ? (
          <div className="pd-card-sm p-5 text-center text-[12.5px] text-[#6D708A]">
            {tr("noResults")}
          </div>
        ) : (
          selectedMoments.map((m) => (
            <div key={m.id} className="pd-card p-3.5">
              <button
                type="button"
                onClick={() => openMomentDetail(m.id)}
                className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PlaceBadge initials={m.placeInitials} color={m.placeColor} size={26} />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-extrabold text-[#3D405B] truncate">
                      {m.placeName}
                    </p>
                    <p className="text-[11px] text-[#6D708A]">{formatTime12h(m.time)}</p>
                  </div>
                </div>
                {m.notes && <StickyNote className="w-4 h-4 text-[#E07A5F] shrink-0" />}
              </button>

              <div className="pd-tray mt-3 px-3 py-3 flex items-end gap-3 overflow-x-auto no-scrollbar">
                {m.saves.map((s, idx) => (
                  <div key={s.id} className="flex flex-col items-center shrink-0">
                    <StickerImg
                      src={s.imageUrl}
                      alt={s.label}
                      size={88}
                      rotate={idx % 2 === 0 ? -2 : 2}
                      onClick={() => openSaveDetail(m.id, s.id)}
                    />
                    <span className="font-hand text-[16px] text-[#3D405B] mt-0.5 leading-none">
                      {clampLabel(s.label, 15)}
                    </span>
                  </div>
                ))}
              </div>
              {m.notes && (
                <p className="text-[12px] text-[#575A76] mt-2.5 italic">&ldquo;{m.notes}&rdquo;</p>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
