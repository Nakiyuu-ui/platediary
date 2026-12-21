"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { BADGE_COLORS, cn, formatRelativeLabel, todayLocalDate, uid } from "@/lib/utils";
import { AvatarCircle } from "@/components/ui/AvatarCircle";
import { StickerImg } from "@/components/ui/StickerImg";

type SortMode = "most" | "latest" | "az";

export function CompanionsView() {
  const { companions, moments, lang, tr, saveCompanion, showToast } = useDiary();
  const [sortMode, setSortMode] = useState<SortMode>("most");
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newQuote, setNewQuote] = useState("");
  const [newColor, setNewColor] = useState(BADGE_COLORS[0]);

  const stats = useMemo(() => {
    return companions.map((c) => {
      const shared = moments.filter((m) => m.companionIds.includes(c.id));
      const saves = shared.flatMap((m) => m.saves);
      const lastDate = shared[0]?.date ?? c.sinceDate;
      return {
        companion: c,
        times: shared.length,
        lastDate,
        previewSaves: saves.slice(0, 3),
      };
    });
  }, [companions, moments]);

  const sortedStats = useMemo(() => {
    const copy = [...stats];
    if (sortMode === "most") copy.sort((a, b) => b.times - a.times);
    else if (sortMode === "latest") copy.sort((a, b) => b.lastDate.localeCompare(a.lastDate));
    else copy.sort((a, b) => a.companion.name.localeCompare(b.companion.name));
    return copy;
  }, [stats, sortMode]);

  const sharedTablesCount = moments.filter((m) => m.companionIds.length > 0).length;

  // Pick up to 6 orbit bubbles positioned evenly around center sticker collage
  const orbitNodes = useMemo(() => {
    const top = [...stats].sort((a, b) => b.times - a.times).slice(0, 6);
    const radius = 114;
    return top.map((item, idx) => {
      const angle = (-90 + idx * (360 / Math.max(1, top.length))) * (Math.PI / 180);
      return {
        ...item,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      };
    });
  }, [stats]);

  const centerCollage = useMemo(
    () => moments.flatMap((m) => m.saves).slice(0, 4),
    [moments]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    await saveCompanion({
      id: uid("c"),
      name: trimmed,
      initials: trimmed[0].toUpperCase(),
      color: newColor,
      quote: newQuote.trim() || "Always down for good food",
      sinceDate: todayLocalDate(),
    });
    setNewName("");
    setNewQuote("");
    setAddOpen(false);
    showToast(`Added ${trimmed}`);
  };

  return (
    <div className="px-4 space-y-4 pb-6">
      {/* Stats + Add button */}
      <div className="flex items-center justify-between">
        <p className="text-[10.5px] font-extrabold tracking-[0.1em] text-[#66708A] uppercase">
          {tr("companionsCount", { c: companions.length, t: sharedTablesCount })}
        </p>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-[#2D4BA6] text-[11.5px] font-bold shadow-sm hover:bg-[#E8EEFC] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
          {tr("addCompanion")}
        </button>
      </div>

      {/* Visual Bubble Orbit Map */}
      {companions.length > 0 && (
        <section className="pd-card p-4 relative overflow-hidden">
          <div className="relative h-[288px] flex items-center justify-center">
            {/* Soft concentric dashed orbit rings */}
            <div className="absolute w-[228px] h-[228px] rounded-full border border-dashed border-[#2D4BA6]/18" />
            <div className="absolute w-[144px] h-[144px] rounded-full bg-gradient-to-br from-[#F1F2FC] to-[#E5E9FA] shadow-inner flex items-center justify-center">
              {centerCollage.length > 0 && (
                <div className="relative w-28 h-28">
                  {centerCollage.map((s, i) => {
                    const positions = [
                      "top-0 left-1",
                      "top-2 right-0",
                      "bottom-1 left-2",
                      "bottom-0 right-1",
                    ];
                    return (
                      <div
                        key={s.id}
                        className={cn("absolute", positions[i % positions.length])}
                      >
                        <StickerImg
                          src={s.imageUrl}
                          alt={s.label}
                          size={58}
                          rotate={i % 2 === 0 ? -8 : 8}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Orbiting companion avatars */}
            {orbitNodes.map((node, idx) => {
              const bubbleSize = idx === 0 ? 64 : 50;
              return (
                <div
                  key={node.companion.id}
                  style={{
                    left: `calc(50% + ${Math.round(node.x)}px)`,
                    top: `calc(50% + ${Math.round(node.y)}px)`,
                    transform: "translate(-50%, -50%)",
                  }}
                  className="absolute z-10"
                >
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: idx * 0.05, type: "spring", stiffness: 320, damping: 24 }}
                    className="flex flex-col items-center gap-0.5"
                  >
                    <Link
                      href={`/companions/${node.companion.id}`}
                      className="group flex flex-col items-center"
                    >
                      <AvatarCircle
                        companion={node.companion}
                        size={bubbleSize}
                        ring
                        className="transition-transform group-hover:scale-105"
                      />
                      <span className="mt-1 px-2 py-0.5 rounded-full bg-white/95 shadow-sm text-[10px] font-bold text-[#17203A] whitespace-nowrap">
                        {node.companion.name.split(" ")[0]}
                      </span>
                    </Link>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Sort tabs */}
      <div className="bg-[#E8EAF6] rounded-full p-1 inline-flex items-center gap-1">
        {(
          [
            ["most", tr("mostShared")],
            ["latest", tr("latest")],
            ["az", tr("az")],
          ] as Array<[SortMode, string]>
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setSortMode(mode)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-[11.5px] font-bold transition-all cursor-pointer",
              sortMode === mode
                ? "bg-white text-[#2D4BA6] shadow-sm"
                : "text-[#66708A] hover:text-[#17203A]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Companion rows */}
      <div className="space-y-3">
        {sortedStats.map(({ companion, times, lastDate, previewSaves }) => (
          <Link
            key={companion.id}
            href={`/companions/${companion.id}`}
            className="pd-card p-3.5 flex items-center justify-between gap-3 hover:shadow-[0_12px_30px_-10px_rgba(45,75,166,0.22)] transition-shadow"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <AvatarCircle companion={companion} size={48} ring />
              <div className="min-w-0">
                <h3 className="text-[15px] font-extrabold text-[#17203A] truncate">
                  {companion.name}
                </h3>
                <p className="font-hand text-[17px] text-[#525E7A] leading-tight truncate">
                  &ldquo;{companion.quote}&rdquo;
                </p>
                <p className="text-[10.5px] font-semibold text-[#8A94AF] mt-0.5 truncate">
                  {tr("times", { count: times })} ·{" "}
                  {tr("last", { when: formatRelativeLabel(lastDate, "2026-12-20", lang).toLowerCase() })}
                </p>
              </div>
            </div>

            {previewSaves.length > 0 && (
              <div className="flex items-center -space-x-4 shrink-0 pr-1">
                {previewSaves.map((s, i) => (
                  <StickerImg
                    key={s.id}
                    src={s.imageUrl}
                    alt={s.label}
                    size={50}
                    rotate={i === 0 ? -8 : i === 1 ? 4 : 9}
                  />
                ))}
              </div>
            )}
          </Link>
        ))}
      </div>

      {/* Add Companion Modal */}
      <AnimatePresence>
        {addOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#17203A]/40 backdrop-blur-[2px] flex items-end justify-center p-4"
          >
            <motion.form
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onSubmit={handleAdd}
              className="w-full max-w-[398px] bg-white rounded-[26px] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[17px] font-extrabold text-[#17203A]">
                  {tr("addCompanion")} {tr("tabCompanions")}
                </h3>
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="w-8 h-8 rounded-full bg-[#F1F3FB] flex items-center justify-center text-[#66708A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Name (e.g. Amira)"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F5FC] text-[14px] font-medium outline-none focus:ring-2 focus:ring-[#2D4BA6]/30"
                />
                <input
                  type="text"
                  value={newQuote}
                  onChange={(e) => setNewQuote(e.target.value)}
                  placeholder='Catchphrase (e.g. "Kopi satu lagi?")'
                  className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F5FC] text-[14px] outline-none focus:ring-2 focus:ring-[#2D4BA6]/30"
                />
                <div className="flex items-center gap-2">
                  {BADGE_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={cn(
                        "w-7 h-7 rounded-full cursor-pointer transition-transform",
                        newColor === hex && "ring-2 ring-offset-2 ring-[#2D4BA6] scale-110"
                      )}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#2D4BA6] text-white text-[14px] font-bold shadow-md cursor-pointer"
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
