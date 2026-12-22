"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Camera, ChevronRight, Flame, MapPin, Share2, SlidersHorizontal } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import {
  clampLabel,
  cn,
  formatDayMarker,
  formatMonthYear,
  formatRelativeLabel,
  formatShortDate,
  formatTime12h,
  groupMomentsByMonth,
  summarizeCategories,
  todayLocalDate,
} from "@/lib/utils";
import {
  CALORIE_GOAL_PRESETS,
  DEFAULT_DAILY_CALORIE_GOAL,
  formatKcal,
  getDailyCalorieGoal,
  setDailyCalorieGoal,
  subscribeCalorieGoal,
  sumDateCalories,
  sumMomentCalories,
} from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { StickerImg } from "@/components/ui/StickerImg";
import { PlaceBadge } from "@/components/ui/PlaceBadge";
import { AvatarCircle } from "@/components/ui/AvatarCircle";

export function MomentTimeline() {
  const {
    moments,
    companionMap,
    lang,
    tr,
    settings,
    openMomentDetail,
    openSaveDetail,
    openShareCard,
    openCapture,
  } = useDiary();

  const calorieOn = useCalorieTracking();
  const [goal, setGoal] = useState(DEFAULT_DAILY_CALORIE_GOAL);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(DEFAULT_DAILY_CALORIE_GOAL));

  useEffect(() => {
    const initial = getDailyCalorieGoal();
    setGoal(initial);
    setGoalDraft(String(initial));
    return subscribeCalorieGoal((next) => {
      setGoal(next);
      setGoalDraft(String(next));
    });
  }, []);

  if (moments.length === 0) {
    return (
      <div className="px-4 pt-6">
        <div className="pd-card p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-[#FDECE6] text-[#E07A5F] mx-auto flex items-center justify-center mb-4">
            <Camera className="w-7 h-7" />
          </div>
          <h2 className="text-[18px] font-extrabold text-[#3D405B]">{tr("emptyTitle")}</h2>
          <p className="text-[13px] text-[#575A76] mt-1.5 max-w-[260px] mx-auto">
            {tr("emptySubtitle")}
          </p>
          <button
            type="button"
            onClick={() => openCapture()}
            className="mt-5 px-5 py-2.5 rounded-full bg-[#B85037] text-white text-[13px] font-bold shadow-md cursor-pointer"
          >
            {tr("takePhoto")}
          </button>
        </div>
      </div>
    );
  }

  const todayStr = todayLocalDate();
  const latest = moments[0];
  const todayKcal = sumDateCalories(moments, todayStr);
  const targetDate = todayKcal > 0 ? todayStr : latest.date;
  const activeDayKcal = todayKcal > 0 ? todayKcal : sumDateCalories(moments, latest.date);
  const isToday = targetDate === todayStr;
  const remaining = goal - activeDayKcal;
  const isOver = remaining < 0;
  const pct = Math.min(100, Math.round((activeDayKcal / Math.max(1, goal)) * 100));

  const latestCompanions = latest.companionIds
    .map((id) => companionMap.get(id))
    .filter(Boolean);
  const latestKcal = sumMomentCalories(latest);
  const restMoments = moments.slice(1);
  const monthGroups = groupMomentsByMonth(restMoments.length > 0 ? restMoments : [latest]);
  const isCompact = settings.viewMode === "compact";

  const applyGoal = (next: number) => {
    setDailyCalorieGoal(next);
    setEditingGoal(false);
  };

  return (
    <div className="px-4 space-y-4 pb-6">
      {/* DAILY CALORIE DIET MONITOR CARD (opt-in via Settings) */}
      {calorieOn && (
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="pd-card-sm p-3.5 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold tracking-[0.1em] text-[#3F735B] uppercase flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 shrink-0" />
              {lang === "en" ? "DAILY CALORIE MONITOR" : "MONITOR KALORI HARIAN"}
            </p>
            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
              <span className="text-[20px] font-extrabold text-[#3D405B] leading-none">
                {activeDayKcal.toLocaleString("en-US")}
              </span>
              <span className="text-[12px] font-bold text-[#575A76]">
                / {goal.toLocaleString("en-US")} kcal
              </span>
            </div>
            {!isToday && (
              <p className="text-[10px] font-medium text-[#575A76] mt-0.5">
                {lang === "en"
                  ? `Latest log · ${formatShortDate(targetDate, lang)}`
                  : `Rekod terkini · ${formatShortDate(targetDate, lang)}`}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={cn(
                "px-2.5 py-1 rounded-full text-[10.5px] font-extrabold tabular-nums whitespace-nowrap",
                isOver ? "bg-[#FDECE6] text-[#A8452D]" : "bg-[#E8F3ED] text-[#3F735B]"
              )}
            >
              {isOver
                ? lang === "en"
                  ? `Over ${Math.abs(remaining).toLocaleString("en-US")}`
                  : `Lebih ${Math.abs(remaining).toLocaleString("en-US")} kcal`
                : lang === "en"
                  ? `${remaining.toLocaleString("en-US")} left`
                  : `Baki ${remaining.toLocaleString("en-US")} kcal`}
            </span>
            <button
              type="button"
              data-haptic="light"
              onClick={() => setEditingGoal((v) => !v)}
              aria-label={lang === "en" ? "Edit daily calorie goal" : "Ubah sasaran kalori harian"}
              className="w-7 h-7 rounded-full bg-[#F4EFDC] text-[#3D405B] flex items-center justify-center hover:bg-[#F9DDD3] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-[#ECE6CE] overflow-hidden">
          <div
            style={{ width: `${pct}%` }}
            className={cn(
              "h-full rounded-full transition-[width] duration-300",
              isOver ? "bg-[#B85037]" : "bg-[#3F735B]"
            )}
          />
        </div>

        {editingGoal && (
          <div className="pt-1 space-y-2 border-t border-[#ECE6CE]">
            <div className="flex flex-wrap gap-1.5">
              {CALORIE_GOAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-haptic="light"
                  onClick={() => applyGoal(preset)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums cursor-pointer",
                    goal === preset ? "bg-[#3F735B] text-white" : "bg-[#F4F1DE] text-[#3D405B]"
                  )}
                >
                  {preset.toLocaleString("en-US")} kcal
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(goalDraft);
                if (Number.isFinite(parsed) && parsed > 0) applyGoal(parsed);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="number"
                min={800}
                max={5000}
                step={50}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                aria-label="Daily calorie goal"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#F4F1DE] text-[12px] font-bold text-[#3D405B] outline-none tabular-nums"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-[#3D405B] text-white text-[11px] font-bold cursor-pointer"
              >
                {tr("saveBtn")}
              </button>
            </form>
          </div>
        )}
      </motion.section>
      )}

      {/* LATEST MOMENT HERO CARD */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="pd-card p-4"
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => openMomentDetail(latest.id)}
            className="text-left min-w-0 flex-1 cursor-pointer"
          >
            <p className="text-[10px] font-extrabold tracking-[0.1em] text-[#A8452D] uppercase">
              {tr("latestMoment")}
            </p>
            <h2 className="text-[18px] font-extrabold text-[#3D405B] tracking-[-0.02em] mt-0.5 leading-snug truncate">
              {formatShortDate(latest.date, lang)} · {latest.placeName}
            </h2>
            <p className="text-[12px] text-[#575A76] mt-0.5 flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
              <span>{formatRelativeLabel(latest.date, todayStr, lang)}</span>
              <span>·</span>
              <span>{formatTime12h(latest.time)}</span>
              <span>·</span>
              <span>{summarizeCategories(latest.saves, lang)}</span>
              {calorieOn && latestKcal > 0 && (
                <>
                  <span>·</span>
                  <span className="font-extrabold text-[#3F735B] tabular-nums inline-flex items-center gap-0.5">
                    <Flame className="w-3 h-3" />
                    {formatKcal(latestKcal)}
                  </span>
                </>
              )}
              {latestCompanions[0] && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-[#3D405B]">
                    {latestCompanions[0].name}
                  </span>
                </>
              )}
            </p>
          </button>

          <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
            <PlaceBadge
              initials={latest.placeInitials}
              color={latest.placeColor}
              size={30}
            />
            <button
              type="button"
              onClick={() => openShareCard({ type: "moment", momentId: latest.id })}
              aria-label="Share latest moment"
              className="w-8 h-8 rounded-full bg-[#F4EFDC] text-[#A8452D] flex items-center justify-center hover:bg-[#F9DDD3] transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" strokeWidth={2.3} />
            </button>
          </div>
        </div>

        <div className="pd-tray mt-3.5 px-2.5 py-4 overflow-x-auto no-scrollbar">
          <div
            className={cn(
              "flex items-end justify-center",
              latest.saves.length >= 3 ? "gap-1.5" : "gap-4"
            )}
          >
            {latest.saves.slice(0, 4).map((s, idx) => (
              <div
                key={s.id}
                className={cn(
                  "flex flex-col items-center gap-1 min-w-0",
                  latest.saves.length <= 3 ? "flex-1" : "shrink-0 w-[90px]"
                )}
              >
                <StickerImg
                  src={s.imageUrl}
                  alt={s.label}
                  size={isCompact ? 80 : latest.saves.length >= 3 ? 90 : 114}
                  rotate={idx % 2 === 0 ? -2.5 : 2}
                  animatePop
                  onClick={() => openSaveDetail(latest.id, s.id)}
                />
                <span className="font-hand text-[17px] text-[#3D405B] leading-none text-center w-full truncate mt-0.5">
                  {clampLabel(s.label, latest.saves.length >= 3 ? 14 : 20)}
                </span>
                {calorieOn && typeof s.calories === "number" && (
                  <span className="text-[10px] font-extrabold text-[#3F735B] bg-[#E8F3ED] px-2 py-0.5 rounded-full tabular-nums leading-none">
                    {formatKcal(s.calories)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* MONTHLY TIMELINE */}
      <div className="space-y-6">
        {monthGroups.map((group) => {
          const total = Math.max(1, group.saveCount);
          const fPct = (group.foodCount / total) * 100;
          const dPct = (group.drinkCount / total) * 100;
          const oPct = (group.otherCount / total) * 100;

          return (
            <section key={group.yearMonth}>
              <div className="flex items-end justify-between mb-3 px-0.5">
                <div>
                  <h3 className="text-[19px] font-extrabold tracking-[-0.02em] text-[#3D405B] leading-tight">
                    {formatMonthYear(group.yearMonth, lang)}
                  </h3>
                  <p className="text-[11.5px] font-medium text-[#575A76] mt-0.5">
                    {group.saveCount} {group.saveCount === 1 ? tr("save") : tr("saves")} ·{" "}
                    {group.moments.length}{" "}
                    {group.moments.length === 1 ? tr("moment") : tr("moments")}
                  </p>
                </div>

                {/* Tiny 3-tone category ratio bar */}
                <div className="w-20 h-2 rounded-full bg-[#E9E2C9] overflow-hidden flex mb-1">
                  {fPct > 0 && (
                    <span style={{ width: `${fPct}%` }} className="bg-[#E07A5F] h-full" />
                  )}
                  {dPct > 0 && (
                    <span style={{ width: `${dPct}%` }} className="bg-[#81B29A] h-full" />
                  )}
                  {oPct > 0 && (
                    <span style={{ width: `${oPct}%` }} className="bg-[#F2CC8F] h-full" />
                  )}
                </div>
              </div>

              <div className="relative space-y-3.5">
                {/* Vertical timeline rail */}
                <div
                  aria-hidden="true"
                  className="absolute left-[18px] top-4 bottom-4 w-[2px] bg-gradient-to-b from-[#E07A5F]/50 via-[#F2CC8F]/60 to-[#E07A5F]/20 rounded-full"
                />

                {group.moments.map((m) => {
                  const marker = formatDayMarker(m.date, lang);
                  const maxVisible = isCompact ? 3 : m.saves.length > 3 ? 3 : m.saves.length;
                  const visibleSaves = m.saves.slice(0, maxVisible);
                  const extraCount = Math.max(0, m.saves.length - visibleSaves.length);
                  const momentKcal = sumMomentCalories(m);
                  const firstCompanion = m.companionIds
                    .map((cid) => companionMap.get(cid))
                    .find(Boolean);

                  return (
                    <div key={m.id} className="flex items-start gap-2.5 relative">
                      {/* Left day/weekday pill */}
                      <div className="w-9 shrink-0 pt-2.5 flex flex-col items-center relative z-10">
                        <div className="w-9 py-1.5 rounded-xl bg-[#F4F1DE] border border-[#E8DFC5] flex flex-col items-center leading-none shadow-[0_2px_8px_rgba(61,64,91,0.08)]">
                          <span className="text-[14px] font-extrabold text-[#A8452D]">
                            {marker.day}
                          </span>
                          <span className="text-[8.5px] font-bold tracking-[0.06em] text-[#575A76] mt-0.5">
                            {marker.weekday}
                          </span>
                        </div>
                      </div>

                      {/* Moment card */}
                      <motion.article
                        whileTap={{ scale: 0.99 }}
                        className="flex-1 min-w-0 pd-card p-3.5"
                      >
                        <button
                          type="button"
                          onClick={() => openMomentDetail(m.id)}
                          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <h4 className="text-[13.5px] font-extrabold text-[#3D405B] truncate">
                              {m.placeName}
                            </h4>
                            <p className="text-[10.5px] font-semibold text-[#575A76]">
                              {formatShortDate(m.date, lang)} · {formatTime12h(m.time)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <PlaceBadge
                              initials={m.placeInitials}
                              color={m.placeColor}
                              size={26}
                            />
                            <ChevronRight className="w-3.5 h-3.5 text-[#575A76]" />
                          </div>
                        </button>

                        {/* Square photo / sticker row */}
                        <div
                          className={cn(
                            "mt-2.5 flex items-center justify-between gap-1",
                            isCompact ? "py-0.5" : "py-2 px-2 rounded-2xl bg-[#FAF5E6]"
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {visibleSaves.map((s, idx) => (
                              <StickerImg
                                key={s.id}
                                src={s.imageUrl}
                                alt={s.label}
                                size={isCompact ? 50 : extraCount > 0 ? 58 : 66}
                                rotate={idx % 2 === 0 ? -2 : 2}
                                onClick={() => openSaveDetail(m.id, s.id)}
                              />
                            ))}
                          </div>
                          {extraCount > 0 && (
                            <button
                              type="button"
                              onClick={() => openMomentDetail(m.id)}
                              className="w-11 h-12 rounded-xl bg-[#FDECE6] text-[#A8452D] flex flex-col items-center justify-center shrink-0 font-extrabold text-[10.5px] leading-tight cursor-pointer hover:bg-[#F9DDD3] transition-colors"
                            >
                              <span>+{extraCount}</span>
                              <span className="text-[7.5px] tracking-wider">{tr("more")}</span>
                            </button>
                          )}
                        </div>

                        {/* Footer address, calories & companion */}
                        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#575A76]">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-[#A8452D] shrink-0" />
                              <span className="truncate">{m.placeAddress}</span>
                            </p>
                            <p className="text-[10.5px] font-semibold text-[#575A76] mt-0.5 pl-4 flex items-center flex-wrap gap-x-1.5">
                              <span>{summarizeCategories(m.saves, lang)}</span>
                              {calorieOn && momentKcal > 0 && (
                                <span
                                  className={cn(
                                    "font-extrabold tabular-nums",
                                    momentKcal >= 900 ? "text-[#A8452D]" : "text-[#3F735B]"
                                  )}
                                >
                                  · {formatKcal(momentKcal)}
                                </span>
                              )}
                            </p>
                          </div>

                          {firstCompanion && (
                            <Link
                              href={`/companions/${firstCompanion.id}`}
                              className="flex items-center gap-1.5 bg-[#F4EFDC] hover:bg-[#F9DDD3] rounded-full pl-0.5 pr-2.5 py-0.5 shrink-0 transition-colors"
                            >
                              <AvatarCircle companion={firstCompanion} size={22} />
                              <span className="text-[10.5px] font-semibold text-[#3D405B] whitespace-nowrap">
                                {tr("with")} {firstCompanion.name}
                              </span>
                            </Link>
                          )}
                        </div>
                      </motion.article>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
