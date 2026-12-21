"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  Check,
  Crop,
  ImagePlus,
  MapPin,
  Plus,
  Sparkles,
  Star,
  X,
  Zap,
} from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import type { CapturePreset, PlaceStamp, SaveCategory } from "@/lib/types";
import {
  BADGE_COLORS,
  cn,
  makeInitials,
  nowLocalTime,
  todayLocalDate,
  uid,
} from "@/lib/utils";
import { createStickerFromBlob, cropImageRegion, type NormalizedRect } from "@/lib/stickerEngine";

interface DraftSticker {
  id: string;
  imageUrl: string;
  label: string;
  category: SaveCategory;
  tags: string;
  keep: boolean;
  usedFallback?: boolean;
}

const MOOD_PRESETS = ["Cozy", "Date night", "Comfort", "Late night", "Celebration"];

interface CaptureModalProps {
  preset: CapturePreset | null;
  onClose: () => void;
}

export function CaptureModal({ preset, onClose }: CaptureModalProps) {
  const {
    places,
    companions,
    settings,
    tr,
    addMoment,
    saveCompanion,
    showToast,
  } = useDiary();

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<"pick" | "crop" | "lifting" | "review" | "tag">("pick");
  const [cutoutMode, setCutoutMode] = useState<"ai" | "fast">(
    settings.fastCutoutDefault ? "fast" : "ai"
  );
  const [progressMsg, setProgressMsg] = useState("");
  const [progressPct, setProgressPct] = useState(0);

  // Table cropper state
  const [tablePhotoUrl, setTablePhotoUrl] = useState<string | null>(null);
  const [cropRects, setCropRects] = useState<NormalizedRect[]>([
    { x: 0.24, y: 0.26, w: 0.28, h: 0.32 },
    { x: 0.48, y: 0.2, w: 0.28, h: 0.32 },
    { x: 0.48, y: 0.56, w: 0.36, h: 0.34 },
  ]);

  const [drafts, setDrafts] = useState<DraftSticker[]>([]);

  // Tagging step fields
  const defaultPlace = preset?.placeId
    ? places.find((p) => p.id === preset.placeId)
    : undefined;
  const [placeQuery, setPlaceQuery] = useState(defaultPlace?.name ?? "");
  const [selectedPlace, setSelectedPlace] = useState<PlaceStamp | null>(defaultPlace ?? null);
  const [newPlaceAddr, setNewPlaceAddr] = useState("Kuala Lumpur, Malaysia");
  const [nominatimResults, setNominatimResults] = useState<Array<{ name: string; address: string; lat: number; lng: number }>>([]);
  const [date, setDate] = useState(preset?.date ?? todayLocalDate());
  const [time, setTime] = useState(nowLocalTime());
  const [selectedCompanionIds, setSelectedCompanionIds] = useState<string[]>(
    preset?.companionIds ?? []
  );
  const [quickCompName, setQuickCompName] = useState("");
  const [mood, setMood] = useState("Cozy");
  const [rating, setRating] = useState(5);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const matchingPlaces = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    if (!q) return places.slice(0, 5);
    return places.filter(
      (p) => p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
    );
  }, [places, placeQuery]);

  const liftBlobs = async (
    items: Array<{ blob: Blob; label?: string; category?: SaveCategory }>
  ) => {
    setStep("lifting");
    setProgressPct(8);
    const out: DraftSticker[] = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      setProgressMsg(`${tr("liftingSaves")} (${i + 1}/${items.length})`);
      const res = await createStickerFromBlob(it.blob, {
        mode: cutoutMode,
        onProgress: (msg, r) => {
          setProgressMsg(msg);
          setProgressPct(Math.round(((i + r) / items.length) * 100));
        },
      });
      out.push({
        id: uid("draft"),
        imageUrl: res.dataUrl,
        label: it.label ?? `Dish ${i + 1}`,
        category: it.category ?? "food",
        tags: "",
        keep: true,
        usedFallback: res.usedFallback,
      });
    }
    setDrafts(out);
    setProgressPct(100);
    setStep("review");
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (files.length === 1) {
      // Offer multi-crop picker OR direct lift
      const url = URL.createObjectURL(files[0]);
      setTablePhotoUrl(url);
      setCropRects([
        { x: 0.12, y: 0.16, w: 0.36, h: 0.38 },
        { x: 0.52, y: 0.32, w: 0.36, h: 0.38 },
      ]);
      await liftBlobs([{ blob: files[0], label: "New Bite", category: "food" }]);
      return;
    }

    await liftBlobs(
      files.slice(0, 6).map((f, idx) => ({
        blob: f,
        label: f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 24) || `Item ${idx + 1}`,
        category: "food",
      }))
    );
  };

  const handleSampleTable = async () => {
    // Load our gorgeous local cafe sample table photo and open the multi-crop picker!
    setTablePhotoUrl("/sample-table.jpg");
    setCropRects([
      { x: 0.25, y: 0.28, w: 0.26, h: 0.34 },
      { x: 0.48, y: 0.22, w: 0.26, h: 0.34 },
      { x: 0.48, y: 0.58, w: 0.35, h: 0.32 },
    ]);
    setStep("crop");
  };

  const handleLiftFromCrops = async () => {
    if (!tablePhotoUrl || cropRects.length === 0) return;
    setStep("lifting");
    setProgressMsg("Slicing table dishes...");
    const labels = ["Spanish Latte", "Iced Matcha", "Butter Croissant", "Dish 4"];
    const cats: SaveCategory[] = ["drink", "drink", "food", "food"];
    const items: Array<{ blob: Blob; label: string; category: SaveCategory }> = [];

    for (let i = 0; i < cropRects.length; i++) {
      const blob = await cropImageRegion(tablePhotoUrl, cropRects[i]);
      items.push({
        blob,
        label: tablePhotoUrl === "/sample-table.jpg" ? labels[i] ?? `Dish ${i + 1}` : `Dish ${i + 1}`,
        category: tablePhotoUrl === "/sample-table.jpg" ? cats[i] ?? "food" : "food",
      });
    }
    await liftBlobs(items);
  };

  const handleNominatimSearch = async () => {
    const q = placeQuery.trim();
    if (!q) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(
          q + " Malaysia"
        )}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
        name?: string;
      }>;
      setNominatimResults(
        data.map((d) => ({
          name: d.name || d.display_name.split(",")[0],
          address: d.display_name.split(",").slice(0, 3).join(","),
          lat: Number(d.lat),
          lng: Number(d.lon),
        }))
      );
    } catch {
      // Offline / CORS gracefully ignored
    }
  };

  const handleQuickAddCompanion = async () => {
    const nm = quickCompName.trim();
    if (!nm) return;
    const comp = {
      id: uid("c"),
      name: nm,
      initials: nm[0].toUpperCase(),
      color: BADGE_COLORS[companions.length % BADGE_COLORS.length],
      quote: "Always down for good food",
      sinceDate: date,
    };
    await saveCompanion(comp);
    setSelectedCompanionIds((prev) => [...prev, comp.id]);
    setQuickCompName("");
  };

  const handleSaveMoment = async () => {
    const kept = drafts.filter((d) => d.keep);
    if (kept.length === 0) return;
    setSaving(true);

    const momentId = uid("m");
    let placeToUse = selectedPlace;
    let newPlace: PlaceStamp | undefined;

    if (!placeToUse) {
      const nm = placeQuery.trim() || "Favorite Table";
      newPlace = {
        id: uid("p"),
        name: nm,
        address: newPlaceAddr.trim() || "Kuala Lumpur, Malaysia",
        lat: 3.139 + (Math.random() - 0.5) * 0.04,
        lng: 101.6869 + (Math.random() - 0.5) * 0.04,
        initials: makeInitials(nm),
        color: BADGE_COLORS[places.length % BADGE_COLORS.length],
        countryCode: "MY",
        category: "Spot",
        isStamped: true,
        stampStyle: "rubber",
        firstVisited: date,
      };
      placeToUse = newPlace;
    }

    const moment = {
      id: momentId,
      date,
      time,
      placeId: placeToUse.id,
      placeName: placeToUse.name,
      placeAddress: placeToUse.address,
      placeLat: placeToUse.lat,
      placeLng: placeToUse.lng,
      placeInitials: placeToUse.initials,
      placeColor: placeToUse.color,
      unstamped: !placeToUse.isStamped,
      companionIds: selectedCompanionIds,
      mood,
      notes: notes.trim(),
      rating,
      isFavorite: false,
      createdAt: new Date().toISOString(),
      saves: kept.map((d) => ({
        id: uid("s"),
        momentId,
        imageUrl: d.imageUrl,
        label: d.label.trim() || "Saved Bite",
        category: d.category,
        tags: d.tags
          .split(",")
          .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
          .filter(Boolean),
        collectionIds: [],
        createdAt: new Date().toISOString(),
      })),
    };

    await addMoment(moment, newPlace);
    setSaving(false);
    showToast(`Saved ${kept.length} stickers at ${placeToUse.name}!`);
    onClose();
  };

  const keptCount = drafts.filter((d) => d.keep).length;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#17203A]/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        className="w-full max-w-[420px] max-h-[92dvh] overflow-y-auto bg-[#F4F3FB] rounded-t-[30px] sm:rounded-[30px] p-5 shadow-2xl space-y-4"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#2D4BA6] uppercase">
              {step === "pick" && "STEP 1 · CAPTURE"}
              {step === "crop" && "MULTI-CROP TABLE"}
              {step === "lifting" && "CUTTING STICKERS"}
              {step === "review" && "STEP 2 · REVIEW"}
              {step === "tag" && "STEP 3 · TAG MOMENT"}
            </p>
            <h2 className="text-[20px] font-extrabold text-[#17203A] leading-tight">
              {step === "pick" && tr("captureTitle")}
              {step === "crop" && "Select dishes on the table"}
              {step === "lifting" && tr("liftingSaves")}
              {step === "review" && tr("niceTable")}
              {step === "tag" && tr("saveMoment")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capture modal"
            className="w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center text-[#17203A] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: Pick or Snap */}
        {step === "pick" && (
          <div className="space-y-4">
            <p className="text-[13px] text-[#66708A]">{tr("captureSubtitle")}</p>

            {/* Cutout Mode toggle */}
            <div className="bg-white rounded-2xl p-1.5 flex gap-1 shadow-sm">
              <button
                type="button"
                onClick={() => setCutoutMode("ai")}
                className={cn(
                  "flex-1 py-2 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors",
                  cutoutMode === "ai" ? "bg-[#2D4BA6] text-white" : "text-[#66708A]"
                )}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {tr("aiCutout")}
              </button>
              <button
                type="button"
                onClick={() => setCutoutMode("fast")}
                className={cn(
                  "flex-1 py-2 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors",
                  cutoutMode === "fast" ? "bg-[#2D4BA6] text-white" : "text-[#66708A]"
                )}
              >
                <Zap className="w-3.5 h-3.5" />
                {tr("fastCutout")}
              </button>
            </div>

            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFilesSelected}
              className="hidden"
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="pd-card p-5 flex flex-col items-center gap-2 text-center hover:shadow-md cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#E8EEFC] text-[#2D4BA6] flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </span>
                <span className="text-[13.5px] font-extrabold text-[#17203A]">
                  {tr("takePhoto")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="pd-card p-5 flex flex-col items-center gap-2 text-center hover:shadow-md cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#E8EEFC] text-[#2D4BA6] flex items-center justify-center">
                  <ImagePlus className="w-6 h-6" />
                </span>
                <span className="text-[13.5px] font-extrabold text-[#17203A]">
                  {tr("pickPhotos")}
                </span>
              </button>
            </div>

            {/* Instant demo sample button for quick testing & visual preview */}
            <button
              type="button"
              id="btn-try-sample-table"
              onClick={handleSampleTable}
              className="w-full rounded-[22px] bg-white p-3 flex items-center gap-3 shadow-sm border border-[#DCE2F5] hover:bg-[#FAFBFD] cursor-pointer text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/sample-table.jpg"
                alt="Sample table"
                className="w-14 h-14 rounded-2xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-extrabold text-[#2D4BA6]">{tr("trySample")}</p>
                <p className="text-[11px] text-[#66708A]">
                  Lift 2 iced coffees & a croissant from one table photo
                </p>
              </div>
              <Crop className="w-4 h-4 text-[#2D4BA6] shrink-0" />
            </button>
          </div>
        )}

        {/* MULTI-CROP TABLE PICKER */}
        {step === "crop" && tablePhotoUrl && (
          <div className="space-y-4">
            <div className="relative w-full aspect-square rounded-[24px] overflow-hidden shadow-md bg-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={tablePhotoUrl}
                alt="Table to crop"
                className="w-full h-full object-cover"
              />
              {cropRects.map((rect, i) => (
                <div
                  key={i}
                  style={{
                    left: `${rect.x * 100}%`,
                    top: `${rect.y * 100}%`,
                    width: `${rect.w * 100}%`,
                    height: `${rect.h * 100}%`,
                  }}
                  className="absolute rounded-2xl border-[2.5px] border-white shadow-[0_0_0_2px_#2D4BA6,0_8px_18px_rgba(0,0,0,0.28)] bg-white/10"
                >
                  <span className="absolute -top-2.5 -left-2 w-6 h-6 rounded-full bg-[#2D4BA6] text-white text-[11px] font-extrabold flex items-center justify-center border-2 border-white">
                    {i + 1}
                  </span>
                  {cropRects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setCropRects((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute -top-2.5 -right-2 w-5 h-5 rounded-full bg-white text-[#7A3E48] flex items-center justify-center shadow cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setCutoutMode((m) => (m === "ai" ? "fast" : "ai"))}
                className="px-3.5 py-2 rounded-full bg-white text-[#2D4BA6] text-[11.5px] font-bold shadow-sm inline-flex items-center gap-1 cursor-pointer"
              >
                {cutoutMode === "ai" ? <Sparkles className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5" />}
                {cutoutMode === "ai" ? tr("aiCutout") : tr("fastCutout")}
              </button>
              <button
                type="button"
                id="btn-lift-stickers"
                onClick={handleLiftFromCrops}
                className="flex-1 py-3 rounded-full bg-[#2D4BA6] text-white text-[13.5px] font-bold shadow-md cursor-pointer"
              >
                Lift {cropRects.length} stickers
              </button>
            </div>
          </div>
        )}

        {/* LIFTING ANIMATION */}
        {step === "lifting" && (
          <div className="pd-card p-8 text-center space-y-4">
            <motion.div
              animate={{ rotate: [0, 8, -8, 0], scale: [1, 1.08, 1] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
              className="w-16 h-16 rounded-full bg-[#E8EEFC] text-[#2D4BA6] mx-auto flex items-center justify-center"
            >
              <Sparkles className="w-7 h-7" />
            </motion.div>
            <div>
              <p className="text-[14px] font-extrabold text-[#17203A]">{progressMsg || tr("liftingSaves")}</p>
              <p className="text-[12px] text-[#66708A] mt-0.5">{tr("liftingHint")}</p>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#E8EEFC] overflow-hidden">
              <div
                className="h-full bg-[#2D4BA6] transition-all duration-300"
                style={{ width: `${Math.max(10, progressPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* STEP 2: REVIEW STICKERS */}
        {step === "review" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {drafts.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() =>
                    setDrafts((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, keep: !x.keep } : x))
                    )
                  }
                  className={cn(
                    "pd-card p-3 flex flex-col items-center gap-2 relative transition-all cursor-pointer",
                    !d.keep && "opacity-40 scale-95"
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center text-white",
                      d.keep ? "bg-[#2D4BA6]" : "bg-[#9AA4BE]"
                    )}
                  >
                    {d.keep ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                  </span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={d.imageUrl} alt={d.label} className="w-28 h-28 object-contain" />
                  <span className="font-hand text-[19px] text-[#3A4563] leading-none truncate max-w-full">
                    {d.label}
                  </span>
                </button>
              ))}
            </div>

            {drafts.some((d) => d.usedFallback) && (
              <p className="text-[11px] text-[#66708A] text-center bg-white/80 rounded-xl px-3 py-1.5">
                Offline fast die-cut mode applied cleanly for instant sticker framing.
              </p>
            )}

            <button
              type="button"
              id="btn-continue-tag"
              disabled={keptCount === 0}
              onClick={() => setStep("tag")}
              className="w-full py-3.5 rounded-full bg-[#2D4BA6] text-white text-[14px] font-bold shadow-md disabled:opacity-40 cursor-pointer"
            >
              {tr("continueTagging")} ({keptCount})
            </button>
          </div>
        )}

        {/* STEP 3: TAG & SAVE */}
        {step === "tag" && (
          <div className="space-y-4">
            {/* Edit labels & category per sticker */}
            <div className="space-y-2.5">
              {drafts
                .filter((d) => d.keep)
                .map((d) => (
                  <div key={d.id} className="pd-card-sm p-3 flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={d.imageUrl} alt={d.label} className="w-16 h-16 object-contain shrink-0" />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <input
                        type="text"
                        value={d.label}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((x) => (x.id === d.id ? { ...x, label: e.target.value } : x))
                          )
                        }
                        placeholder="Dish name"
                        className="w-full px-3 py-1.5 rounded-xl bg-[#F4F5FC] text-[13px] font-bold outline-none"
                      />
                      <div className="flex items-center gap-1">
                        {(["food", "drink", "other"] as SaveCategory[]).map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() =>
                              setDrafts((prev) =>
                                prev.map((x) => (x.id === d.id ? { ...x, category: cat } : x))
                              )
                            }
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10.5px] font-bold capitalize cursor-pointer",
                              d.category === cat ? "bg-[#2D4BA6] text-white" : "bg-[#EFF1FA] text-[#66708A]"
                            )}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            {/* Place autocomplete */}
            <div className="pd-card-sm p-3.5 space-y-2">
              <label className="text-[11px] font-extrabold text-[#2D4BA6] uppercase tracking-wider flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {tr("placeLabel")}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => {
                    setPlaceQuery(e.target.value);
                    setSelectedPlace(null);
                  }}
                  placeholder="e.g. Zus Coffee, VCR Cafe..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#F4F5FC] text-[13px] font-semibold outline-none"
                />
                <button
                  type="button"
                  onClick={handleNominatimSearch}
                  className="px-3 rounded-xl bg-[#E8EEFC] text-[#2D4BA6] text-[11px] font-bold cursor-pointer"
                >
                  Find
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchingPlaces.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlace(p);
                      setPlaceQuery(p.name);
                      setNominatimResults([]);
                    }}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer",
                      selectedPlace?.id === p.id
                        ? "bg-[#2D4BA6] text-white"
                        : "bg-[#EFF1FA] text-[#17203A]"
                    )}
                  >
                    {p.name}
                  </button>
                ))}
                {nominatimResults.map((nr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedPlace({
                        id: uid("p"),
                        name: nr.name,
                        address: nr.address,
                        lat: nr.lat,
                        lng: nr.lng,
                        initials: makeInitials(nr.name),
                        color: "#2D4BA6",
                        countryCode: "MY",
                        category: "Spot",
                        isStamped: true,
                        stampStyle: "rubber",
                        firstVisited: date,
                      });
                      setPlaceQuery(nr.name);
                      setNewPlaceAddr(nr.address);
                      setNominatimResults([]);
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FAF6EE] text-[#7A3E48] cursor-pointer"
                  >
                    📍 {nr.name}
                  </button>
                ))}
              </div>
              {!selectedPlace && (
                <input
                  type="text"
                  value={newPlaceAddr}
                  onChange={(e) => setNewPlaceAddr(e.target.value)}
                  placeholder="Address / neighborhood"
                  className="w-full px-3 py-1.5 rounded-xl bg-[#F4F5FC] text-[12px] outline-none"
                />
              )}
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-2.5 rounded-2xl bg-white shadow-sm text-[12.5px] font-semibold outline-none"
              />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="px-3 py-2.5 rounded-2xl bg-white shadow-sm text-[12.5px] font-semibold outline-none"
              />
            </div>

            {/* Companions */}
            <div className="pd-card-sm p-3.5 space-y-2">
              <p className="text-[11px] font-extrabold text-[#2D4BA6] uppercase tracking-wider">
                {tr("companionsLabel")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {companions.map((c) => {
                  const active = selectedCompanionIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSelectedCompanionIds((prev) =>
                          active ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                        )
                      }
                      className={cn(
                        "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                        active ? "bg-[#2D4BA6] text-white" : "bg-[#EFF1FA] text-[#17203A]"
                      )}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={quickCompName}
                  onChange={(e) => setQuickCompName(e.target.value)}
                  placeholder="Quick add friend..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-[#F4F5FC] text-[12px] outline-none"
                />
                <button
                  type="button"
                  onClick={handleQuickAddCompanion}
                  className="px-2.5 rounded-xl bg-[#E8EEFC] text-[#2D4BA6] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mood & Rating */}
            <div className="pd-card-sm p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-[#2D4BA6] uppercase tracking-wider">
                  {tr("moodLabel")}
                </p>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setRating(st)}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={cn(
                          "w-4 h-4",
                          st <= rating ? "fill-[#F2B705] text-[#F2B705]" : "text-[#CBD2E6]"
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOOD_PRESETS.map((mp) => (
                  <button
                    key={mp}
                    type="button"
                    onClick={() => setMood(mp)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer",
                      mood === mp ? "bg-[#2D4BA6] text-white" : "bg-[#EFF1FA] text-[#525E7A]"
                    )}
                  >
                    {mp}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Little memory note from this table..."
                className="w-full px-3 py-2 rounded-xl bg-[#F4F5FC] text-[12.5px] outline-none resize-none"
              />
            </div>

            <button
              type="button"
              id="btn-save-moment"
              disabled={saving}
              onClick={handleSaveMoment}
              className="w-full py-3.5 rounded-full bg-[#2D4BA6] text-white text-[14px] font-bold shadow-lg disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : tr("saveMoment")}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
