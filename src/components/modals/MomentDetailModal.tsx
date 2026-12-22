"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Flame, Heart, MapPin, Share2, Star, Trash2, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { formatKcal, sumMomentCalories } from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { cn, formatFullDate, formatTime12h, summarizeCategories } from "@/lib/utils";
import { PlaceBadge } from "@/components/ui/PlaceBadge";
import { AvatarCircle } from "@/components/ui/AvatarCircle";
import { StickerImg } from "@/components/ui/StickerImg";

export function MomentDetailModal({
  momentId,
  onClose,
}: {
  momentId: string;
  onClose: () => void;
}) {
  const {
    moments,
    companionMap,
    lang,
    tr,
    toggleFavoriteMoment,
    deleteMoment,
    openSaveDetail,
    openShareCard,
    showToast,
  } = useDiary();
  const calorieOn = useCalorieTracking();

  const moment = moments.find((m) => m.id === momentId);
  if (!moment) return null;

  const friends = moment.companionIds.map((id) => companionMap.get(id)).filter(Boolean);
  const totalKcal = sumMomentCalories(moment);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#3D405B]/45 backdrop-blur-[2px] flex items-end justify-center p-3"
    >
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="w-full max-w-[408px] max-h-[88dvh] overflow-y-auto bg-[#FFFDF7] rounded-[28px] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlaceBadge initials={moment.placeInitials} color={moment.placeColor} size={36} />
            <div className="min-w-0">
              <Link
                href={`/stamps/${moment.placeId}`}
                onClick={onClose}
                className="text-[17px] font-extrabold text-[#3D405B] hover:text-[#E07A5F] truncate block"
              >
                {moment.placeName}
              </Link>
              <p className="text-[11.5px] text-[#575A76]">
                {formatFullDate(moment.date, lang)} · {formatTime12h(moment.time)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={tr("close")}
            className="w-8 h-8 rounded-full bg-[#F4EFDC] flex items-center justify-center text-[#575A76] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[12px] text-[#575A76] flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-[#A8452D] shrink-0" />
          <span>{moment.placeAddress}</span>
        </p>

        {/* Square photo / sticker grid */}
        <div className="pd-tray p-4 grid grid-cols-2 gap-3">
          {moment.saves.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => openSaveDetail(moment.id, s.id)}
              className="flex flex-col items-center gap-1 cursor-pointer"
            >
              <StickerImg src={s.imageUrl} alt={s.label} size={112} rotate={idx % 2 === 0 ? -2.5 : 2.5} />
              <span className="font-hand text-[19px] text-[#3D405B] leading-none mt-0.5">
                {s.label}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#A8452D]/80">
                  {s.category}
                </span>
                {calorieOn && typeof s.calories === "number" && (
                  <span className="text-[9.5px] font-extrabold text-[#3F735B] bg-[#E8F3ED] px-1.5 py-0.5 rounded-full tabular-nums">
                    {formatKcal(s.calories)}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-[12px] flex-wrap">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#575A76]">
              {summarizeCategories(moment.saves, lang)}
            </span>
            {calorieOn && totalKcal > 0 && (
              <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-[#E8F3ED] text-[#3F735B] text-[11px] font-extrabold tabular-nums">
                <Flame className="w-3 h-3" />
                {formatKcal(totalKcal)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {moment.mood && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FDECE6] text-[#A8452D] text-[11px] font-bold">
                {moment.mood}
              </span>
            )}
            {moment.rating && (
              <span className="inline-flex items-center gap-0.5 font-bold text-[#3D405B]">
                <Star className="w-3.5 h-3.5 fill-[#E07A5F] text-[#E07A5F]" />
                {moment.rating}
              </span>
            )}
          </div>
        </div>

        {moment.notes && (
          <p className="font-hand text-[22px] text-[#3D405B] leading-snug bg-[#FAF4E4] rounded-2xl px-4 py-3">
            &ldquo;{moment.notes}&rdquo;
          </p>
        )}

        {friends.length > 0 && (
          <div className="flex items-center flex-wrap gap-2">
            {friends.map((c) =>
              c ? (
                <Link
                  key={c.id}
                  href={`/companions/${c.id}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 bg-[#F4EFDC] rounded-full pl-0.5 pr-3 py-0.5 text-[12px] font-bold text-[#3D405B]"
                >
                  <AvatarCircle companion={c} size={24} />
                  {c.name}
                </Link>
              ) : null
            )}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => toggleFavoriteMoment(moment.id)}
            className={cn(
              "flex-1 py-2.5 rounded-full text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer",
              moment.isFavorite ? "bg-[#FBECEF] text-[#9E2A44]" : "bg-[#F4EFDC] text-[#3D405B]"
            )}
          >
            <Heart className={cn("w-4 h-4", moment.isFavorite && "fill-[#9E2A44]")} />
            {moment.isFavorite ? "Favorited" : "Favorite"}
          </button>
          <button
            type="button"
            onClick={() => openShareCard({ type: "moment", momentId: moment.id })}
            className="flex-1 py-2.5 rounded-full bg-[#E07A5F] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            {tr("shareCard")}
          </button>
          <button
            type="button"
            onClick={async () => {
              await deleteMoment(moment.id);
              showToast("Moment deleted");
              onClose();
            }}
            aria-label="Delete moment"
            className="w-10 h-10 rounded-full bg-[#FBECEF] text-[#9E2A44] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
