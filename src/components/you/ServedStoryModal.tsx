"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Share2, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { formatShortDate } from "@/lib/utils";
import { AvatarCircle } from "@/components/ui/AvatarCircle";
import { StickerImg } from "@/components/ui/StickerImg";

interface ServedStoryModalProps {
  title: string;
  subtitle: string;
  momentIds: string[];
  onClose: () => void;
}

export function ServedStoryModal({
  title,
  subtitle,
  momentIds,
  onClose,
}: ServedStoryModalProps) {
  const { moments, companionMap, lang, openShareCard } = useDiary();
  const [slide, setSlide] = useState(0);

  const subset = useMemo(
    () => moments.filter((m) => momentIds.includes(m.id)),
    [moments, momentIds]
  );
  const saves = useMemo(() => subset.flatMap((m) => m.saves), [subset]);

  const topPlace = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const m of subset) {
      const cur = map.get(m.placeId);
      map.set(m.placeId, { name: m.placeName, count: (cur?.count ?? 0) + 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count)[0];
  }, [subset]);

  const topCompanion = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of subset) {
      for (const cid of m.companionIds) {
        map.set(cid, (map.get(cid) ?? 0) + 1);
      }
    }
    const top = Array.from(map.entries()).sort((a, b) => b[1] - a[1])[0];
    return top ? { companion: companionMap.get(top[0]), count: top[1] } : null;
  }, [subset, companionMap]);

  const totalSlides = 3;
  const next = () => (slide < totalSlides - 1 ? setSlide(slide + 1) : onClose());
  const prev = () => setSlide(Math.max(0, slide - 1));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#26283B]/92 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-[380px] h-[640px] max-h-[88dvh] rounded-[32px] bg-gradient-to-b from-[#3D405B] via-[#31344B] to-[#26283B] text-white relative overflow-hidden shadow-2xl flex flex-col justify-between p-5 border border-[#F2CC8F]/20">
        <div className="relative z-20 space-y-3">
          <div className="flex gap-1.5">
            {Array.from({ length: totalSlides }).map((_, idx) => (
              <div key={idx} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-[#F2CC8F] transition-[width] duration-300"
                  style={{ width: idx <= slide ? "100%" : "0%" }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-extrabold tracking-[0.14em] uppercase text-[#F2CC8F]">
              MakanPaDia. · {lang === "en" ? "served." : "dah hidang."}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story"
              className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {slide === 0 && (
            <motion.div
              key="s0"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="relative z-10 text-center space-y-4 my-auto"
            >
              <p className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-[#F2CC8F]">
                {subtitle}
              </p>
              <h2 className="text-[38px] font-extrabold tracking-[-0.03em] leading-[1.02]">
                {title}
                <br />
                <span className="font-hand text-[46px] font-normal text-[#E07A5F]">
                  {lang === "en" ? "served." : "dah hidang."}
                </span>
              </h2>
              <div className="flex items-center justify-center -space-x-3 pt-2">
                {saves.slice(0, 4).map((s, i) => (
                  <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={88} rotate={i % 2 === 0 ? -7 : 7} />
                ))}
              </div>
              <p className="text-[14px] text-[#F4F1DE] font-semibold">
                {saves.length} gambo makan dari {subset.length} lepak kome!
              </p>
            </motion.div>
          )}

          {slide === 1 && (
            <motion.div
              key="s1"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="relative z-10 text-center space-y-5 my-auto"
            >
              <p className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-[#F2CC8F]">
                {lang === "en" ? "YOUR TABLE REGULAR" : "PORT KAW KOME"}
              </p>
              {topPlace && (
                <div>
                  <h2 className="text-[30px] font-extrabold leading-tight">{topPlace.name}</h2>
                  <p className="text-[15px] text-[#81B29A] font-bold mt-1">
                    {topPlace.count} kali singgah beno!
                  </p>
                </div>
              )}
              {topCompanion?.companion && (
                <div className="bg-white/10 backdrop-blur-sm rounded-[24px] p-4 flex flex-col items-center gap-2 mx-4 border border-white/10">
                  <AvatarCircle companion={topCompanion.companion} size={74} ring />
                  <p className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#F2CC8F]">
                    {lang === "en" ? "MOST SHARED WITH" : "PALING KERAP NGAN MIKE"}
                  </p>
                  <p className="text-[20px] font-extrabold">{topCompanion.companion.name}</p>
                  <p className="font-hand text-[20px] text-[#F4F1DE]">
                    &ldquo;{topCompanion.companion.quote}&rdquo;
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {slide === 2 && (
            <motion.div
              key="s2"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="relative z-10 text-center space-y-4 my-auto"
            >
              <p className="text-[11px] font-extrabold tracking-[0.16em] uppercase text-[#F2CC8F]">
                {lang === "en" ? "YOUR FAVORITE BITES" : "HIDANGAN PADU KOME"}
              </p>
              <div className="grid grid-cols-3 gap-2 px-2">
                {saves.slice(0, 6).map((s, i) => (
                  <div key={s.id} className="flex flex-col items-center">
                    <StickerImg src={s.imageUrl} alt={s.label} size={76} rotate={i % 2 === 0 ? -4 : 4} />
                    <span className="font-hand text-[14px] text-[#F4F1DE] truncate max-w-full">
                      {s.label}
                    </span>
                  </div>
                ))}
              </div>
              {subset[0] && (
                <p className="text-[12px] text-[#F2CC8F]">
                  Terkini: {formatShortDate(subset[0].date, lang)} · {subset[0].placeName}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative z-20 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={prev}
            aria-label="Previous slide"
            className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center cursor-pointer disabled:opacity-35"
            disabled={slide === 0}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              openShareCard({
                type: "served",
                servedPeriod: { key: title, title, subtitle, momentIds },
              });
            }}
            className="px-4 py-2.5 rounded-full bg-[#E07A5F] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            {lang === "en" ? "Share Card" : "Kongsi Kad"}
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next slide"
            className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
