"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Download,
  FolderHeart,
  Heart,
  MapPin,
  Plus,
  Share2,
  Smile,
  Stamp,
  Tag,
  Upload,
  User,
  X,
} from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { BADGE_COLORS, cn, formatShortDate, uid } from "@/lib/utils";
import { StickerImg } from "@/components/ui/StickerImg";

type DrawerKey = "collections" | "tags" | "moods" | "favorites" | "backup" | null;

export default function ToolsPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    moments,
    allSaves,
    collections,
    lang,
    tr,
    saveCollection,
    openShareCard,
    openSaveDetail,
    openMomentDetail,
    exportBackup,
    importBackup,
    showToast,
  } = useDiary();

  const [drawer, setDrawer] = useState<DrawerKey>(null);
  const [newColName, setNewColName] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const tickets = [
    {
      no: "NO. 01",
      title: lang === "ms" ? "Koleksi" : "Collections",
      desc: lang === "ms" ? "Papan pilihan sendiri" : "Your saved food boards",
      icon: FolderHeart,
      inBar: false,
      tilt: -1.6,
      action: () => setDrawer("collections"),
    },
    {
      no: "NO. 02",
      title: tr("navStamps"),
      desc: lang === "ms" ? "Cop tempat makan" : "Every place, stamped",
      icon: Stamp,
      inBar: true,
      tilt: 1.2,
      action: () => router.push("/stamps"),
    },
    {
      no: "NO. 03",
      title: lang === "ms" ? "Kad kongsi" : "Share cards",
      desc: lang === "ms" ? "Sedia untuk IG & Threads" : "Scrapbook PNG exports",
      icon: Share2,
      inBar: false,
      tilt: -0.9,
      action: () =>
        openShareCard(
          moments[0] ? { type: "moment", momentId: moments[0].id } : { type: "moment" }
        ),
    },
    {
      no: "NO. 04",
      title: "Tags",
      desc: lang === "ms" ? "Cari ikut kata kunci" : "Bites in your own words",
      icon: Tag,
      inBar: false,
      tilt: 1.5,
      action: () => {
        setSelectedTag(null);
        setDrawer("tags");
      },
    },
    {
      no: "NO. 05",
      title: lang === "ms" ? "Mood" : "Moods",
      desc: lang === "ms" ? "Rasa & suasana meja" : "How each table felt",
      icon: Smile,
      inBar: false,
      tilt: -1.4,
      action: () => setDrawer("moods"),
    },
    {
      no: "NO. 06",
      title: tr("navYou"),
      desc: lang === "ms" ? "Ringkasan & Disajikan" : "Your table, remembered",
      icon: User,
      inBar: true,
      tilt: 0.9,
      action: () => router.push("/you"),
    },
    {
      no: "NO. 07",
      title: lang === "ms" ? "Kegemaran" : "Favorites",
      desc: lang === "ms" ? "Momen paling sayang" : "Your best bites saved",
      icon: Heart,
      inBar: false,
      tilt: -1.1,
      action: () => setDrawer("favorites"),
    },
    {
      no: "NO. 08",
      title: tr("tabMap"),
      desc: lang === "ms" ? "Pin seluruh bandar" : "Your KL food footprint",
      icon: MapPin,
      inBar: false,
      tilt: 1.4,
      action: () => router.push("/?tab=map"),
    },
    {
      no: "NO. 09",
      title: lang === "ms" ? "Sandaran" : "Backup",
      desc: lang === "ms" ? "Simpan atau pulih JSON" : "Local JSON export",
      icon: Download,
      inBar: false,
      tilt: -1.2,
      action: () => setDrawer("backup"),
    },
  ];

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const { save } of allSaves) {
      for (const tg of save.tags) {
        map.set(tg, (map.get(tg) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [allSaves]);

  const moodGroups = useMemo(() => {
    const map = new Map<string, typeof moments>();
    for (const m of moments) {
      const key = m.mood || "Cozy";
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    return Array.from(map.entries());
  }, [moments]);

  const favMoments = useMemo(() => moments.filter((m) => m.isFavorite), [moments]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const nm = newColName.trim();
    if (!nm) return;
    await saveCollection({
      id: uid("col"),
      name: nm,
      description: "Custom PlateDiary board",
      color: BADGE_COLORS[collections.length % BADGE_COLORS.length],
      icon: "Heart",
      saveIds: [],
      createdAt: new Date().toISOString(),
    });
    setNewColName("");
    showToast(`Created "${nm}"`);
  };

  const handleExport = async () => {
    const json = await exportBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `platediary-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup downloaded!");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackup(text);
      setDrawer(null);
    } catch {
      showToast("Invalid backup JSON");
    }
  };

  // Group tickets into 3 clothesline rows
  const rows = [tickets.slice(0, 3), tickets.slice(3, 6), tickets.slice(6, 9)];

  return (
    <div className="px-4 pt-6 pb-8 space-y-5">
      <header>
        <h1 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#17203A] leading-tight">
          {tr("toolsTitle")}
        </h1>
        <p className="text-[13px] text-[#66708A] mt-0.5">{tr("toolsSubtitle")}</p>
      </header>

      {/* 3 Clothesline Rows */}
      <div className="space-y-6 pt-1">
        {rows.map((row, rowIdx) => (
          <div key={rowIdx} className="relative pt-3">
            <div className="clothesline-wire w-full absolute top-3 left-0 right-0 z-0" />
            <div className="grid grid-cols-3 gap-2.5 relative z-10">
              {row.map((item) => {
                const Icon = item.icon;
                return (
                  <motion.button
                    key={item.no}
                    type="button"
                    whileHover={{ y: -3, rotate: 0 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={item.action}
                    style={{ transform: `rotate(${item.tilt}deg)` }}
                    className="ticket-card rounded-b-[14px] rounded-t-[6px] pt-5 pb-3.5 px-2 text-left flex flex-col justify-between min-h-[144px] cursor-pointer"
                  >
                    {/* Hanging circular pin clip */}
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#66708A] border-[3px] border-[#F4F3FB] shadow-sm" />

                    <div className="flex flex-col items-start gap-1">
                      <span className="text-[8px] font-extrabold tracking-[0.12em] text-[#8A94AF]">
                        {item.no}
                      </span>
                      {item.inBar && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#E8EEFC] text-[#2D4BA6] text-[7px] font-extrabold tracking-[0.06em]">
                          {tr("inYourBar")}
                        </span>
                      )}
                      <span className="w-8 h-8 rounded-xl bg-[#F2F4FC] text-[#2D4BA6] flex items-center justify-center mt-1">
                        <Icon className="w-4 h-4" strokeWidth={2.2} />
                      </span>
                    </div>

                    <div className="mt-2">
                      <h2 className="text-[12.5px] font-extrabold text-[#17203A] leading-tight">
                        {item.title}
                      </h2>
                      <p className="text-[9.5px] text-[#66708A] leading-snug mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Drawers */}
      <AnimatePresence>
        {drawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#17203A]/40 backdrop-blur-[2px] flex items-end justify-center p-3"
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              className="w-full max-w-[406px] max-h-[82dvh] overflow-y-auto bg-white rounded-[28px] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between sticky top-0 bg-white pb-2">
                <h3 className="text-[18px] font-extrabold text-[#17203A] capitalize">
                  {drawer}
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawer(null)}
                  className="w-8 h-8 rounded-full bg-[#F1F3FB] flex items-center justify-center text-[#66708A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {drawer === "collections" && (
                <div className="space-y-3">
                  <form onSubmit={handleCreateCollection} className="flex gap-2">
                    <input
                      type="text"
                      value={newColName}
                      onChange={(e) => setNewColName(e.target.value)}
                      placeholder="New collection (e.g. Penang Trip)"
                      className="flex-1 px-3.5 py-2 rounded-full bg-[#F4F5FC] text-[13px] outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-full bg-[#2D4BA6] text-white text-[12px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </form>

                  {collections.map((col) => {
                    const items = allSaves.filter((x) => col.saveIds.includes(x.save.id));
                    return (
                      <div key={col.id} className="rounded-2xl bg-[#F6F7FC] p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-[14px] font-extrabold text-[#17203A]">
                              {col.name}
                            </h4>
                            <p className="text-[11px] text-[#66708A]">{items.length} stickers</p>
                          </div>
                          <span
                            style={{ backgroundColor: col.color }}
                            className="w-3 h-3 rounded-full"
                          />
                        </div>
                        {items.length > 0 && (
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                            {items.slice(0, 6).map(({ save, moment }) => (
                              <StickerImg
                                key={save.id}
                                src={save.imageUrl}
                                alt={save.label}
                                size={56}
                                onClick={() => {
                                  setDrawer(null);
                                  openSaveDetail(moment.id, save.id);
                                }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {drawer === "tags" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {tagCounts.map(([tag, count]) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                        className={cn(
                          "px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer",
                          selectedTag === tag
                            ? "bg-[#2D4BA6] text-white"
                            : "bg-[#EFF1FA] text-[#17203A]"
                        )}
                      >
                        #{tag} <span className="opacity-65">{count}</span>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {allSaves
                      .filter((x) => !selectedTag || x.save.tags.includes(selectedTag))
                      .slice(0, 18)
                      .map(({ save, moment }) => (
                        <button
                          key={save.id}
                          type="button"
                          onClick={() => {
                            setDrawer(null);
                            openSaveDetail(moment.id, save.id);
                          }}
                          className="rounded-2xl bg-[#F6F7FC] p-2 flex flex-col items-center cursor-pointer"
                        >
                          <StickerImg src={save.imageUrl} alt={save.label} size={64} />
                          <span className="font-hand text-[14px] text-[#3A4563] truncate max-w-full">
                            {save.label}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {drawer === "moods" && (
                <div className="space-y-3">
                  {moodGroups.map(([mood, items]) => (
                    <div key={mood} className="rounded-2xl bg-[#F6F7FC] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[14px] font-extrabold text-[#17203A]">{mood}</span>
                        <span className="text-[11px] font-bold text-[#2D4BA6]">
                          {items.length} {items.length === 1 ? "moment" : "moments"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                        {items
                          .flatMap((m) => m.saves)
                          .slice(0, 5)
                          .map((s) => (
                            <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={52} />
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {drawer === "favorites" && (
                <div className="space-y-2.5">
                  {favMoments.length === 0 ? (
                    <p className="text-[13px] text-[#66708A] text-center py-6">
                      Tap the heart on any Moment to pin it here.
                    </p>
                  ) : (
                    favMoments.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setDrawer(null);
                          openMomentDetail(m.id);
                        }}
                        className="w-full rounded-2xl bg-[#F6F7FC] p-3 flex items-center justify-between text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-extrabold text-[#17203A] truncate">
                            {m.placeName}
                          </p>
                          <p className="text-[11px] text-[#66708A]">
                            {formatShortDate(m.date, lang)} · {m.saves.length} saves
                          </p>
                        </div>
                        <div className="flex -space-x-3 shrink-0">
                          {m.saves.slice(0, 3).map((s) => (
                            <StickerImg key={s.id} src={s.imageUrl} alt={s.label} size={46} />
                          ))}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {drawer === "backup" && (
                <div className="space-y-3">
                  <p className="text-[12.5px] text-[#66708A]">
                    All moments, stickers, companions, and stamps stay private in your browser.
                    Export a JSON file anytime to back up or move devices.
                  </p>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="w-full py-3 rounded-full bg-[#2D4BA6] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    {tr("exportBackup")}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImport}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3 rounded-full bg-[#E8EEFC] text-[#2D4BA6] text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    {tr("importBackup")}
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
