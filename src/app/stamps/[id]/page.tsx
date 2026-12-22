"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, MapPin, Pencil, Share2, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { BADGE_COLORS, cn, formatPostmarkParts, formatShortDate, formatTime12h } from "@/lib/utils";
import { PlaceBadge } from "@/components/ui/PlaceBadge";
import { StickerImg } from "@/components/ui/StickerImg";

export default function StampDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const {
    placeMap,
    moments,
    companionMap,
    lang,
    tr,
    savePlace,
    openMomentDetail,
    openShareCard,
    showToast,
  } = useDiary();

  const place = placeMap.get(id);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editColor, setEditColor] = useState(BADGE_COLORS[0]);

  const visits = useMemo(
    () =>
      moments
        .filter((m) => m.placeId === id)
        .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)),
    [moments, id]
  );

  if (!place) {
    return (
      <div className="p-6 pt-16 text-center space-y-3">
        <p className="text-[16px] font-bold text-[#3D405B]">Stamp not found</p>
        <Link href="/stamps" className="inline-block px-4 py-2 rounded-full bg-[#E07A5F] text-white text-[13px] font-bold">
          Back to Stamps
        </Link>
      </div>
    );
  }

  const handleOpenEdit = () => {
    setEditName(place.name);
    setEditAddress(place.address);
    setEditColor(place.color);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nm = editName.trim() || place.name;
    await savePlace({
      ...place,
      name: nm,
      address: editAddress.trim() || place.address,
      color: editColor,
      initials: nm.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
    });
    setEditOpen(false);
    showToast("Stamp updated");
  };

  return (
    <div className="px-4 pt-5 pb-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="pd-icon-btn w-10 h-10 flex items-center justify-center text-[#3D405B] shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0 flex-1 justify-center">
          <PlaceBadge initials={place.initials} color={place.color} size={28} />
          <h1 className="text-[17px] font-extrabold text-[#3D405B] truncate">{place.name}</h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => openShareCard({ type: "stamp", placeId: place.id })}
            aria-label="Share stamp card"
            className="pd-icon-btn w-9 h-9 flex items-center justify-center text-[#E07A5F] cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleOpenEdit}
            aria-label="Edit stamp"
            className="pd-icon-btn w-9 h-9 flex items-center justify-center text-[#3D405B] cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      </div>

      <p className="text-center text-[12px] text-[#6D708A] flex items-center justify-center gap-1">
        <MapPin className="w-3.5 h-3.5 text-[#E07A5F]" />
        {place.address}
      </p>

      {/* Warm cream rubber-postmark card */}
      <section className="rounded-[26px] bg-[#FAF4E4] border border-[#E6D8B8] p-5 shadow-[0_10px_24px_-12px_rgba(61,64,91,0.18)]">
        <p className="text-[10px] font-extrabold tracking-[0.14em] text-[#C85E43] uppercase text-center">
          {tr("everyVisitPostmarked")}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3.5">
          {visits.map((v, i) => {
            const parts = formatPostmarkParts(v.date);
            const rot = ((i % 5) - 2) * 5;
            return (
              <motion.button
                key={v.id}
                type="button"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: i * 0.05, type: "spring", stiffness: 300, damping: 20 }}
                onClick={() => openMomentDetail(v.id)}
                style={{ transform: `rotate(${rot}deg)` }}
                className="rubber-postmark w-[86px] h-[86px] rounded-full flex flex-col items-center justify-center text-center leading-tight cursor-pointer hover:scale-105 transition-transform"
              >
                <span className="text-[7px] font-extrabold tracking-[0.16em] uppercase opacity-75">
                  {place.countryCode} · {place.initials}
                </span>
                <span className="text-[13px] font-extrabold tracking-tight my-0.5 border-y border-[#C85E43]/40 px-1.5 py-0.5">
                  {parts.monthDay}
                </span>
                <span className="text-[9px] font-bold opacity-85">{parts.year}</span>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* VISITS List */}
      <section className="space-y-2.5">
        <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#6D708A] uppercase px-1">
          {tr("visitsList")} ({visits.length})
        </p>
        <div className="pd-card divide-y divide-[#ECE6CE] overflow-hidden">
          {visits.map((v) => {
            const names = v.companionIds
              .map((cid) => companionMap.get(cid)?.name)
              .filter(Boolean)
              .join(", ");
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => openMomentDetail(v.id)}
                className="w-full p-3.5 text-left hover:bg-[#FCF8EC] cursor-pointer space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold tracking-[0.08em] text-[#E07A5F] uppercase">
                      {formatShortDate(v.date, lang)} · {formatTime12h(v.time)}
                    </p>
                    {v.notes && (
                      <p className="font-hand text-[19px] text-[#3D405B] leading-snug mt-0.5">
                        &ldquo;{v.notes}&rdquo;
                      </p>
                    )}
                    {names && (
                      <p className="text-[11px] text-[#6D708A] mt-0.5">
                        {tr("with")} {names}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {v.saves.map((s) => (
                    <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={58} />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Edit Place Modal */}
      <AnimatePresence>
        {editOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#3D405B]/40 backdrop-blur-[2px] flex items-end justify-center p-4"
          >
            <motion.form
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onSubmit={handleSaveEdit}
              className="w-full max-w-[398px] bg-[#FFFDF7] rounded-[26px] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[17px] font-extrabold text-[#3D405B]">{tr("edit")}</h3>
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  aria-label={tr("close")}
                  className="w-8 h-8 rounded-full bg-[#F4EFDC] flex items-center justify-center text-[#6D708A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F1DE] text-[14px] font-semibold outline-none"
              />
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F1DE] text-[14px] outline-none"
              />
              <div className="flex items-center gap-2">
                {BADGE_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setEditColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={cn(
                      "w-7 h-7 rounded-full cursor-pointer",
                      editColor === hex && "ring-2 ring-offset-2 ring-[#E07A5F]"
                    )}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#E07A5F] text-white text-[14px] font-bold cursor-pointer"
              >
                {tr("saveBtn")}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
