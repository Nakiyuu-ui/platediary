"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import {
  formatFullDate,
  formatMonthShort,
  formatMonthsAgo,
  formatShortDate,
  formatTime12h,
  todayLocalDate,
} from "@/lib/utils";
import { fileToDataUrl } from "@/lib/stickerEngine";
import { AvatarCircle } from "@/components/ui/AvatarCircle";
import { StickerImg } from "@/components/ui/StickerImg";
import { PlaceBadge } from "@/components/ui/PlaceBadge";

export default function CompanionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const {
    companionMap,
    moments,
    lang,
    tr,
    saveCompanion,
    openCapture,
    openMomentDetail,
    showToast,
  } = useDiary();

  const companion = companionMap.get(id);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editQuote, setEditQuote] = useState("");

  const sharedMoments = useMemo(
    () =>
      moments
        .filter((m) => m.companionIds.includes(id))
        .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)),
    [moments, id]
  );

  const uniquePlaces = useMemo(
    () => new Set(sharedMoments.map((m) => m.placeId)),
    [sharedMoments]
  );

  const totalSaves = useMemo(
    () => sharedMoments.reduce((n, m) => n + m.saves.length, 0),
    [sharedMoments]
  );

  const heroStickers = useMemo(
    () => sharedMoments.flatMap((m) => m.saves).slice(0, 4),
    [sharedMoments]
  );

  const firstMoment = sharedMoments[sharedMoments.length - 1];

  const topPlace = useMemo(() => {
    const counts = new Map<string, { name: string; count: number; lastDate: string; placeId: string; img?: string }>();
    for (const m of sharedMoments) {
      const existing = counts.get(m.placeId);
      if (existing) {
        existing.count += 1;
        if (m.date > existing.lastDate) existing.lastDate = m.date;
      } else {
        counts.set(m.placeId, {
          name: m.placeName,
          count: 1,
          lastDate: m.date,
          placeId: m.placeId,
          img: m.saves[0]?.imageUrl,
        });
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count)[0];
  }, [sharedMoments]);

  if (!companion) {
    return (
      <div className="p-6 pt-16 text-center space-y-3">
        <p className="text-[16px] font-bold text-[#3D405B]">Companion not found</p>
        <Link href="/?tab=companions" className="inline-block px-4 py-2 rounded-full bg-[#E07A5F] text-white text-[13px] font-bold">
          Back to Companions
        </Link>
      </div>
    );
  }

  const handleOpenEdit = () => {
    setEditName(companion.name);
    setEditQuote(companion.quote);
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCompanion({
      ...companion,
      name: editName.trim() || companion.name,
      initials: (editName.trim() || companion.name)[0].toUpperCase(),
      quote: editQuote.trim(),
    });
    setEditOpen(false);
    showToast("Profile updated");
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    await saveCompanion({ ...companion, avatarUrl: dataUrl });
    showToast("Photo updated!");
  };

  const orbitCoords = [
    "top-2 left-6",
    "top-3 right-6",
    "bottom-2 left-8",
    "bottom-2 right-8",
  ];

  return (
    <div className="px-4 pt-5 pb-8 space-y-4">
      {/* Header buttons */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="pd-icon-btn w-10 h-10 flex items-center justify-center text-[#3D405B] cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openCapture({ companionIds: [companion.id] })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#E07A5F] text-white text-[12px] font-bold shadow-[0_6px_16px_-4px_rgba(61,64,91,0.45)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.6} />
            {tr("saveNewMoment")}
          </button>
          <button
            type="button"
            onClick={handleOpenEdit}
            aria-label="Edit companion"
            className="pd-icon-btn w-10 h-10 flex items-center justify-center text-[#3D405B] cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero with orbiting food stickers */}
      <section className="text-center pt-1">
        <div className="relative h-[220px] flex items-center justify-center">
          <div className="absolute w-[184px] h-[184px] rounded-full border border-dashed border-[#E07A5F]/18" />
          {heroStickers.map((s, idx) => (
            <motion.div
              key={s.id}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: idx * 0.06, type: "spring", stiffness: 280, damping: 20 }}
              className={`absolute ${orbitCoords[idx % orbitCoords.length]}`}
            >
              <StickerImg src={s.imageUrl} alt={s.label} size={74} rotate={idx % 2 === 0 ? -9 : 8} />
            </motion.div>
          ))}

          <div className="relative z-10">
            <AvatarCircle companion={companion} size={116} ring />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Upload companion avatar"
              className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-[#E07A5F] text-white flex items-center justify-center border-2 border-white shadow-md cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
          {sharedMoments.length} {tr("timesTogether").toUpperCase()} ·{" "}
          {tr("since", { date: formatMonthShort(companion.sinceDate) })}
        </p>
        <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#3D405B] mt-0.5 leading-tight">
          {companion.name}
        </h1>
        <p className="font-hand text-[22px] text-[#575A76] leading-tight mt-0.5">
          &ldquo;{companion.quote}&rdquo;
        </p>
      </section>

      {/* 3-Column Stats Cards */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="pd-card-sm p-3.5 text-center">
          <div className="text-[22px] font-extrabold text-[#3D405B] leading-none">
            {sharedMoments.length}
          </div>
          <div className="text-[10.5px] font-semibold text-[#6D708A] mt-1">
            {tr("timesTogether")}
          </div>
        </div>
        <div className="pd-card-sm p-3.5 text-center">
          <div className="text-[22px] font-extrabold text-[#3D405B] leading-none">
            {uniquePlaces.size}
          </div>
          <div className="text-[10.5px] font-semibold text-[#6D708A] mt-1">
            {tr("places")}
          </div>
        </div>
        <div className="pd-card-sm p-3.5 text-center">
          <div className="text-[22px] font-extrabold text-[#E07A5F] leading-none">
            {totalSaves}
          </div>
          <div className="text-[10.5px] font-semibold text-[#6D708A] mt-1 capitalize">
            {tr("saves")}
          </div>
        </div>
      </section>

      {/* WHERE IT STARTED */}
      {firstMoment && (
        <section className="pd-card p-4">
          <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
            {tr("whereItStarted")}
          </p>
          <div className="flex items-center justify-between gap-2 mt-1.5">
            <div className="min-w-0">
              <h2 className="text-[16px] font-extrabold text-[#3D405B] truncate">
                {firstMoment.placeName}
              </h2>
              <p className="text-[11.5px] text-[#6D708A]">
                {formatFullDate(firstMoment.date, lang)} ·{" "}
                {formatMonthsAgo(firstMoment.date, todayLocalDate(), lang)}
              </p>
            </div>
            <PlaceBadge
              initials={firstMoment.placeInitials}
              color={firstMoment.placeColor}
              size={30}
            />
          </div>
          <div className="pd-tray mt-3 px-3 py-3 flex items-center justify-around gap-2">
            {firstMoment.saves.slice(0, 3).map((s, i) => (
              <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={76} rotate={i % 2 === 0 ? -3 : 3} />
            ))}
          </div>
        </section>
      )}

      {/* YOUR USUAL TOGETHER */}
      {(companion.usualImageUrl || topPlace) && (
        <section className="pd-card p-4 flex items-center gap-3.5">
          <div className="w-[78px] h-[78px] rounded-2xl overflow-hidden bg-[#F7EFD9] shrink-0 shadow-sm flex items-center justify-center">
            {companion.usualImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={companion.usualImageUrl}
                alt={companion.usualTitle ?? companion.name}
                className="w-full h-full object-cover"
              />
            ) : topPlace?.img ? (
              <StickerImg src={topPlace.img} alt={topPlace.name} size={68} />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
              {tr("yourUsualTogether")}
            </p>
            <h3 className="text-[16px] font-extrabold text-[#3D405B] mt-0.5 truncate">
              {companion.usualTitle ?? topPlace?.name}
            </h3>
            {topPlace && (
              <p className="text-[11.5px] text-[#6D708A] mt-0.5">
                {topPlace.name} · {topPlace.count}× together · {formatShortDate(topPlace.lastDate, lang)}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Shared moments list */}
      {sharedMoments.length > 0 && (
        <section className="space-y-2.5 pt-1">
          <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#6D708A] uppercase px-1">
            {tr("sharedMoments")}
          </p>
          <div className="pd-card divide-y divide-[#ECE6CE] overflow-hidden">
            {sharedMoments.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => openMomentDetail(m.id)}
                className="w-full p-3.5 flex items-center justify-between gap-2 text-left hover:bg-[#FCF8EC] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlaceBadge initials={m.placeInitials} color={m.placeColor} size={28} />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-extrabold text-[#3D405B] truncate">
                      {m.placeName}
                    </p>
                    <p className="text-[11px] text-[#6D708A]">
                      {formatShortDate(m.date, lang)} · {formatTime12h(m.time)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center -space-x-3 shrink-0">
                  {m.saves.slice(0, 3).map((s) => (
                    <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={42} />
                  ))}
                  <ChevronRight className="w-4 h-4 text-[#9193A8] ml-3" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Edit Modal */}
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
                <h3 className="text-[17px] font-extrabold text-[#3D405B]">
                  {tr("edit")} {companion.name}
                </h3>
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
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F1DE] text-[14px] font-semibold outline-none focus:ring-2 focus:ring-[#E07A5F]/30"
              />
              <input
                type="text"
                value={editQuote}
                onChange={(e) => setEditQuote(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F1DE] text-[14px] outline-none focus:ring-2 focus:ring-[#E07A5F]/30"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#E07A5F] text-white text-[14px] font-bold shadow-md cursor-pointer"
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
