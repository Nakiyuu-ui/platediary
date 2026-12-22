"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Search, Settings } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { formatKcal, sumMomentCalories } from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { cn, formatMonthShort, formatMonthYear } from "@/lib/utils";
import { StickerImg } from "@/components/ui/StickerImg";
import { ServedStoryModal } from "@/components/you/ServedStoryModal";

type PeriodFilter = "all" | "year" | "month";

export default function YouPage() {
  const { moments, companions, lang, tr, openSettings, openSaveDetail } = useDiary();
  const calorieOn = useCalorieTracking();

  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<{
    text: string;
    saveIds: Array<{ mId: string; sId: string; img: string; label: string }>;
  } | null>(null);
  const [activeStory, setActiveStory] = useState<{
    title: string;
    subtitle: string;
    momentIds: string[];
  } | null>(null);

  const filteredMoments = useMemo(() => {
    if (period === "month") return moments.filter((m) => m.date.startsWith("2026-12"));
    if (period === "year") return moments.filter((m) => m.date.startsWith("2026"));
    return moments;
  }, [moments, period]);

  const saves = useMemo(() => filteredMoments.flatMap((m) => m.saves), [filteredMoments]);
  const foodCount = saves.filter((s) => s.category === "food").length;
  const drinkCount = saves.filter((s) => s.category === "drink").length;
  const otherCount = saves.filter((s) => s.category === "other").length;
  const placeCount = new Set(filteredMoments.map((m) => m.placeId)).size;
  const totalCalories = useMemo(
    () => filteredMoments.reduce((n, m) => n + sumMomentCalories(m), 0),
    [filteredMoments]
  );
  const avgMealCalories =
    filteredMoments.length > 0 ? Math.round(totalCalories / filteredMoments.length) : 0;

  const firstMoment = moments[moments.length - 1];
  const totalSafe = Math.max(1, saves.length);

  const storyCards = useMemo(() => {
    const year2026 = moments.filter((m) => m.date.startsWith("2026"));
    const dec2026 = moments.filter((m) => m.date.startsWith("2026-12"));
    const nov2026 = moments.filter((m) => m.date.startsWith("2026-11"));
    return [
      { id: "year-2026", eyebrow: lang === "en" ? "YOUR YEAR" : "TAHUN KOME", title: "2026", moments: year2026 },
      { id: "2026-12", eyebrow: "2026", title: formatMonthYear("2026-12", lang).split(" ")[0], moments: dec2026 },
      { id: "2026-11", eyebrow: "2026", title: formatMonthYear("2026-11", lang).split(" ")[0], moments: nov2026 },
    ];
  }, [moments, lang]);

  const runLocalQuery = (raw: string) => {
    const q = raw.trim().toLowerCase();
    if (!q) return;
    setQuestion(raw);

    const allPairs = moments.flatMap((m) => m.saves.map((s) => ({ m, s })));

    if (q.includes("kalori") || q.includes("calorie") || q.includes("diet") || q.includes("kcal")) {
      const lowCal = [...allPairs]
        .filter((x) => typeof x.s.calories === "number")
        .sort((a, b) => (a.s.calories ?? 0) - (b.s.calories ?? 0))
        .slice(0, 4);
      setAnswer({
        text:
          lang === "en"
            ? `Avg meal is ${formatKcal(avgMealCalories)}. Lightest picks: ${lowCal.slice(0, 2).map((x) => `${x.s.label} (${x.s.calories} kcal)`).join(", ")}.`
            : `Purata satu meja ialah ${formatKcal(avgMealCalories)} — pilihan ringan diet kome: ${lowCal.slice(0, 2).map((x) => `${x.s.label} (${x.s.calories} kcal)`).join(", ")}.`,
        saveIds: lowCal.map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
      return;
    }

    const matchedComp = companions.find((c) => q.includes(c.name.toLowerCase()));
    if (matchedComp) {
      const shared = moments.filter((m) => m.companionIds.includes(matchedComp.id));
      const items = shared
        .flatMap((m) => m.saves.map((s) => ({ mId: m.id, sId: s.id, img: s.imageUrl, label: s.label })))
        .slice(0, 4);
      setAnswer({
        text:
          lang === "prk"
            ? `Kome dah lepak ${shared.length} kali ngan ${matchedComp.name} kat ${new Set(shared.map((m) => m.placeId)).size} port berbeza beno!`
            : `You shared ${shared.length} tables with ${matchedComp.name} across ${new Set(shared.map((m) => m.placeId)).size} places.`,
        saveIds: items,
      });
      return;
    }

    if (q.includes("most") || q.includes("spot") || q.includes("place") || q.includes("kerap") || q.includes("port")) {
      const counts = new Map<string, { name: string; count: number; items: typeof allPairs }>();
      for (const p of allPairs) {
        const cur = counts.get(p.m.placeId) ?? { name: p.m.placeName, count: 0, items: [] };
        cur.count += 1;
        cur.items.push(p);
        counts.set(p.m.placeId, cur);
      }
      const top = Array.from(counts.values()).sort((a, b) => b.count - a.count)[0];
      if (top) {
        setAnswer({
          text:
            lang === "prk"
              ? `Port paling kerap kome terjah ialah ${top.name} — dah ${top.count} gambo tersimpan beno!`
              : `Your top spot is ${top.name} with ${top.count} saved bites so far!`,
          saveIds: top.items
            .slice(0, 4)
            .map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
        });
        return;
      }
    }

    if (q.includes("drink") || q.includes("teh") || q.includes("minum") || q.includes("sejuk")) {
      const drinks = allPairs.filter(
        (x) =>
          x.s.category === "drink" ||
          x.s.label.toLowerCase().includes("teh") ||
          x.s.label.toLowerCase().includes("cendol")
      );
      setAnswer({
        text:
          lang === "prk"
            ? `Mike dah simpan ${drinks.length} air sedap — pilihan diet rendah gula memang bijak yob!`
            : `You saved ${drinks.length} drinks so far.`,
        saveIds: drinks
          .slice(0, 4)
          .map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
      return;
    }

    if (q.includes("disember") || q.includes("december") || q.includes("bulan") || q.includes("month") || q.includes("makan")) {
      const dec = allPairs.filter((x) => x.m.date.startsWith("2026-12"));
      const placesCount = new Set(dec.map((x) => x.m.placeId)).size;
      setAnswer({
        text:
          lang === "prk"
            ? `Bulan Disember ni kome balun ${dec.length} gambo kat ${placesCount} port Seri Manjung — antaranya ${dec.slice(0, 3).map((x) => x.s.label).join(", ")}.`
            : `In December you saved ${dec.length} bites across ${placesCount} Seri Manjung spots.`,
        saveIds: dec
          .slice(0, 4)
          .map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
      return;
    }

    const matches = allPairs.filter(
      (x) =>
        x.s.label.toLowerCase().includes(q) ||
        x.m.placeName.toLowerCase().includes(q) ||
        x.s.tags.some((t) => t.toLowerCase().includes(q)) ||
        (x.m.notes ?? "").toLowerCase().includes(q)
    );
    if (matches.length > 0) {
      setAnswer({
        text:
          lang === "prk"
            ? `Jumpa ${matches.length} kenangan pasal "${raw}" yob!`
            : `Found ${matches.length} saved memories matching "${raw}".`,
        saveIds: matches
          .slice(0, 4)
          .map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
    } else {
      setAnswer({
        text:
          lang === "prk"
            ? `Takde jumpa "${raw}" lagi yob — terai tanya pasal Aina Najwa, Swissomelt, Nasi Kandar MJ, atau kalori.`
            : `No match for "${raw}" yet.`,
        saveIds: allPairs
          .slice(0, 3)
          .map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
    }
  };

  const quickPrompts =
    lang === "prk"
      ? [
          ...(calorieOn ? ["Semak kalori diet kome"] : ["Apa kome makan bulan ni?"]),
          "Port mana paling kerap terjah?",
          "Lepak ngan Aina Najwa",
        ]
      : lang === "ms"
        ? [
            ...(calorieOn ? ["Semak kalori diet saya"] : ["Apa saya makan bulan ini?"]),
            "Tempat paling kerap pergi?",
            "Momen bersama Aina Najwa",
          ]
        : [
            ...(calorieOn ? ["Check my diet calories"] : ["What did I eat this month?"]),
            "Which spot did I visit most?",
            "Show my memories with Aina Najwa",
          ];

  return (
    <div className="px-4 pt-6 pb-8 space-y-5">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#3D405B] leading-tight">
            {tr("youTitle")}
          </h1>
          <p className="text-[13px] text-[#575A76] mt-0.5">{tr("youSubtitle")}</p>
        </div>
        <button
          type="button"
          onClick={openSettings}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFFDF7] text-[#3D405B] text-[12px] font-bold shadow-sm cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-[#E07A5F]" />
          {tr("arrange")}
        </button>
      </header>

      <div className="bg-[#EAE4CE] rounded-full p-1 inline-flex items-center gap-1">
        {(
          [
            ["all", tr("allTime")],
            ["year", tr("thisYear")],
            ["month", tr("thisMonth")],
          ] as Array<[PeriodFilter, string]>
        ).map(([p, label]) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-[11.5px] font-bold transition-colors cursor-pointer",
              period === p ? "bg-[#FFFDF7] text-[#A8452D] shadow-sm" : "text-[#575A76]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Summary Hero Card */}
      <section className="pd-card p-5 relative overflow-hidden">
        <div className="relative z-10 max-w-[68%]">
          <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#A8452D] uppercase">
            {firstMoment ? tr("since", { date: formatMonthShort(firstMoment.date, lang) }) : "MAKANPADIA."}
          </p>
          <div className="mt-1">
            <span className="text-[36px] font-extrabold tracking-[-0.03em] text-[#3D405B] leading-none">
              {saves.length}
            </span>
            <span className="ml-1.5 text-[12px] font-extrabold tracking-[0.08em] text-[#575A76] uppercase">
              {tr("saves")}
            </span>
          </div>
          <p className="text-[12px] font-bold text-[#575A76] mt-1">
            {filteredMoments.length} {tr("moments")} · {placeCount} {tr("places").toLowerCase()}
          </p>
          {calorieOn && avgMealCalories > 0 && (
            <p className="text-[11px] font-extrabold text-[#3F735B] mt-1 tabular-nums">
              {lang === "en"
                ? `Avg ${formatKcal(avgMealCalories)} / meal`
                : `Purata ${formatKcal(avgMealCalories)} / meja`}
            </p>
          )}
        </div>

        {saves.length > 0 && (
          <div className="absolute -right-2 top-3 flex items-center -space-x-7 pointer-events-none">
            {saves.slice(0, 2).map((s, i) => (
              <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={96} rotate={i === 0 ? -8 : 8} />
            ))}
          </div>
        )}

        {/* 3-tone warm retro category bar */}
        <div className="mt-5 relative z-10">
          <div className="w-full h-3 rounded-full bg-[#ECE6CE] overflow-hidden flex">
            {foodCount > 0 && (
              <div style={{ width: `${(foodCount / totalSafe) * 100}%` }} className="bg-[#E07A5F] h-full" />
            )}
            {drinkCount > 0 && (
              <div style={{ width: `${(drinkCount / totalSafe) * 100}%` }} className="bg-[#81B29A] h-full" />
            )}
            {otherCount > 0 && (
              <div style={{ width: `${(otherCount / totalSafe) * 100}%` }} className="bg-[#F2CC8F] h-full" />
            )}
          </div>
          <div className="flex items-center gap-4 mt-2.5 text-[11px] font-semibold text-[#575A76]">
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-full bg-[#E07A5F] inline-block" />
              {foodCount} {tr("food")}
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-full bg-[#81B29A] inline-block" />
              {drinkCount} {tr("drinks")}
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-full bg-[#F2CC8F] inline-block" />
              {otherCount} {tr("others")}
            </span>
          </div>
        </div>
      </section>

      {/* Twilight Indigo DAH HIDANG Story Cards */}
      <section className="space-y-2.5">
        <div>
          <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
            {tr("servedTitle")}
          </p>
          <p className="text-[12px] text-[#6D708A]">{tr("servedSubtitle")}</p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {storyCards.map((card) => {
            const cardSaves = card.moments.flatMap((m) => m.saves).slice(0, 2);
            return (
              <motion.button
                key={card.id}
                type="button"
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.96 }}
                onClick={() =>
                  setActiveStory({
                    title: card.title,
                    subtitle: card.eyebrow,
                    momentIds: card.moments.map((m) => m.id),
                  })
                }
                className="h-[172px] rounded-[20px] bg-gradient-to-b from-[#3D405B] to-[#26283B] text-white p-3 flex flex-col justify-between text-left shadow-[0_12px_24px_-10px_rgba(61,64,91,0.52)] relative overflow-hidden cursor-pointer"
              >
                <div className="flex gap-1">
                  <span className="h-0.5 flex-1 bg-[#F2CC8F] rounded-full" />
                  <span className="h-0.5 flex-1 bg-white/30 rounded-full" />
                  <span className="h-0.5 flex-1 bg-white/30 rounded-full" />
                </div>

                <div className="flex -space-x-4 justify-center my-1">
                  {cardSaves.map((s, idx) => (
                    <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={48} rotate={idx === 0 ? -8 : 8} />
                  ))}
                </div>

                <div className="leading-none">
                  <span className="text-[8px] font-bold tracking-[0.14em] text-[#F2CC8F] block">
                    {card.eyebrow}
                  </span>
                  <span className="text-[15px] font-extrabold block mt-0.5 truncate">
                    {card.title}
                  </span>
                  <span className="font-hand text-[17px] text-[#E07A5F] leading-none block">
                    {lang === "en" ? "served." : "dah hidang."}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Ask MakanPaDia */}
      <section className="pd-card p-4 space-y-3">
        <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#A8452D] uppercase flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5" />
          {tr("askTitle")}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runLocalQuery(question);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            aria-label={tr("askPlaceholder")}
            placeholder={tr("askPlaceholder")}
            className="flex-1 px-4 py-2.5 rounded-full bg-[#F4F1DE] text-[13px] text-[#3D405B] outline-none focus:ring-2 focus:ring-[#E07A5F]/35"
          />
          <button
            type="submit"
            aria-label="Ask MakanPaDia"
            className="w-10 h-10 rounded-full bg-[#E07A5F] text-white flex items-center justify-center shrink-0 shadow-md cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="space-y-1.5">
          {quickPrompts.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => runLocalQuery(qp)}
              className="w-full text-left text-[12px] font-semibold text-[#575A76] hover:text-[#E07A5F] flex items-center gap-1.5 py-1 cursor-pointer"
            >
              <span className="text-[#E07A5F]">→</span>
              <span>{qp}</span>
            </button>
          ))}
        </div>

        <AnimatePresence>
          {answer && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="pd-tray p-3.5 space-y-2.5"
            >
              <p className="text-[12.5px] font-semibold text-[#3D405B] leading-snug">
                {answer.text}
              </p>
              {answer.saveIds.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {answer.saveIds.map((it) => (
                    <StickerImg
                      key={it.sId}
                      src={it.img}
                      alt={it.label}
                      size={56}
                      onClick={() => openSaveDetail(it.mId, it.sId)}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <AnimatePresence>
        {activeStory && (
          <ServedStoryModal
            title={activeStory.title}
            subtitle={activeStory.subtitle}
            momentIds={activeStory.momentIds}
            onClose={() => setActiveStory(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
