"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, MapPin, Stamp, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { formatMonthShort, formatShortDate } from "@/lib/utils";
import { PlaceBadge } from "@/components/ui/PlaceBadge";
import { StickerImg } from "@/components/ui/StickerImg";
import { MapView } from "@/components/table/MapView";

export default function StampsPage() {
  const { places, moments, unstampedMoments, lang, tr, stampPlace } = useDiary();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const enrichedPlaces = useMemo(() => {
    return places.map((p) => {
      const visits = moments.filter((m) => m.placeId === p.id);
      const saves = visits.flatMap((v) => v.saves);
      const latestDate = visits[0]?.date ?? p.firstVisited;
      return { place: p, visits, saves, latestDate };
    });
  }, [places, moments]);

  const stamped = enrichedPlaces.filter((e) => e.place.isStamped);
  const unstampedPlaces = enrichedPlaces.filter((e) => !e.place.isStamped && e.visits.length > 0);
  const regular = [...stamped].sort((a, b) => b.visits.length - a.visits.length)[0];
  const newest = [...stamped].sort((a, b) =>
    b.place.firstVisited.localeCompare(a.place.firstVisited)
  )[0];

  const totalVisits = stamped.reduce((n, e) => n + e.visits.length, 0);
  const regularsCount = stamped.filter((e) => e.visits.length >= 2).length;
  const triedOnceCount = stamped.filter((e) => e.visits.length <= 1).length;

  return (
    <div className="px-4 pt-6 pb-8 space-y-4">
      <header>
        <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
          {tr("stampsHeaderStats", { total: stamped.length, newYear: stamped.length })}
        </p>
        <h1 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#3D405B] leading-tight mt-0.5">
          {tr("stampsTitle")}
        </h1>
        <p className="text-[13px] text-[#6D708A] leading-snug mt-1">
          {tr("stampsSubtitle")}
        </p>
      </header>

      {/* Unstamped banner */}
      {unstampedPlaces.length > 0 && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="w-full pd-card-sm p-3.5 flex items-center justify-between gap-3 text-left border border-[#E07A5F]/12 hover:bg-[#FCF8EC] cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-[#FDECE6] text-[#E07A5F] flex items-center justify-center shrink-0">
              <Stamp className="w-4 h-4" strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-extrabold text-[#3D405B]">
                {tr("unstampedBanner", { count: unstampedMoments.length })}
              </p>
              <p className="text-[11px] font-medium text-[#E07A5F]">
                {tr("unstampedCta")}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#E07A5F] shrink-0" />
        </button>
      )}

      {/* YOUR REGULAR postage stamp hero */}
      {regular && (
        <Link
          href={`/stamps/${regular.place.id}`}
          className="block rounded-[26px] p-4 bg-gradient-to-br from-[#FAF2DC] via-[#FFFDF7] to-[#F2E9CF] shadow-[0_10px_28px_-12px_rgba(61,64,91,0.22)] border border-white"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              {/* Green serrated postage stamp */}
              <div className="postage-stamp shrink-0 -rotate-3">
                <div
                  style={{ backgroundColor: regular.place.color }}
                  className="w-[66px] h-[78px] rounded-[2px] p-1.5 flex flex-col justify-between text-white relative overflow-hidden"
                >
                  <div className="flex items-center justify-between text-[8px] font-extrabold tracking-widest opacity-90">
                    <span>{regular.place.countryCode}</span>
                    <span>★</span>
                  </div>
                  <div className="text-[9px] font-extrabold leading-[1.1] uppercase line-clamp-2">
                    {regular.place.name}
                  </div>
                  <div className="text-[7px] font-semibold opacity-80 border-t border-white/30 pt-0.5">
                    {formatMonthShort(regular.place.firstVisited)}
                  </div>
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
                  {tr("yourRegular")}
                </p>
                <h2 className="text-[18px] font-extrabold text-[#3D405B] leading-tight mt-0.5 truncate">
                  {regular.place.name}
                </h2>
                <p className="text-[11.5px] font-medium text-[#6D708A] mt-0.5">
                  {regular.visits.length} {tr("visits").toLowerCase()} ·{" "}
                  {tr("since", { date: formatMonthShort(regular.place.firstVisited) }).toLowerCase()}
                </p>
                <div className="flex items-center -space-x-2.5 mt-2">
                  {regular.saves.slice(0, 3).map((s) => (
                    <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={46} />
                  ))}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#E07A5F] shrink-0 mt-1" />
          </div>
        </Link>
      )}

      {/* 3 Stat Cards */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="pd-card-sm p-3.5 text-center">
          <div className="text-[22px] font-extrabold text-[#3D405B] leading-none">{totalVisits}</div>
          <div className="text-[10.5px] font-semibold text-[#6D708A] mt-1">{tr("visits")}</div>
        </div>
        <div className="pd-card-sm p-3.5 text-center">
          <div className="text-[22px] font-extrabold text-[#E07A5F] leading-none">{regularsCount}</div>
          <div className="text-[10.5px] font-semibold text-[#6D708A] mt-1">{tr("regulars")}</div>
        </div>
        <div className="pd-card-sm p-3.5 text-center">
          <div className="text-[22px] font-extrabold text-[#3D405B] leading-none">{triedOnceCount}</div>
          <div className="text-[10.5px] font-semibold text-[#6D708A] mt-1">{tr("triedOnce")}</div>
        </div>
      </section>

      {/* NEWEST STAMP */}
      {newest && (
        <Link href={`/stamps/${newest.place.id}`} className="pd-card p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PlaceBadge initials={newest.place.initials} color={newest.place.color} size={40} />
            <div className="min-w-0">
              <p className="text-[9.5px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
                {tr("newestStamp")}
              </p>
              <h3 className="text-[15px] font-extrabold text-[#3D405B] truncate">
                {newest.place.name}
              </h3>
              <p className="text-[11px] text-[#6D708A] truncate">
                {formatShortDate(newest.latestDate, lang)} · {newest.place.category}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#9193A8] shrink-0" />
        </Link>
      )}

      {/* Embedded Map Card */}
      <section className="pd-card p-3 space-y-2.5">
        <MapView embedded heightClass="h-[190px]" />
        <div className="flex items-center justify-between px-1">
          <span className="text-[11.5px] font-semibold text-[#6D708A] flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#E07A5F]" />
            Seri Manjung, Perak · {places.length} {lang === "en" ? "spots" : "port"}
          </span>
          <Link
            href="/?tab=map"
            className="px-3 py-1 rounded-full bg-[#FDECE6] text-[#E07A5F] text-[11px] font-bold hover:bg-[#F9DDD3]"
          >
            {tr("enlargeMap")}
          </Link>
        </div>
      </section>

      {/* All Stamps Grid */}
      <section className="space-y-2.5">
        <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#6D708A] uppercase px-1">
          {tr("allStamps")}
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {stamped.map(({ place, visits, saves }) => (
            <Link
              key={place.id}
              href={`/stamps/${place.id}`}
              className="pd-card-sm p-3 flex flex-col justify-between gap-2 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-2">
                <PlaceBadge initials={place.initials} color={place.color} size={30} />
                <div className="min-w-0">
                  <p className="text-[12.5px] font-extrabold text-[#3D405B] truncate">
                    {place.name}
                  </p>
                  <p className="text-[10px] font-semibold text-[#7F8199]">
                    {visits.length} {tr("visits").toLowerCase()}
                  </p>
                </div>
              </div>
              {saves.length > 0 && (
                <div className="flex items-center -space-x-2.5">
                  {saves.slice(0, 3).map((s) => (
                    <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={42} />
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* One-Tap Stamp Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#3D405B]/40 backdrop-blur-[2px] flex items-end justify-center p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="w-full max-w-[398px] bg-[#FFFDF7] rounded-[26px] p-5 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[17px] font-extrabold text-[#3D405B]">
                  {tr("unstampedCta")}
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label={tr("close")}
                  className="w-8 h-8 rounded-full bg-[#F4EFDC] flex items-center justify-center text-[#6D708A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2">
                {unstampedPlaces.map(({ place, visits }) => (
                  <div
                    key={place.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#F4F1DE]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlaceBadge initials={place.initials} color={place.color} size={32} />
                      <div className="min-w-0">
                        <p className="text-[13px] font-extrabold text-[#3D405B] truncate">
                          {place.name}
                        </p>
                        <p className="text-[11px] text-[#6D708A]">{visits.length} lepak</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await stampPlace(place.id);
                        if (unstampedPlaces.length <= 1) setDrawerOpen(false);
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#E07A5F] text-white text-[11.5px] font-bold cursor-pointer shrink-0"
                    >
                      Cop!
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
