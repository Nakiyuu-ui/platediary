"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Settings, Sparkles } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { cn, formatMonthShort, formatMonthYear } from "@/lib/utils";
import { StickerImg } from "@/components/ui/StickerImg";
import { ServedStoryModal } from "@/components/you/ServedStoryModal";

type PeriodFilter = "all" | "year" | "month";

export default function YouPage() {
  const {
    moments,
    companions,
    lang,
    tr,
    openSettings,
    openSaveDetail,
  } = useDiary();

  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<{ text: string; saveIds: Array<{ mId: string; sId: string; img: string; label: string }> } | null>(null);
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

  const firstMoment = moments[moments.length - 1];
  const totalSafe = Math.max(1, saves.length);

  // Story cards matching Slide 9
  const storyCards = useMemo(() => {
    const year2026 = moments.filter((m) => m.date.startsWith("2026"));
    const dec2026 = moments.filter((m) => m.date.startsWith("2026-12"));
    const nov2026 = moments.filter((m) => m.date.startsWith("2026-11"));
    return [
      {
        id: "year-2026",
        eyebrow: "YOUR YEAR",
        title: "2026",
        moments: year2026,
      },
      {
        id: "2026-12",
        eyebrow: "2026",
        title: formatMonthYear("2026-12", lang).split(" ")[0],
        moments: dec2026,
      },
      {
        id: "2026-11",
        eyebrow: "2026",
        title: formatMonthYear("2026-11", lang).split(" ")[0],
        moments: nov2026,
      },
    ];
  }, [moments, lang]);

  // Zero-API-key local smart Ask PlateDiary engine (NO calorie queries!)
  const runLocalQuery = (raw: string) => {
    const q = raw.trim().toLowerCase();
    if (!q) return;
    setQuestion(raw);

    const allPairs = moments.flatMap((m) => m.saves.map((s) => ({ m, s })));

    // Check companion name match
    const matchedComp = companions.find((c) => q.includes(c.name.toLowerCase()));
    if (matchedComp) {
      const shared = moments.filter((m) => m.companionIds.includes(matchedComp.id));
      const items = shared.flatMap((m) => m.saves.map((s) => ({ mId: m.id, sId: s.id, img: s.imageUrl, label: s.label }))).slice(0, 4);
      setAnswer({
        text: `You shared ${shared.length} tables with ${matchedComp.name} across ${new Set(shared.map((m) => m.placeId)).size} places.`,
        saveIds: items,
      });
      return;
    }

    // Check "most" / "favorite" / "usual" / "spot"
    if (q.includes("most") || q.includes("spot") || q.includes("place") || q.includes("kerap")) {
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
          text: `Your top spot is ${top.name} with ${top.count} saved bites so far!`,
          saveIds: top.items.slice(0, 4).map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
        });
        return;
      }
    }

    // Check drink/matcha/coffee
    if (q.includes("drink") || q.includes("matcha") || q.includes("coffee") || q.includes("minum")) {
      const drinks = allPairs.filter(
        (x) => x.s.category === "drink" || x.s.label.toLowerCase().includes("matcha") || x.s.label.toLowerCase().includes("coffee")
      );
      setAnswer({
        text: `You saved ${drinks.length} drinks — iced Spanish lattes and matcha oat lattes are your clear favorites.`,
        saveIds: drinks.slice(0, 4).map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
      return;
    }

    // Check "december" / "this month" / "what did i eat"
    if (q.includes("december") || q.includes("month") || q.includes("eat") || q.includes("makan")) {
      const dec = allPairs.filter((x) => x.m.date.startsWith("2026-12"));
      const placesCount = new Set(dec.map((x) => x.m.placeId)).size;
      setAnswer({
        text: `In December you saved ${dec.length} bites across ${placesCount} spots — highlight picks include ${dec.slice(0, 3).map((x) => x.s.label).join(", ")}.`,
        saveIds: dec.slice(0, 4).map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
      return;
    }

    // Keyword search fallback across labels, notes, places, tags
    const matches = allPairs.filter(
      (x) =>
        x.s.label.toLowerCase().includes(q) ||
        x.m.placeName.toLowerCase().includes(q) ||
        x.s.tags.some((t) => t.toLowerCase().includes(q)) ||
        (x.m.notes ?? "").toLowerCase().includes(q)
    );
    if (matches.length > 0) {
      setAnswer({
        text: `Found ${matches.length} saved memories matching "${raw}".`,
        saveIds: matches.slice(0, 4).map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
    } else {
      setAnswer({
        text: `No direct match for "${raw}" yet — try asking about Aisyah, December, matcha, or your most visited spot.`,
        saveIds: allPairs.slice(0, 3).map((x) => ({ mId: x.m.id, sId: x.s.id, img: x.s.imageUrl, label: x.s.label })),
      });
    }
  };

  const quickPrompts = [
    lang === "ms" ? "Apa saya makan bulan ini?" : "What did I eat this month?",
    lang === "ms" ? "Tempat paling kerap pergi?" : "Which spot did I visit most?",
    lang === "ms" ? "Momen bersama Aisyah" : "Show my memories with Aisyah",
  ];

  return (
    <div className="px-4 pt-6 pb-8 space-y-5">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#17203A] leading-tight">
            {tr("youTitle")}
          </h1>
          <p className="text-[13px] text-[#66708A] mt-0.5">{tr("youSubtitle")}</p>
        </div>
        <button
          type="button"
          onClick={openSettings}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#17203A] text-[12px] font-bold shadow-sm cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-[#2D4BA6]" />
          {tr("arrange")}
        </button>
      </header>

      {/* Time filter pills */}
      <div className="bg-[#E8EAF6] rounded-full p-1 inline-flex items-center gap-1">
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
              "px-3.5 py-1.5 rounded-full text-[11.5px] font-bold transition-all cursor-pointer",
              period === p ? "bg-white text-[#2D4BA6] shadow-sm" : "text-[#66708A]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Summary Hero Card */}
      <section className="pd-card p-5 relative overflow-hidden">
        <div className="relative z-10 max-w-[68%]">
          <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#2D4BA6] uppercase">
            {firstMoment ? tr("since", { date: formatMonthShort(firstMoment.date) }) : "PLATEDIARY"}
          </p>
          <div className="mt-1">
            <span className="text-[36px] font-extrabold tracking-[-0.03em] text-[#17203A] leading-none">
              {saves.length}
            </span>
            <span className="ml-1.5 text-[12px] font-extrabold tracking-[0.08em] text-[#66708A] uppercase">
              {tr("saves")}
            </span>
          </div>
          <p className="text-[12px] font-bold text-[#66708A] mt-1">
            {filteredMoments.length} {tr("moments")} · {placeCount} {tr("places").toLowerCase()}
          </p>
        </div>

        {/* Layered floating drink stickers on right */}
        {saves.length > 0 && (
          <div className="absolute -right-2 top-3 flex items-center -space-x-7 pointer-events-none">
            {saves.slice(0, 2).map((s, i) => (
              <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={96} rotate={i === 0 ? -8 : 8} />
            ))}
          </div>
        )}

        {/* 3-tone blue segmented bar */}
        <div className="mt-5 relative z-10">
          <div className="w-full h-3 rounded-full bg-[#ECEFFB] overflow-hidden flex">
            {foodCount > 0 && (
              <div style={{ width: `${(foodCount / totalSafe) * 100}%` }} className="bg-[#2D4BA6] h-full" />
            )}
            {drinkCount > 0 && (
              <div style={{ width: `${(drinkCount / totalSafe) * 100}%` }} className="bg-[#5D7FD6] h-full" />
            )}
            {otherCount > 0 && (
              <div style={{ width: `${(otherCount / totalSafe) * 100}%` }} className="bg-[#A5BAEE] h-full" />
            )}
          </div>
          <div className="flex items-center gap-4 mt-2.5 text-[11px] font-semibold text-[#525E7A]">
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-full bg-[#2D4BA6] inline-block" />
              {foodCount} {tr("food")}
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-full bg-[#5D7FD6] inline-block" />
              {drinkCount} {tr("drinks")}
            </span>
            <span className="flex items-center gap-1.5">
              <i className="w-2.5 h-2.5 rounded-full bg-[#A5BAEE] inline-block" />
              {otherCount} {tr("others")}
            </span>
          </div>
        </div>
      </section>

      {/* SERVED Story Cards */}
      <section className="space-y-2.5">
        <div>
          <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#2D4BA6] uppercase">
            {tr("servedTitle")}
          </p>
          <p className="text-[12px] text-[#66708A]">{tr("servedSubtitle")}</p>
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
                className="h-[172px] rounded-[20px] bg-gradient-to-b from-[#2D4BA6] to-[#172863] text-white p-3 flex flex-col justify-between text-left shadow-[0_12px_24px_-10px_rgba(45,75,166,0.52)] relative overflow-hidden cursor-pointer"
              >
                <div className="flex gap-1">
                  <span className="h-0.5 flex-1 bg-white/75 rounded-full" />
                  <span className="h-0.5 flex-1 bg-white/30 rounded-full" />
                  <span className="h-0.5 flex-1 bg-white/30 rounded-full" />
                </div>

                <div className="flex -space-x-4 justify-center my-1">
                  {cardSaves.map((s, idx) => (
                    <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={48} rotate={idx === 0 ? -8 : 8} />
                  ))}
                </div>

                <div className="leading-none">
                  <span className="text-[8px] font-bold tracking-[0.14em] text-[#C2D4FF] block">
                    {card.eyebrow}
                  </span>
                  <span className="text-[16px] font-extrabold block mt-0.5 truncate">
                    {card.title}
                  </span>
                  <span className="font-hand text-[17px] text-[#FFDFA3] leading-none block">
                    served.
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* ASK PLATEDIARY (local zero-key search engine) */}
      <section className="pd-card p-4 space-y-3">
        <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#2D4BA6] uppercase flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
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
            placeholder={tr("askPlaceholder")}
            className="flex-1 px-4 py-2.5 rounded-full bg-[#F4F5FC] text-[13px] outline-none focus:ring-2 focus:ring-[#2D4BA6]/30"
          />
          <button
            type="submit"
            aria-label="Ask PlateDiary"
            className="w-10 h-10 rounded-full bg-[#2D4BA6] text-white flex items-center justify-center shrink-0 shadow-md cursor-pointer"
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
              className="w-full text-left text-[12px] font-semibold text-[#525E7A] hover:text-[#2D4BA6] flex items-center gap-1.5 py-1 cursor-pointer"
            >
              <span className="text-[#2D4BA6]">→</span>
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
              <p className="text-[12.5px] font-semibold text-[#17203A] leading-snug">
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
