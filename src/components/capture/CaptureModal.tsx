"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  Crop,
  Focus,
  ImagePlus,
  Layers,
  MapPin,
  Paintbrush,
  Plus,
  Sparkles,
  Star,
  X,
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
import {
  cropImageRegion,
  extractRawCutout,
  refineFoodCutout,
  type NormalizedRect,
} from "@/lib/stickerEngine";
import { InteractiveCropper } from "./InteractiveCropper";
import { TouchupCanvasModal } from "./TouchupCanvasModal";

interface DraftSticker {
  id: string;
  rawCutoutUrl: string;
  sourceCropUrl: string;
  cleanedCutoutUrl: string;
  imageUrl: string;
  label: string;
  category: SaveCategory;
  tags: string;
  keep: boolean;
  isolateMain: boolean;
  engine: "removebg" | "isnet_fp16" | "isnet_quint8" | "color_fallback";
}

const MOOD_PRESETS_PRK = [
  "Santai Beno",
  "Dating Kome",
  "Kenyang Perut",
  "Mengeteh Malam",
  "Raikan Kome",
];

interface CaptureModalProps {
  preset: CapturePreset | null;
  onClose: () => void;
}

export function CaptureModal({ preset, onClose }: CaptureModalProps) {
  const {
    places,
    companions,
    settings,
    lang,
    tr,
    addMoment,
    saveCompanion,
    showToast,
  } = useDiary();

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<"pick" | "crop" | "lifting" | "review" | "tag">("pick");
  const [progressMsg, setProgressMsg] = useState("");
  const [progressPct, setProgressPct] = useState(0);

  // Interactive multi-crop state
  const [tablePhotoUrl, setTablePhotoUrl] = useState<string | null>(null);
  const [isSamplePhoto, setIsSamplePhoto] = useState(false);
  const [cropRects, setCropRects] = useState<NormalizedRect[]>([
    { x: 0.14, y: 0.14, w: 0.72, h: 0.72 },
  ]);

  const [drafts, setDrafts] = useState<DraftSticker[]>([]);
  const [touchupDraftId, setTouchupDraftId] = useState<string | null>(null);

  // Tagging fields
  const defaultPlace = preset?.placeId
    ? places.find((p) => p.id === preset.placeId)
    : undefined;
  const [placeQuery, setPlaceQuery] = useState(defaultPlace?.name ?? "");
  const [selectedPlace, setSelectedPlace] = useState<PlaceStamp | null>(defaultPlace ?? null);
  const [newPlaceAddr, setNewPlaceAddr] = useState("Kuala Lumpur / Perak");
  const [nominatimResults, setNominatimResults] = useState<
    Array<{ name: string; address: string; lat: number; lng: number }>
  >([]);
  const [date, setDate] = useState(preset?.date ?? todayLocalDate());
  const [time, setTime] = useState(nowLocalTime());
  const [selectedCompanionIds, setSelectedCompanionIds] = useState<string[]>(
    preset?.companionIds ?? []
  );
  const [quickCompName, setQuickCompName] = useState("");
  const [mood, setMood] = useState("Santai Beno");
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

  const runAiLift = async (
    items: Array<{ blob: Blob; label?: string; category?: SaveCategory }>
  ) => {
    setStep("lifting");
    setProgressPct(6);
    try {
      const out: DraftSticker[] = [];

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        setProgressMsg(`${tr("liftingSaves")} (${i + 1}/${items.length})`);
        const raw = await extractRawCutout(it.blob, {
          removeBgApiKey: settings.removeBgApiKey,
          onProgress: (msg, r) => {
            setProgressMsg(`${msg} (${i + 1}/${items.length})`);
            setProgressPct(Math.round(((i + r) / items.length) * 100));
          },
        });
        const refined = await refineFoodCutout(raw.rawCutoutUrl, {
          isolateMainObject: true,
          borderPx: 14,
          canvasSize: 512,
        });

        out.push({
          id: uid("draft"),
          rawCutoutUrl: raw.rawCutoutUrl,
          sourceCropUrl: raw.sourceCropUrl,
          cleanedCutoutUrl: refined.cleanedCutoutUrl,
          imageUrl: refined.stickerUrl,
          label: it.label ?? `Hidangan ${i + 1}`,
          category: it.category ?? "food",
          tags: "",
          keep: true,
          isolateMain: true,
          engine: raw.engine,
        });
      }

      setDrafts(out);
      setProgressPct(100);
      setStep("review");
    } catch {
      showToast("Alamak, tak dapat proses gambo ni — terai lagi yob.");
      setStep(tablePhotoUrl ? "crop" : "pick");
    }
  };

  const handleToggleIsolate = async (draft: DraftSticker) => {
    const nextIsolate = !draft.isolateMain;
    const refined = await refineFoodCutout(draft.rawCutoutUrl, {
      isolateMainObject: nextIsolate,
      borderPx: 14,
      canvasSize: 512,
    });
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === draft.id
          ? {
              ...d,
              isolateMain: nextIsolate,
              cleanedCutoutUrl: refined.cleanedCutoutUrl,
              imageUrl: refined.stickerUrl,
            }
          : d
      )
    );
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    // Single photo ALWAYS goes to InteractiveCropper first so spek mata / hands / clutter are excluded!
    if (files.length === 1) {
      const url = URL.createObjectURL(files[0]);
      setIsSamplePhoto(false);
      setTablePhotoUrl(url);
      setCropRects([{ x: 0.14, y: 0.14, w: 0.72, h: 0.72 }]);
      setStep("crop");
      return;
    }

    await runAiLift(
      files.slice(0, 6).map((f, idx) => ({
        blob: f,
        label:
          f.name
            .replace(/\.[^.]+$/, "")
            .replace(/[-_]+/g, " ")
            .slice(0, 24) || `Hidangan ${idx + 1}`,
        category: "food",
      }))
    );
  };

  const handleSampleTable = () => {
    setIsSamplePhoto(true);
    setTablePhotoUrl("/avatars/usual-together.png");
    // Pre-placed tightly on the 2 iced coffees & butter croissant
    setCropRects([
      { x: 0.29, y: 0.31, w: 0.21, h: 0.3 },
      { x: 0.49, y: 0.25, w: 0.21, h: 0.29 },
      { x: 0.5, y: 0.61, w: 0.33, h: 0.28 },
    ]);
    setStep("crop");
  };

  const handleLiftFromCrops = async () => {
    if (!tablePhotoUrl || cropRects.length === 0) return;
    setStep("lifting");
    setProgressMsg(lang === "en" ? "Cropping dishes..." : "Tengah kepit hidangan...");

    try {
      const sampleLabels = ["Spanish Latte", "Iced Matcha", "Butter Croissant", "Hidangan 4"];
      const sampleCats: SaveCategory[] = ["drink", "drink", "food", "food"];
      const items: Array<{ blob: Blob; label: string; category: SaveCategory }> = [];

      for (let i = 0; i < cropRects.length; i++) {
        const blob = await cropImageRegion(tablePhotoUrl, cropRects[i], 1024);
        items.push({
          blob,
          label: isSamplePhoto ? sampleLabels[i] ?? `Hidangan ${i + 1}` : `Hidangan ${i + 1}`,
          category: isSamplePhoto ? sampleCats[i] ?? "food" : "food",
        });
      }
      await runAiLift(items);
    } catch {
      showToast("Alamak, gambo tu tak dapat dibuka — terai pilih gambo lain.");
      setStep("crop");
    }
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
      // Offline gracefully ignored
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
      quote: "Moh lepak makan sedap!",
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
      const nm = placeQuery.trim() || "Port Sedap Kome";
      newPlace = {
        id: uid("p"),
        name: nm,
        address: newPlaceAddr.trim() || "Malaysia",
        lat: 3.139 + (Math.random() - 0.5) * 0.04,
        lng: 101.6869 + (Math.random() - 0.5) * 0.04,
        initials: makeInitials(nm),
        color: BADGE_COLORS[places.length % BADGE_COLORS.length],
        countryCode: "MY",
        category: "Port",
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
        label: d.label.trim() || "Hidangan",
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
    showToast(`Dah simpan ${kept.length} gambo kat ${placeToUse.name}!`);
    onClose();
  };

  const keptCount = drafts.filter((d) => d.keep).length;
  const activeTouchup = drafts.find((d) => d.id === touchupDraftId);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#3D405B]/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        className="w-full max-w-[420px] max-h-[92dvh] overflow-y-auto bg-[#F4F1DE] rounded-t-[30px] sm:rounded-[30px] p-5 shadow-2xl space-y-4"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
              {step === "pick" && "LANGKAH 1 · TANGKAP GAMBO"}
              {step === "crop" && "KEPIT MAKANAN JE"}
              {step === "lifting" && "BUANG LATAR AI"}
              {step === "review" && "LANGKAH 2 · SEMAK PELEKAT"}
              {step === "tag" && "LANGKAH 3 · LABUN & SIMPAN"}
            </p>
            <h2 className="text-[20px] font-extrabold text-[#3D405B] leading-tight">
              {step === "pick" && tr("captureTitle")}
              {step === "crop" && tr("cropDish")}
              {step === "lifting" && tr("liftingSaves")}
              {step === "review" && tr("niceTable")}
              {step === "tag" && tr("saveMoment")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capture modal"
            className="w-9 h-9 rounded-full bg-[#FFFDF7] shadow-sm flex items-center justify-center text-[#3D405B] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: Pick or Snap */}
        {step === "pick" && (
          <div className="space-y-4">
            <p className="text-[13px] text-[#6D708A]">{tr("captureSubtitle")}</p>

            {/* AI badge info */}
            <div className="rounded-2xl bg-[#FFFDF7] px-3.5 py-2.5 flex items-center gap-2.5 border border-[#F2CC8F]/50 shadow-sm">
              <span className="w-8 h-8 rounded-xl bg-[#FDECE6] text-[#E07A5F] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <p className="text-[11.5px] font-semibold text-[#3D405B] leading-snug">
                {settings.removeBgApiKey?.trim()
                  ? "Guna remove.bg API + auto-beso objek utama"
                  : "AI Potong Power (IS-Net) percuma + auto-buang benda tepi + auto-beso 84%!"}
              </p>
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
                <span className="w-12 h-12 rounded-2xl bg-[#FDECE6] text-[#E07A5F] flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </span>
                <span className="text-[13.5px] font-extrabold text-[#3D405B]">
                  {tr("takePhoto")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="pd-card p-5 flex flex-col items-center gap-2 text-center hover:shadow-md cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#E8F3ED] text-[#81B29A] flex items-center justify-center">
                  <ImagePlus className="w-6 h-6" />
                </span>
                <span className="text-[13.5px] font-extrabold text-[#3D405B]">
                  {tr("pickPhotos")}
                </span>
              </button>
            </div>

            <button
              type="button"
              id="btn-try-sample-table"
              onClick={handleSampleTable}
              className="w-full rounded-[22px] bg-[#FFFDF7] p-3 flex items-center gap-3 shadow-sm border border-[#E8DFC5] hover:bg-[#FCF8EC] cursor-pointer text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/avatars/usual-together.png"
                alt="Sample table"
                className="w-14 h-14 rounded-2xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-extrabold text-[#E07A5F]">
                  {tr("trySample")}
                </p>
                <p className="text-[11px] text-[#6D708A]">
                  Terai kepit & buang latar kopi ais + croissant guna AI
                </p>
              </div>
              <Crop className="w-4 h-4 text-[#E07A5F] shrink-0" />
            </button>
          </div>
        )}

        {/* INTERACTIVE DRAGGABLE / RESIZABLE CROPPER */}
        {step === "crop" && tablePhotoUrl && (
          <div className="space-y-4">
            <InteractiveCropper
              imageUrl={tablePhotoUrl}
              rects={cropRects}
              onChange={setCropRects}
              addLabel={tr("addCropBox")}
              hintText={tr("cropHint")}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep("pick")}
                className="px-4 py-3 rounded-full bg-[#FFFDF7] text-[#3D405B] text-[12.5px] font-bold shadow-sm cursor-pointer"
              >
                {tr("cancel")}
              </button>
              <button
                type="button"
                id="btn-lift-stickers"
                onClick={handleLiftFromCrops}
                className="flex-1 py-3 rounded-full bg-[#E07A5F] text-white text-[13.5px] font-extrabold shadow-md cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                {tr("liftCount", { count: cropRects.length })}
              </button>
            </div>
          </div>
        )}

        {/* LIFTING PROGRESS */}
        {step === "lifting" && (
          <div className="pd-card p-8 text-center space-y-4">
            <motion.div
              animate={{ rotate: [0, 8, -8, 0], scale: [1, 1.08, 1] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
              className="w-16 h-16 rounded-full bg-[#FDECE6] text-[#E07A5F] mx-auto flex items-center justify-center"
            >
              <Sparkles className="w-7 h-7" />
            </motion.div>
            <div>
              <p className="text-[14px] font-extrabold text-[#3D405B]">
                {progressMsg || tr("liftingSaves")}
              </p>
              <p className="text-[12px] text-[#6D708A] mt-0.5">{tr("liftingHint")}</p>
            </div>
            <div className="w-full h-3 rounded-full bg-[#EAE4CE] overflow-hidden">
              <div
                className="h-full bg-[#E07A5F] transition-all duration-300 rounded-full"
                style={{ width: `${Math.max(10, progressPct)}%` }}
              />
            </div>
          </div>
        )}

        {/* STEP 2: REVIEW STICKERS (CHECKERBOARD + OBJECT ISOLATION + TOUCH-UP BRUSH) */}
        {step === "review" && (
          <div className="space-y-3.5">
            <div className={cn("grid gap-3", drafts.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
              {drafts.map((d) => (
                <div
                  key={d.id}
                  className={cn(
                    "pd-card p-3 flex flex-col gap-2 relative transition-all",
                    !d.keep && "opacity-45"
                  )}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setDrafts((prev) =>
                        prev.map((x) => (x.id === d.id ? { ...x, keep: !x.keep } : x))
                      )
                    }
                    className={cn(
                      "w-full pd-checkerboard rounded-2xl p-2 flex items-center justify-center relative cursor-pointer",
                      drafts.length === 1 ? "h-[240px]" : "h-[152px]"
                    )}
                  >
                    <span
                      className={cn(
                        "absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center text-white shadow",
                        d.keep ? "bg-[#81B29A]" : "bg-[#9193A8]"
                      )}
                    >
                      {d.keep ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    </span>
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-full bg-[#3D405B]/80 text-[#F4F1DE] text-[8px] font-bold uppercase tracking-wider">
                      {d.engine === "removebg"
                        ? "remove.bg"
                        : d.engine === "color_fallback"
                          ? "Offline"
                          : "AI"}
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={d.imageUrl}
                      alt={d.label}
                      className="w-full h-full object-contain"
                    />
                  </button>

                  <span className="font-hand text-[20px] text-[#3D405B] leading-none text-center truncate">
                    {d.label}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleIsolate(d)}
                      className={cn(
                        "flex-1 py-1.5 px-2 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer border",
                        d.isolateMain
                          ? "bg-[#FDECE6] text-[#E07A5F] border-[#E07A5F]/30"
                          : "bg-[#F4F1DE] text-[#3D405B] border-[#E6DFC5]"
                      )}
                    >
                      {d.isolateMain ? <Focus className="w-3 h-3" /> : <Layers className="w-3 h-3" />}
                      {d.isolateMain ? tr("mainObjectOnly") : tr("allObjects")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTouchupDraftId(d.id)}
                      className="py-1.5 px-2.5 rounded-full bg-[#3D405B] text-[#F4F1DE] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Paintbrush className="w-3 h-3" />
                      {tr("touchUp")}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {drafts.some((d) => d.engine === "color_fallback") && (
              <p className="text-[11px] text-[#3D405B] text-center bg-[#F7EFD9] rounded-xl px-3 py-2 border border-[#F2CC8F]">
                AI luar talian tak sempat muat turun — guna butang <strong>{tr("touchUp")}</strong> untuk kemaskan tepi.
              </p>
            )}

            <button
              type="button"
              id="btn-continue-tag"
              disabled={keptCount === 0}
              onClick={() => setStep("tag")}
              className="w-full py-3.5 rounded-full bg-[#E07A5F] text-white text-[14px] font-extrabold shadow-md disabled:opacity-40 cursor-pointer"
            >
              {tr("continueTagging")} ({keptCount})
            </button>
          </div>
        )}

        {/* STEP 3: TAG & SAVE */}
        {step === "tag" && (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {drafts
                .filter((d) => d.keep)
                .map((d) => (
                  <div key={d.id} className="pd-card-sm p-3 flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={d.imageUrl}
                      alt={d.label}
                      className="w-16 h-16 object-contain shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <input
                        type="text"
                        value={d.label}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((x) => (x.id === d.id ? { ...x, label: e.target.value } : x))
                          )
                        }
                        placeholder="Nama hidangan"
                        className="w-full px-3 py-1.5 rounded-xl bg-[#F4F1DE] text-[13px] font-bold text-[#3D405B] outline-none"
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
                              d.category === cat
                                ? "bg-[#E07A5F] text-white"
                                : "bg-[#F7EFD9] text-[#6D708A]"
                            )}
                          >
                            {cat === "food" ? tr("food") : cat === "drink" ? tr("drink") : tr("other")}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            <div className="pd-card-sm p-3.5 space-y-2">
              <label className="text-[11px] font-extrabold text-[#E07A5F] uppercase tracking-wider flex items-center gap-1">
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
                  placeholder="cth: Zus Coffee, Ipoh Kopitiam..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#F4F1DE] text-[13px] font-semibold text-[#3D405B] outline-none"
                />
                <button
                  type="button"
                  onClick={handleNominatimSearch}
                  className="px-3 rounded-xl bg-[#FDECE6] text-[#E07A5F] text-[11px] font-bold cursor-pointer"
                >
                  Cari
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
                        ? "bg-[#E07A5F] text-white"
                        : "bg-[#F7EFD9] text-[#3D405B]"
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
                        color: "#E07A5F",
                        countryCode: "MY",
                        category: "Port",
                        isStamped: true,
                        stampStyle: "rubber",
                        firstVisited: date,
                      });
                      setPlaceQuery(nr.name);
                      setNewPlaceAddr(nr.address);
                      setNominatimResults([]);
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FAF4E4] text-[#C85E43] cursor-pointer"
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
                  placeholder="Alamat / kawasan"
                  className="w-full px-3 py-1.5 rounded-xl bg-[#F4F1DE] text-[12px] outline-none"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="px-3 py-2.5 rounded-2xl bg-[#FFFDF7] shadow-sm text-[12.5px] font-semibold text-[#3D405B] outline-none"
              />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="px-3 py-2.5 rounded-2xl bg-[#FFFDF7] shadow-sm text-[12.5px] font-semibold text-[#3D405B] outline-none"
              />
            </div>

            <div className="pd-card-sm p-3.5 space-y-2">
              <p className="text-[11px] font-extrabold text-[#E07A5F] uppercase tracking-wider">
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
                        active ? "bg-[#E07A5F] text-white" : "bg-[#F7EFD9] text-[#3D405B]"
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
                  placeholder="Tambah member cepat..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-[#F4F1DE] text-[12px] outline-none"
                />
                <button
                  type="button"
                  onClick={handleQuickAddCompanion}
                  className="px-2.5 rounded-xl bg-[#FDECE6] text-[#E07A5F] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pd-card-sm p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold text-[#E07A5F] uppercase tracking-wider">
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
                          st <= rating ? "fill-[#E07A5F] text-[#E07A5F]" : "text-[#D9D2B8]"
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOOD_PRESETS_PRK.map((mp) => (
                  <button
                    key={mp}
                    type="button"
                    onClick={() => setMood(mp)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer",
                      mood === mp ? "bg-[#81B29A] text-white" : "bg-[#F7EFD9] text-[#575A76]"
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
                placeholder="Labun sikit kenangan kat meja ni..."
                className="w-full px-3 py-2 rounded-xl bg-[#F4F1DE] text-[12.5px] outline-none resize-none"
              />
            </div>

            <button
              type="button"
              id="btn-save-moment"
              disabled={saving}
              onClick={handleSaveMoment}
              className="w-full py-3.5 rounded-full bg-[#E07A5F] text-white text-[14px] font-extrabold shadow-lg disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Tengah simpan..." : tr("saveMoment")}
            </button>
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {activeTouchup && (
          <TouchupCanvasModal
            cleanedCutoutUrl={activeTouchup.cleanedCutoutUrl}
            sourceCropUrl={activeTouchup.sourceCropUrl}
            onApply={(newStickerUrl, newCleanedUrl) => {
              setDrafts((prev) =>
                prev.map((d) =>
                  d.id === activeTouchup.id
                    ? { ...d, imageUrl: newStickerUrl, cleanedCutoutUrl: newCleanedUrl }
                    : d
                )
              );
              setTouchupDraftId(null);
            }}
            onClose={() => setTouchupDraftId(null)}
            labels={{
              title: tr("touchUp"),
              erase: tr("erase"),
              restore: tr("restore"),
              undo: tr("undo"),
              done: tr("done"),
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}
