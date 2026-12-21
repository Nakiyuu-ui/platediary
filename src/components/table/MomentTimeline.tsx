"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Camera, ChevronRight, MapPin, Share2 } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import {
  clampLabel,
  formatDayMarker,
  formatMonthYear,
  formatRelativeLabel,
  formatShortDate,
  formatTime12h,
  groupMomentsByMonth,
  summarizeCategories,
} from "@/lib/utils";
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

  if (moments.length === 0) {
    return (
      <div className="px-4 pt-6">
        <div className="pd-card p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-[#FDECE6] text-[#E07A5F] mx-auto flex items-center justify-center mb-4">
            <Camera className="w-7 h-7" />
          </div>
          <h2 className="text-[18px] font-extrabold text-[#3D405B]">{tr("emptyTitle")}</h2>
          <p className="text-[13px] text-[#6D708A] mt-1.5 max-w-[260px] mx-auto">
            {tr("emptySubtitle")}
          </p>
          <button
            type="button"
            onClick={() => openCapture()}
            className="mt-5 px-5 py-2.5 rounded-full bg-[#E07A5F] text-white text-[13px] font-bold shadow-md cursor-pointer"
          >
            {tr("takePhoto")}
          </button>
        </div>
      </div>
    );
  }

  const latest = moments[0];
  const latestCompanions = latest.companionIds
    .map((id) => companionMap.get(id))
    .filter(Boolean);
  const restMoments = moments.slice(1);
  const monthGroups = groupMomentsByMonth(restMoments.length > 0 ? restMoments : [latest]);
  const isCompact = settings.viewMode === "compact";

  return (
    <div className="px-4 space-y-5 pb-6">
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
            <p className="text-[10px] font-extrabold tracking-[0.1em] text-[#E07A5F] uppercase">
              {tr("latestMoment")}
            </p>
            <h2 className="text-[18px] font-extrabold text-[#3D405B] tracking-[-0.02em] mt-0.5 leading-snug truncate">
              {formatShortDate(latest.date, lang)} · {latest.placeName}
            </h2>
            <p className="text-[12px] text-[#6D708A] mt-0.5 flex items-center flex-wrap gap-x-1.5">
              <span>{formatRelativeLabel(latest.date, "2026-12-20", lang)}</span>
              <span>·</span>
              <span>{formatTime12h(latest.time)}</span>
              <span>·</span>
              <span>{summarizeCategories(latest.saves, lang)}</span>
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
              className="w-8 h-8 rounded-full bg-[#F4EFDC] text-[#E07A5F] flex items-center justify-center hover:bg-[#F9DDD3] transition-colors cursor-pointer"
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
                <span className="font-hand text-[17px] text-[#3D405B] leading-none text-center w-full truncate">
                  {clampLabel(s.label, latest.saves.length >= 3 ? 14 : 20)}
                </span>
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
                  <p className="text-[11.5px] font-medium text-[#6D708A] mt-0.5">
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
                {/* Vertical blue rail */}
                <div
                  aria-hidden="true"
                  className="absolute left-[18px] top-4 bottom-4 w-[2px] bg-gradient-to-b from-[#E07A5F]/50 via-[#F2CC8F]/60 to-[#E07A5F]/20 rounded-full"
                />

                {group.moments.map((m) => {
                  const marker = formatDayMarker(m.date, lang);
                  const maxVisible = isCompact ? 3 : m.saves.length > 3 ? 3 : m.saves.length;
                  const visibleSaves = m.saves.slice(0, maxVisible);
                  const extraCount = Math.max(0, m.saves.length - visibleSaves.length);
                  const firstCompanion = m.companionIds
                    .map((cid) => companionMap.get(cid))
                    .find(Boolean);

                  return (
                    <div key={m.id} className="flex items-start gap-2.5 relative">
                      {/* Left day/weekday pill */}
                      <div className="w-9 shrink-0 pt-2.5 flex flex-col items-center relative z-10">
                        <div className="w-9 py-1.5 rounded-xl bg-[#F4F1DE] border border-[#E8DFC5] flex flex-col items-center leading-none shadow-[0_2px_8px_rgba(61,64,91,0.08)]">
                          <span className="text-[14px] font-extrabold text-[#E07A5F]">
                            {marker.day}
                          </span>
                          <span className="text-[8.5px] font-bold tracking-[0.06em] text-[#6D708A] mt-0.5">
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
                            <p className="text-[10.5px] font-semibold text-[#7F8199]">
                              {formatShortDate(m.date, lang)} · {formatTime12h(m.time)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <PlaceBadge
                              initials={m.placeInitials}
                              color={m.placeColor}
                              size={26}
                            />
                            <ChevronRight className="w-3.5 h-3.5 text-[#9193A8]" />
                          </div>
                        </button>

                        {/* Sticker row */}
                        <div
                          className={cn(
                            "mt-2.5 flex items-center justify-between gap-1",
                            isCompact ? "py-0.5" : "py-1.5 px-2 rounded-2xl bg-[#FAF5E6]"
                          )}
                        >
                          <div className="flex items-center gap-1 min-w-0">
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
                              className="w-11 h-12 rounded-xl bg-[#FDECE6] text-[#E07A5F] flex flex-col items-center justify-center shrink-0 font-extrabold text-[10.5px] leading-tight cursor-pointer hover:bg-[#F9DDD3] transition-colors"
                            >
                              <span>+{extraCount}</span>
                              <span className="text-[7.5px] tracking-wider">{tr("more")}</span>
                            </button>
                          )}
                        </div>

                        {/* Footer address & companion */}
                        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#6D708A]">
                          <div className="min-w-0">
                            <p className="flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-[#E07A5F] shrink-0" />
                              <span className="truncate">{m.placeAddress}</span>
                            </p>
                            <p className="text-[10.5px] font-semibold text-[#7F8199] mt-0.5 pl-4">
                              {summarizeCategories(m.saves, lang)}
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

// tiny helper import avoided circularity
function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
