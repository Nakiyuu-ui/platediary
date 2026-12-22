"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Search, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { formatShortDate } from "@/lib/utils";
import { StickerImg } from "@/components/ui/StickerImg";
import { AvatarCircle } from "@/components/ui/AvatarCircle";

export function SearchModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { allSaves, companions, places, lang, tr, openSaveDetail } = useDiary();
  const [q, setQ] = useState("");

  const query = q.trim().toLowerCase();

  const matchingSaves = useMemo(() => {
    if (!query) return allSaves.slice(0, 8);
    return allSaves.filter(
      ({ save, moment }) =>
        save.label.toLowerCase().includes(query) ||
        moment.placeName.toLowerCase().includes(query) ||
        save.tags.some((tg) => tg.toLowerCase().includes(query)) ||
        (moment.notes ?? "").toLowerCase().includes(query)
    );
  }, [allSaves, query]);

  const matchingCompanions = useMemo(() => {
    if (!query) return [];
    return companions.filter(
      (c) => c.name.toLowerCase().includes(query) || c.quote.toLowerCase().includes(query)
    );
  }, [companions, query]);

  const matchingPlaces = useMemo(() => {
    if (!query) return [];
    return places.filter(
      (p) => p.name.toLowerCase().includes(query) || p.address.toLowerCase().includes(query)
    );
  }, [places, query]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#3D405B]/45 backdrop-blur-[2px] flex items-start justify-center p-3 pt-10"
    >
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -24, opacity: 0 }}
        className="w-full max-w-[404px] max-h-[82dvh] overflow-y-auto bg-[#FFFDF7] rounded-[28px] p-4 shadow-2xl space-y-4"
      >
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#F4F1DE]">
            <Search className="w-4 h-4 text-[#E07A5F]" />
            <input
              autoFocus
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label={tr("searchPlaceholder")}
              placeholder={tr("searchPlaceholder")}
              className="flex-1 bg-transparent text-[13.5px] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("close")}
            className="w-9 h-9 rounded-full bg-[#F4EFDC] flex items-center justify-center text-[#575A76] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {matchingCompanions.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-extrabold text-[#6D708A] uppercase tracking-wider">
              {tr("tabCompanions")}
            </p>
            <div className="flex flex-wrap gap-2">
              {matchingCompanions.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push(`/companions/${c.id}`);
                  }}
                  className="inline-flex items-center gap-2 bg-[#F4F1DE] rounded-full pl-1 pr-3 py-1 text-[12.5px] font-bold cursor-pointer"
                >
                  <AvatarCircle companion={c} size={24} />
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {matchingPlaces.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-extrabold text-[#6D708A] uppercase tracking-wider">
              {tr("navStamps")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {matchingPlaces.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push(`/stamps/${p.id}`);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#FDECE6] text-[#E07A5F] text-[12px] font-bold cursor-pointer"
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-[10px] font-extrabold text-[#6D708A] uppercase tracking-wider">
            {query ? `${matchingSaves.length} ${tr("saves")}` : "Recent stickers"}
          </p>
          {matchingSaves.length === 0 ? (
            <p className="text-[12.5px] text-[#6D708A] py-4 text-center">{tr("noResults")}</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {matchingSaves.slice(0, 12).map(({ save, moment }) => (
                <button
                  key={save.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    openSaveDetail(moment.id, save.id);
                  }}
                  className="rounded-2xl bg-[#FAF5E6] p-2.5 flex items-center gap-2 text-left cursor-pointer"
                >
                  <StickerImg src={save.imageUrl} alt={save.label} size={46} />
                  <div className="min-w-0">
                    <p className="text-[12px] font-extrabold text-[#3D405B] truncate">
                      {save.label}
                    </p>
                    <p className="text-[10px] text-[#6D708A] truncate">
                      {formatShortDate(moment.date, lang)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
