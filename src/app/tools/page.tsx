"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Download,
  Flame,
  FolderHeart,
  Heart,
  MapPin,
  Plus,
  Share2,
  Stamp,
  Tag,
  Upload,
  User,
  X,
} from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import {
  CALORIE_GOAL_PRESETS,
  DEFAULT_DAILY_CALORIE_GOAL,
  formatKcal,
  getDailyCalorieGoal,
  getDailyCalorieSeries,
  setCalorieTrackingEnabled,
  setDailyCalorieGoal,
  subscribeCalorieGoal,
} from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { BADGE_COLORS, cn, formatShortDate, uid } from "@/lib/utils";
import { StickerImg } from "@/components/ui/StickerImg";

type DrawerKey = "collections" | "tags" | "calories" | "favorites" | "backup" | null;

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

  const calorieOn = useCalorieTracking();
  const [drawer, setDrawer] = useState<DrawerKey>(null);
  const [newColName, setNewColName] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [calorieGoal, setCalorieGoal] = useState(DEFAULT_DAILY_CALORIE_GOAL);
  const [goalDraft, setGoalDraft] = useState(String(DEFAULT_DAILY_CALORIE_GOAL));

  useEffect(() => {
    const init = getDailyCalorieGoal();
    setCalorieGoal(init);
    setGoalDraft(String(init));
    return subscribeCalorieGoal((next) => {
      setCalorieGoal(next);
      setGoalDraft(String(next));
    });
  }, []);

  const tickets = [
    {
      no: "NO. 01",
      title: lang === "en" ? "Collections" : "Koleksi",
      desc: lang === "prk" ? "Papan port kome" : lang === "ms" ? "Papan pilihan sendiri" : "Your saved boards",
      icon: FolderHeart,
      inBar: false,
      tilt: -1.6,
      action: () => setDrawer("collections"),
    },
    {
      no: "NO. 02",
      title: tr("navStamps"),
      desc: lang === "prk" ? "Port kome bercop" : lang === "ms" ? "Cop tempat makan" : "Every place, stamped",
      icon: Stamp,
      inBar: true,
      tilt: 1.2,
      action: () => router.push("/stamps"),
    },
    {
      no: "NO. 03",
      title: lang === "en" ? "Share cards" : "Kad kongsi",
      desc: lang === "prk" ? "Sedia masuk Story" : "Scrapbook PNG exports",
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
      title: "Tag",
      desc: lang === "prk" ? "Cari ikut gaya kome" : "Bites in your own words",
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
      title: lang === "en" ? "Calories" : "Kalori & Diet",
      desc: calorieOn
        ? lang === "en"
          ? "Track daily kcal"
          : "Pantau diet & kcal"
        : lang === "en"
          ? "Off · tap to enable"
          : "Padam · tekan aktif",
      icon: Flame,
      inBar: false,
      tilt: -1.4,
      action: () => setDrawer("calories"),
    },
    {
      no: "NO. 06",
      title: tr("navYou"),
      desc: lang === "prk" ? "Ringkasan & Dah Hidang" : "Your table, remembered",
      icon: User,
      inBar: true,
      tilt: 0.9,
      action: () => router.push("/you"),
    },
    {
      no: "NO. 07",
      title: lang === "en" ? "Favorites" : "Paling Sayang",
      desc: lang === "prk" ? "Yang padu-padu je" : "Your best bites saved",
      icon: Heart,
      inBar: false,
      tilt: -1.1,
      action: () => setDrawer("favorites"),
    },
    {
      no: "NO. 08",
      title: tr("tabMap"),
      desc: lang === "prk" ? "Jejak makan kome" : "Your food footprint",
      icon: MapPin,
      inBar: false,
      tilt: 1.4,
      action: () => router.push("/?tab=map"),
    },
    {
      no: "NO. 09",
      title: lang === "en" ? "Backup" : "Sandaran",
      desc: lang === "prk" ? "Simpan salinan data" : "Export a copy",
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

  const calorieSeries = useMemo(() => getDailyCalorieSeries(moments, 7), [moments]);
  const avgDailyKcal = useMemo(() => {
    if (calorieSeries.length === 0) return 0;
    return Math.round(
      calorieSeries.reduce((n, d) => n + d.calories, 0) / calorieSeries.length
    );
  }, [calorieSeries]);
  const lowCalSaves = useMemo(
    () =>
      allSaves
        .filter((x) => typeof x.save.calories === "number" && x.save.calories > 0 && x.save.calories < 500)
        .sort((a, b) => (a.save.calories ?? 0) - (b.save.calories ?? 0)),
    [allSaves]
  );

  const favMoments = useMemo(() => moments.filter((m) => m.isFavorite), [moments]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const nm = newColName.trim();
    if (!nm) return;
    await saveCollection({
      id: uid("col"),
      name: nm,
      description: "Papan pilihan kome",
      color: BADGE_COLORS[collections.length % BADGE_COLORS.length],
      icon: "Heart",
      saveIds: [],
      createdAt: new Date().toISOString(),
    });
    setNewColName("");
    showToast(`Dah buat "${nm}"!`);
  };

  const handleExport = async () => {
    const json = await exportBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `makanpadia-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Sandaran siap dimuat turun!");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importBackup(text);
      setDrawer(null);
    } catch {
      showToast("Fail JSON tak sah yob");
    }
  };

  const rows = [tickets.slice(0, 3), tickets.slice(3, 6), tickets.slice(6, 9)];

  return (
    <div className="px-4 pt-6 pb-8 space-y-5">
      <header>
        <h1 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#3D405B] leading-tight">
          {tr("toolsTitle")}
        </h1>
        <p className="text-[13px] text-[#6D708A] mt-0.5">{tr("toolsSubtitle")}</p>
      </header>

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
                    className="ticket-card rounded-b-[14px] rounded-t-[6px] pt-5 pb-3.5 px-2 text-left flex flex-col justify-between min-h-[146px] cursor-pointer"
                  >
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#3D405B] border-[3px] border-[#F4F1DE] shadow-sm" />

                    <div className="flex flex-col items-start gap-1">
                      <span className="text-[8px] font-extrabold tracking-[0.12em] text-[#7F8199]">
                        {item.no}
                      </span>
                      {item.inBar && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#F2CC8F] text-[#3D405B] text-[7px] font-extrabold tracking-[0.05em]">
                          {tr("inYourBar")}
                        </span>
                      )}
                      <span className="w-8 h-8 rounded-xl bg-[#FDECE6] text-[#E07A5F] flex items-center justify-center mt-1">
                        <Icon className="w-4 h-4" strokeWidth={2.2} />
                      </span>
                    </div>

                    <div className="mt-2">
                      <h2 className="text-[12.5px] font-extrabold text-[#3D405B] leading-tight">
                        {item.title}
                      </h2>
                      <p className="text-[9.5px] text-[#6D708A] leading-snug mt-0.5">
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

      <AnimatePresence>
        {drawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#3D405B]/45 backdrop-blur-[2px] flex items-end justify-center p-3"
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              className="w-full max-w-[406px] max-h-[82dvh] overflow-y-auto bg-[#FFFDF7] rounded-[28px] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between sticky top-0 bg-[#FFFDF7] pb-2 z-10">
                <h3 className="text-[18px] font-extrabold text-[#3D405B] capitalize">
                  {drawer === "calories"
                    ? lang === "en"
                      ? "Calories & Diet"
                      : "Kalori & Diet"
                    : drawer}
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawer(null)}
                  aria-label={tr("close")}
                  className="w-8 h-8 rounded-full bg-[#F4F1DE] flex items-center justify-center text-[#575A76] cursor-pointer"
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
                      aria-label={lang === "en" ? "New collection name" : "Nama koleksi baru"}
                      placeholder={lang === "en" ? "New board (e.g. Manjung Spots)" : "Koleksi baru (cth: Port Manjung)"}
                      className="flex-1 px-3.5 py-2 rounded-full bg-[#F4F1DE] text-[13px] outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-full bg-[#E07A5F] text-white text-[12px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah
                    </button>
                  </form>

                  {collections.map((col) => {
                    const items = allSaves.filter((x) => col.saveIds.includes(x.save.id));
                    return (
                      <div key={col.id} className="rounded-2xl bg-[#FAF5E6] p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-[14px] font-extrabold text-[#3D405B]">
                              {col.name}
                            </h4>
                            <p className="text-[11px] text-[#575A76]">{items.length} gambo</p>
                          </div>
                          <span style={{ backgroundColor: col.color }} className="w-3 h-3 rounded-full" />
                        </div>
                        {items.length > 0 && (
                          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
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
                            ? "bg-[#E07A5F] text-white"
                            : "bg-[#F7EFD9] text-[#3D405B]"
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
                          className="rounded-2xl bg-[#FAF5E6] p-2 flex flex-col items-center cursor-pointer"
                        >
                          <StickerImg src={save.imageUrl} alt={save.label} size={64} />
                          <span className="font-hand text-[14px] text-[#3D405B] truncate max-w-full mt-1">
                            {save.label}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {drawer === "calories" && !calorieOn && (
                <div className="rounded-2xl bg-[#FAF5E6] p-5 text-center space-y-3">
                  <span className="w-12 h-12 rounded-full bg-[#E8F3ED] text-[#3F735B] mx-auto flex items-center justify-center">
                    <Flame className="w-6 h-6" />
                  </span>
                  <div className="space-y-1">
                    <p className="text-[14.5px] font-extrabold text-[#3D405B]">
                      {lang === "en"
                        ? "Calorie Monitor is Off"
                        : "Monitor Kalori Ditutup"}
                    </p>
                    <p className="text-[12px] text-[#575A76]">
                      {lang === "en"
                        ? "Turn it on anytime to track kcal per dish and set a daily diet goal."
                        : "Aktifkan bila-bila masa kalau nak pantau kalori setiap hidangan & sasaran diet harian."}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-haptic="medium"
                    onClick={() => {
                      setCalorieTrackingEnabled(true);
                      showToast(
                        lang === "en"
                          ? "Calorie monitor enabled!"
                          : "Monitor kalori dah aktif!"
                      );
                    }}
                    className="px-5 py-2.5 rounded-full bg-[#3F735B] text-white text-[13px] font-extrabold shadow-sm cursor-pointer"
                  >
                    {lang === "en" ? "Enable Calorie Monitor" : "Aktifkan Monitor Kalori"}
                  </button>
                </div>
              )}

              {drawer === "calories" && calorieOn && (
                <div className="space-y-4">
                  {/* Goal editor */}
                  <div className="rounded-2xl bg-[#FAF5E6] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-[#3F735B] uppercase tracking-wider">
                        {lang === "en" ? "Daily Calorie Goal" : "Sasaran Kalori Harian"}
                      </span>
                      <span className="text-[14px] font-extrabold text-[#3D405B] tabular-nums">
                        {formatKcal(calorieGoal)}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CALORIE_GOAL_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          data-haptic="light"
                          onClick={() => setDailyCalorieGoal(preset)}
                          className={cn(
                            "px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums cursor-pointer",
                            calorieGoal === preset
                              ? "bg-[#3F735B] text-white"
                              : "bg-[#FFFDF7] text-[#3D405B] border border-[#E6DFC5]"
                          )}
                        >
                          {preset.toLocaleString("en-US")}
                        </button>
                      ))}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = Number(goalDraft);
                        if (Number.isFinite(parsed) && parsed > 0) {
                          setDailyCalorieGoal(parsed);
                          showToast(lang === "en" ? "Calorie goal saved" : "Sasaran kalori disimpan!");
                        }
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="number"
                        min={800}
                        max={5000}
                        step={50}
                        value={goalDraft}
                        onChange={(e) => setGoalDraft(e.target.value)}
                        aria-label={lang === "en" ? "Daily calorie goal (kcal)" : "Sasaran kalori harian (kcal)"}
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#FFFDF7] text-[12px] font-bold text-[#3D405B] outline-none border border-[#E6DFC5] tabular-nums"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-1.5 rounded-xl bg-[#3D405B] text-white text-[11px] font-bold cursor-pointer"
                      >
                        {tr("saveBtn")}
                      </button>
                    </form>
                  </div>

                  {/* Summary metrics */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-2xl bg-[#F4F1DE] p-2.5 text-center">
                      <p className="text-[15px] font-extrabold text-[#3D405B] tabular-nums leading-none">
                        {(calorieSeries[0]?.calories ?? 0).toLocaleString("en-US")}
                      </p>
                      <p className="text-[9.5px] font-bold text-[#575A76] mt-1">
                        {lang === "en" ? "Latest day" : "Hari terkini"}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F4F1DE] p-2.5 text-center">
                      <p className="text-[15px] font-extrabold text-[#3F735B] tabular-nums leading-none">
                        {avgDailyKcal.toLocaleString("en-US")}
                      </p>
                      <p className="text-[9.5px] font-bold text-[#575A76] mt-1">
                        {lang === "en" ? "Avg / day" : "Purata / hari"}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#F4F1DE] p-2.5 text-center">
                      <p
                        className={cn(
                          "text-[15px] font-extrabold tabular-nums leading-none",
                          (calorieSeries[0]?.calories ?? 0) > calorieGoal
                            ? "text-[#A8452D]"
                            : "text-[#3F735B]"
                        )}
                      >
                        {(calorieSeries[0]?.calories ?? 0) > calorieGoal ? "+" : ""}
                        {((calorieSeries[0]?.calories ?? 0) - calorieGoal).toLocaleString("en-US")}
                      </p>
                      <p className="text-[9.5px] font-bold text-[#575A76] mt-1">
                        {lang === "en" ? "vs goal" : "vs sasaran"}
                      </p>
                    </div>
                  </div>

                  {/* 7-day calorie bars */}
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-extrabold text-[#575A76] uppercase tracking-wider">
                      {lang === "en" ? "Last 7 logged days" : "7 hari rekod terkini"}
                    </p>
                    <div className="space-y-2">
                      {calorieSeries.map((day) => {
                        const over = day.calories > calorieGoal;
                        const maxRef = Math.max(calorieGoal, ...calorieSeries.map((d) => d.calories), 1);
                        const barPct = Math.max(6, Math.round((day.calories / maxRef) * 100));
                        return (
                          <div key={day.date} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span className="text-[#3D405B]">
                                {formatShortDate(day.date, lang)}
                                <span className="text-[#575A76] font-medium ml-1">
                                  ({day.mealCount} meja)
                                </span>
                              </span>
                              <span
                                className={cn(
                                  "tabular-nums",
                                  over ? "text-[#A8452D]" : "text-[#3F735B]"
                                )}
                              >
                                {formatKcal(day.calories)}
                              </span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-[#ECE6CE] overflow-hidden">
                              <div
                                style={{ width: `${barPct}%` }}
                                className={cn(
                                  "h-full rounded-full",
                                  over ? "bg-[#B85037]" : "bg-[#3F735B]"
                                )}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Low-calorie picks */}
                  {lowCalSaves.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[10.5px] font-extrabold text-[#3F735B] uppercase tracking-wider">
                        {lang === "en" ? "Diet picks (<500 kcal)" : "Pilihan Diet (<500 kcal)"}
                      </p>
                      <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-1">
                        {lowCalSaves.slice(0, 10).map(({ save, moment }) => (
                          <button
                            key={save.id}
                            type="button"
                            onClick={() => {
                              setDrawer(null);
                              openSaveDetail(moment.id, save.id);
                            }}
                            className="w-[92px] shrink-0 rounded-2xl bg-[#FAF5E6] p-2 flex flex-col items-center gap-1 cursor-pointer"
                          >
                            <StickerImg src={save.imageUrl} alt={save.label} size={62} />
                            <span className="text-[10px] font-bold text-[#3D405B] truncate max-w-full">
                              {save.label}
                            </span>
                            <span className="text-[9.5px] font-extrabold text-[#3F735B] bg-[#E8F3ED] px-1.5 py-0.5 rounded-full tabular-nums">
                              {formatKcal(save.calories ?? 0)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {drawer === "favorites" && (
                <div className="space-y-2.5">
                  {favMoments.length === 0 ? (
                    <p className="text-[13px] text-[#6D708A] text-center py-6">
                      Tekan hati kat mana-mana lepak untuk simpan sini yob.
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
                        className="w-full rounded-2xl bg-[#FAF5E6] p-3 flex items-center justify-between text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-extrabold text-[#3D405B] truncate">
                            {m.placeName}
                          </p>
                          <p className="text-[11px] text-[#6D708A]">
                            {formatShortDate(m.date, lang)} · {m.saves.length} gambo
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
                  <p className="text-[12.5px] text-[#6D708A]">
                    Semua gambo, cop port & kome disimpan peribadi kat browser mike. Muat turun JSON bila-bila masa.
                  </p>
                  <button
                    type="button"
                    onClick={handleExport}
                    className="w-full py-3 rounded-full bg-[#E07A5F] text-white text-[13.5px] font-extrabold flex items-center justify-center gap-2 cursor-pointer"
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
                    className="w-full py-3 rounded-full bg-[#FDECE6] text-[#E07A5F] text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer"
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
