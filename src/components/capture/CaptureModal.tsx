"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  ChevronDown,
  Crop,
  Flame,
  Focus,
  ImagePlus,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  Paintbrush,
  Plus,
  Sparkles,
  Square,
  Star,
  X,
  Zap,
} from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import type { CapturePreset, PlaceStamp, SaveCategory } from "@/lib/types";
import {
  distanceKm,
  formatDistance,
  getCurrentGpsPosition,
  reverseGeocode,
  type GeoCoords,
} from "@/lib/geo";
import {
  DISH_CALORIE_PRESETS,
  estimateCaloriesForDish,
  formatKcal,
} from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import {
  BADGE_COLORS,
  cn,
  makeInitials,
  nowLocalTime,
  todayLocalDate,
  uid,
} from "@/lib/utils";
import {
  createSquarePhotoDataUrl,
  cropImageRegion,
  extractRawCutout,
  preloadCutoutModel,
  refineFoodCutout,
  type NormalizedRect,
  type RawCutoutResult,
} from "@/lib/stickerEngine";
import { triggerFeedback } from "@/lib/haptics";
import { InteractiveCropper } from "./InteractiveCropper";
import { TouchupCanvasModal } from "./TouchupCanvasModal";

type CutoutMode = "ai" | "fast" | "square";
type Step = "pick" | "crop" | "lifting" | "save";

interface DraftSticker {
  id: string;
  rawCutoutUrl: string;
  sourceCropUrl: string;
  cleanedCutoutUrl: string;
  imageUrl: string;
  label: string;
  category: SaveCategory;
  calories: string;
  tags: string;
  keep: boolean;
  isolateMain: boolean;
  engine: RawCutoutResult["engine"];
}

interface LiftItem {
  blob: Blob;
  label?: string;
  category?: SaveCategory;
  calories?: number;
}

const MOOD_PRESETS_PRK = [
  "Santai Beno",
  "Dating Kome",
  "Kenyang Perut",
  "Mengeteh Malam",
  "Raikan Kome",
];

const DEFAULT_RECT: NormalizedRect = { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
const AUTO_RECT: NormalizedRect = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 };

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
  const calorieOn = useCalorieTracking();

  const L = (prk: string, ms: string, en: string) =>
    lang === "en" ? en : lang === "ms" ? ms : prk;

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const genRef = useRef(0);
  const lastJobRef = useRef<(() => Promise<LiftItem[]>) | null>(null);

  const [step, setStep] = useState<Step>("pick");
  const [cutoutMode, setCutoutMode] = useState<CutoutMode>(
    settings.fastCutoutDefault ? "fast" : "ai"
  );
  const [progressMsg, setProgressMsg] = useState("");
  const [progressPct, setProgressPct] = useState(0);

  const [tablePhotoUrl, setTablePhotoUrl] = useState<string | null>(null);
  const [isSamplePhoto, setIsSamplePhoto] = useState(false);
  const [cropRects, setCropRects] = useState<NormalizedRect[]>([DEFAULT_RECT]);

  const [drafts, setDrafts] = useState<DraftSticker[]>([]);
  const [touchupDraftId, setTouchupDraftId] = useState<string | null>(null);

  const defaultPlace = preset?.placeId
    ? places.find((p) => p.id === preset.placeId)
    : undefined;
  const [placeQuery, setPlaceQuery] = useState(defaultPlace?.name ?? "");
  const [selectedPlace, setSelectedPlace] = useState<PlaceStamp | null>(defaultPlace ?? null);
  const [newPlaceAddr, setNewPlaceAddr] = useState("Seri Manjung, Perak");
  const [detectedCoords, setDetectedCoords] = useState<GeoCoords | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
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
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Pre-warm AI model silently the moment the modal opens
  useEffect(() => {
    preloadCutoutModel();
  }, []);

  // Cleanup object URL + cancel any in-flight run on unmount
  useEffect(() => {
    return () => {
      genRef.current++;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const matchingPlaces = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    const list = !q
      ? [...places]
      : places.filter(
          (p) => p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
        );
    if (detectedCoords) {
      list.sort(
        (a, b) =>
          distanceKm(detectedCoords, { lat: a.lat, lng: a.lng }) -
          distanceKm(detectedCoords, { lat: b.lat, lng: b.lng })
      );
    }
    return q ? list : list.slice(0, 4);
  }, [places, placeQuery, detectedCoords]);

  const setPhotoUrl = (url: string | null, isObjectUrl: boolean) => {
    if (objectUrlRef.current && objectUrlRef.current !== url) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (isObjectUrl && url) objectUrlRef.current = url;
    setTablePhotoUrl(url);
  };

  const runLift = async (getItems: () => Promise<LiftItem[]>, mode: CutoutMode) => {
    const gen = ++genRef.current;
    lastJobRef.current = getItems;
    setStep("lifting");
    setProgressPct(6);
    setProgressMsg(L("Tengah kepit hidangan...", "Memotong hidangan...", "Cropping dishes..."));

    const stale = () => gen !== genRef.current;

    try {
      const items = await getItems();
      if (stale()) return;

      const total = items.length;
      const ratios = new Array<number>(total).fill(0);
      const report = (i: number, msg: string, r: number) => {
        if (stale()) return;
        ratios[i] = r;
        setProgressMsg(total > 1 ? `${msg} (${i + 1}/${total})` : msg);
        setProgressPct(Math.round((ratios.reduce((a, b) => a + b, 0) / total) * 100));
      };

      const processOne = async (it: LiftItem, i: number): Promise<DraftSticker> => {
        const label = it.label ?? `Hidangan ${i + 1}`;
        const category = it.category ?? "food";
        const kcal = String(it.calories ?? estimateCaloriesForDish(label, category));

        if (mode === "square") {
          const squareUrl = await createSquarePhotoDataUrl(it.blob, 420);
          ratios[i] = 1;
          setProgressPct(Math.round((ratios.reduce((a, b) => a + b, 0) / total) * 100));
          return {
            id: uid("draft"),
            rawCutoutUrl: squareUrl,
            sourceCropUrl: squareUrl,
            cleanedCutoutUrl: squareUrl,
            imageUrl: squareUrl,
            label,
            category,
            calories: kcal,
            tags: "",
            keep: true,
            isolateMain: true,
            engine: "square",
          };
        }

        const raw = await extractRawCutout(it.blob, {
          mode,
          removeBgApiKey: mode === "ai" ? settings.removeBgApiKey : undefined,
          onProgress: (msg, r) => report(i, msg, Math.min(0.92, r)),
        });
        const refined = await refineFoodCutout(raw.rawCutoutUrl, {
          isolateMainObject: true,
          borderPx: 11,
          canvasSize: 384,
        });
        ratios[i] = 1;
        return {
          id: uid("draft"),
          rawCutoutUrl: raw.rawCutoutUrl,
          sourceCropUrl: raw.sourceCropUrl,
          cleanedCutoutUrl: refined.cleanedCutoutUrl,
          imageUrl: refined.stickerUrl,
          label,
          category,
          calories: kcal,
          tags: "",
          keep: true,
          isolateMain: true,
          engine: raw.engine,
        };
      };

      let out: DraftSticker[] = [];
      if (mode === "fast" || mode === "square") {
        out = await Promise.all(items.map((it, i) => processOne(it, i)));
      } else {
        for (let i = 0; i < items.length; i++) {
          if (stale()) return;
          out.push(await processOne(items[i], i));
        }
      }
      if (stale()) return;

      setDrafts(out);
      setProgressPct(100);
      triggerFeedback("success");
      setStep("save");
    } catch {
      if (stale()) return;
      showToast(
        L(
          "Gambo ni gagal dipotong — terai mod Kilat atau Persegi.",
          "Gambar gagal dipotong — cuba mod Kilat atau Persegi.",
          "Photo cutout failed — try Fast or Square mode instead."
        )
      );
      setStep(tablePhotoUrl ? "crop" : "pick");
    }
  };

  const buildCropJob =
    (url: string, rects: NormalizedRect[], sample: boolean) => async (): Promise<LiftItem[]> => {
      const sampleLabels = ["Nasi Kandar MJ Kuah Banjir", "Hidangan 2", "Hidangan 3", "Hidangan 4"];
      const sampleCals = [720, 520, 480, 450];
      const blobs = await Promise.all(rects.map((r) => cropImageRegion(url, r, 540)));
      return blobs.map((blob, i) => ({
        blob,
        label: sample ? sampleLabels[i] ?? `Hidangan ${i + 1}` : `Hidangan ${i + 1}`,
        category: "food",
        calories: sample ? sampleCals[i] ?? 520 : undefined,
      }));
    };

  const handleLiftFromCrops = () => {
    if (!tablePhotoUrl || cropRects.length === 0) return;
    void runLift(buildCropJob(tablePhotoUrl, cropRects, isSamplePhoto), cutoutMode);
  };

  const handleAutoCut = () => {
    if (!tablePhotoUrl) return;
    triggerFeedback("shutter");
    const rects = [AUTO_RECT];
    setCropRects(rects);
    void runLift(buildCropJob(tablePhotoUrl, rects, isSamplePhoto), cutoutMode);
  };

  const handleSwitchToFast = () => {
    const job = lastJobRef.current;
    if (!job) return;
    triggerFeedback("medium");
    setCutoutMode("fast");
    void runLift(job, "fast");
  };

  const handleToggleIsolate = async (draft: DraftSticker) => {
    const nextIsolate = !draft.isolateMain;
    const refined = await refineFoodCutout(draft.rawCutoutUrl, {
      isolateMainObject: nextIsolate,
      borderPx: 11,
      canvasSize: 384,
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

  const updateDraft = (id: string, patch: Partial<DraftSticker>) =>
    setDrafts((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    if (files.length === 1) {
      const url = URL.createObjectURL(files[0]);
      setIsSamplePhoto(false);
      setPhotoUrl(url, true);
      setCropRects([DEFAULT_RECT]);
      setStep("crop");
      return;
    }

    const picked = files.slice(0, 6);
    void runLift(
      async () =>
        picked.map((f, idx) => ({
          blob: f,
          label:
            f.name
              .replace(/\.[^.]+$/, "")
              .replace(/[-_]+/g, " ")
              .slice(0, 24) || `Hidangan ${idx + 1}`,
          category: "food" as SaveCategory,
        })),
      cutoutMode
    );
  };

  const handleSampleTable = () => {
    setIsSamplePhoto(true);
    setPhotoUrl("/dishes/mj-review-5.jpg", false);
    setCropRects([{ x: 0.06, y: 0.06, w: 0.88, h: 0.88 }]);
    setStep("crop");
  };

  const handleBackToCrop = () => {
    if (tablePhotoUrl) setStep("crop");
    else setStep("pick");
  };

  const handleNominatimSearch = async () => {
    const q = placeQuery.trim();
    if (!q) return;
    const queryNominatim = async (suffix: string) => {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=4&q=${encodeURIComponent(
          q + suffix
        )}`
      );
      if (!res.ok) return [];
      return (await res.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
        name?: string;
      }>;
    };
    try {
      let data = await queryNominatim(" Seri Manjung Perak Malaysia");
      if (data.length === 0) {
        data = await queryNominatim(" Malaysia");
      }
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

  const handleUseGpsLocation = async () => {
    if (gpsLoading) return;
    setGpsLoading(true);
    try {
      const coords = await getCurrentGpsPosition();
      setDetectedCoords(coords);
      setSelectedPlace(null);
      const rev = await reverseGeocode(coords.lat, coords.lng);
      if (rev) {
        setNewPlaceAddr(rev.address);
        if (!placeQuery.trim()) {
          setPlaceQuery(rev.name);
        }
        setNominatimResults([
          { name: rev.name, address: rev.address, lat: coords.lat, lng: coords.lng },
        ]);
      }
      showToast(L("Lokasi GPS dah dikesan!", "Lokasi GPS berjaya dikesan!", "GPS location synced!"));
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : L("Tak dapat kesan lokasi GPS.", "Gagal mengesan lokasi GPS.", "Could not detect GPS.");
      showToast(msg);
    } finally {
      setGpsLoading(false);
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
    if (kept.length === 0 || saving) return;
    setSaving(true);
    triggerFeedback("success");

    const momentId = uid("m");
    let placeToUse = selectedPlace;
    let newPlace: PlaceStamp | undefined;

    if (!placeToUse) {
      const nm = placeQuery.trim() || "Port Seri Manjung";
      newPlace = {
        id: uid("p"),
        name: nm,
        address: newPlaceAddr.trim() || "Seri Manjung, Perak",
        lat: detectedCoords?.lat ?? 4.199 + (Math.random() - 0.5) * 0.012,
        lng: detectedCoords?.lng ?? 100.664 + (Math.random() - 0.5) * 0.012,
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
      saves: kept.map((d) => {
        const rawCal = d.calories.trim();
        const parsedCal = rawCal === "" ? undefined : Number(rawCal);
        const cleanCal =
          parsedCal !== undefined && Number.isFinite(parsedCal) && parsedCal >= 0
            ? Math.min(10000, Math.round(parsedCal))
            : undefined;
        return {
          id: uid("s"),
          momentId,
          imageUrl: d.imageUrl,
          label: d.label.trim() || "Hidangan",
          category: d.category,
          ...(calorieOn && cleanCal !== undefined ? { calories: cleanCal } : {}),
          tags: d.tags
            .split(",")
            .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
            .filter(Boolean),
          collectionIds: [],
          createdAt: new Date().toISOString(),
        };
      }),
    };

    try {
      await addMoment(moment, newPlace);
    } finally {
      setSaving(false);
    }
    showToast(
      L(
        `Dah simpan ${kept.length} gambo kat ${placeToUse.name}!`,
        `${kept.length} gambar disimpan di ${placeToUse.name}!`,
        `Saved ${kept.length} dish${kept.length > 1 ? "es" : ""} at ${placeToUse.name}!`
      )
    );
    onClose();
  };

  const keptDrafts = drafts.filter((d) => d.keep);
  const keptCount = keptDrafts.length;
  const totalDraftCalories = keptDrafts.reduce((sum, d) => {
    const n = Number(d.calories);
    return sum + (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);
  }, 0);
  const activeTouchup = drafts.find((d) => d.id === touchupDraftId);

  const extrasSummary = [
    date === todayLocalDate() ? L("Hari ni", "Hari ini", "Today") : date,
    mood,
    `${rating}★`,
  ].join(" · ");

  const engineBadge = (e: DraftSticker["engine"]) =>
    e === "square"
      ? L("Persegi", "Persegi", "Square")
      : e === "removebg"
        ? "Poof AI"
        : e === "fast_subject"
          ? "Kilat"
          : e === "color_fallback"
            ? "Offline"
            : "AI";

  const catLabel = (cat: SaveCategory) =>
    cat === "food"
      ? L("Makan", "Makan", "Food")
      : cat === "drink"
        ? L("Minum", "Minum", "Drink")
        : L("Lain", "Lain", "Other");

  /* ---------- Reusable pieces ---------- */

  const modeToggle = (
    <div className="flex items-center gap-1 bg-[#FFFDF7] p-1 rounded-full border border-[#E6DFC5] shadow-sm w-fit flex-wrap">
      <button
        type="button"
        data-haptic="light"
        onClick={() => setCutoutMode("ai")}
        className={cn(
          "px-2.5 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors",
          cutoutMode === "ai" ? "bg-[#B85037] text-white shadow-sm" : "text-[#3D405B]"
        )}
      >
        <Sparkles className="w-3 h-3" />
        {L("AI Kemas", "AI Kemas", "AI Clean")}
      </button>
      <button
        type="button"
        data-haptic="light"
        onClick={() => setCutoutMode("fast")}
        className={cn(
          "px-2.5 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors",
          cutoutMode === "fast" ? "bg-[#3F735B] text-white shadow-sm" : "text-[#3D405B]"
        )}
      >
        <Zap className="w-3 h-3" />
        {L("Kilat", "Kilat", "Fast")}
      </button>
      <button
        type="button"
        data-haptic="light"
        onClick={() => setCutoutMode("square")}
        className={cn(
          "px-2.5 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors",
          cutoutMode === "square" ? "bg-[#3D405B] text-white shadow-sm" : "text-[#3D405B]"
        )}
      >
        <Square className="w-3 h-3" />
        {L("Persegi", "Persegi", "Square")}
      </button>
    </div>
  );

  const categoryPills = (d: DraftSticker) => (
    <div className="flex items-center gap-1">
      {(["food", "drink", "other"] as SaveCategory[]).map((cat) => (
        <button
          key={cat}
          type="button"
          data-haptic="light"
          onClick={() => updateDraft(d.id, { category: cat })}
          className={cn(
            "px-2.5 py-1 rounded-full text-[10.5px] font-bold cursor-pointer",
            d.category === cat ? "bg-[#E07A5F] text-white" : "bg-[#F7EFD9] text-[#575A76]"
          )}
        >
          {catLabel(cat)}
        </button>
      ))}
    </div>
  );

  const isolateButton = (d: DraftSticker, compact: boolean) => (
    <button
      type="button"
      onClick={() => handleToggleIsolate(d)}
      className={cn(
        "py-1.5 px-2.5 rounded-full text-[10px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer border",
        d.isolateMain
          ? "bg-[#FDECE6] text-[#A8452D] border-[#E07A5F]/30"
          : "bg-[#F4F1DE] text-[#3D405B] border-[#E6DFC5]"
      )}
    >
      {d.isolateMain ? <Focus className="w-3 h-3" /> : <Layers className="w-3 h-3" />}
      {compact
        ? L("Objek Utama", "Objek Utama", "Main")
        : d.isolateMain
          ? tr("mainObjectOnly")
          : tr("allObjects")}
    </button>
  );

  const touchupButton = (d: DraftSticker, compact: boolean) => (
    <button
      type="button"
      onClick={() => setTouchupDraftId(d.id)}
      className="py-1.5 px-2.5 rounded-full bg-[#3D405B] text-[#F4F1DE] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
    >
      <Paintbrush className="w-3 h-3" />
      {compact ? L("Kemas", "Kemas", "Edit") : tr("touchUp")}
    </button>
  );

  const nameInput = (d: DraftSticker) => (
    <input
      type="text"
      value={d.label}
      onChange={(e) => updateDraft(d.id, { label: e.target.value })}
      aria-label={L("Nama hidangan", "Nama hidangan", "Dish name")}
      placeholder={L("Nama hidangan", "Nama hidangan", "Dish name")}
      className="w-full px-3 py-2 rounded-xl bg-[#F4F1DE] text-[13px] font-bold text-[#3D405B] outline-none"
    />
  );

  const calorieEditor = (d: DraftSticker) => {
    if (!calorieOn) return null;
    return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#3F735B] shrink-0">
          <Flame className="w-3 h-3" />
          kcal
        </span>
        <input
          type="number"
          min={0}
          max={10000}
          step={10}
          value={d.calories}
          onChange={(e) => updateDraft(d.id, { calories: e.target.value })}
          placeholder="cth: 520"
          aria-label={L("Kalori (kcal)", "Kalori (kcal)", "Calories (kcal)")}
          className="w-24 px-2.5 py-1.5 rounded-xl bg-[#F4F1DE] text-[12px] font-bold text-[#3D405B] outline-none tabular-nums"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {DISH_CALORIE_PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            data-haptic="light"
            onClick={() => updateDraft(d.id, { calories: String(preset) })}
            className={cn(
              "px-2 py-0.5 rounded-full text-[9.5px] font-bold tabular-nums cursor-pointer",
              d.calories === String(preset)
                ? "bg-[#3F735B] text-white"
                : "bg-[#F7EFD9] text-[#3D405B]"
            )}
          >
            {preset}
          </button>
        ))}
      </div>
    </div>
  );
  };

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
        className="relative w-full max-w-[420px] max-h-[92dvh] overflow-y-auto bg-[#F4F1DE] rounded-t-[30px] sm:rounded-[30px] p-5 pb-0 shadow-2xl space-y-4"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold tracking-[0.12em] text-[#E07A5F] uppercase">
              {step === "pick" && L("LANGKAH 1 · TANGKAP GAMBO", "LANGKAH 1 · AMBIL GAMBAR", "STEP 1 · SNAP")}
              {step === "crop" && L("KEPIT MAKANAN JE", "POTONG MAKANAN SAHAJA", "CROP THE FOOD")}
              {step === "lifting" && (cutoutMode === "fast" ? "KILAT" : "BUANG LATAR AI")}
              {step === "save" && L("LANGKAH 3 · SIMPAN", "LANGKAH 3 · SIMPAN", "STEP 3 · SAVE")}
            </p>
            <h2 className="text-[20px] font-extrabold text-[#3D405B] leading-tight">
              {step === "pick" && tr("captureTitle")}
              {step === "crop" && tr("cropDish")}
              {step === "lifting" && tr("liftingSaves")}
              {step === "save" && tr("saveMoment")}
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

        {/* PICK */}
        {step === "pick" && (
          <div className="space-y-4 pb-5">
            <p className="text-[13px] text-[#6D708A]">{tr("captureSubtitle")}</p>

            {modeToggle}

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
                data-haptic="medium"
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
                data-haptic="medium"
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
                src="/dishes/mj-review-5.jpg"
                alt="Nasi Kandar MJ"
                className="w-14 h-14 rounded-2xl object-cover shrink-0 border-2 border-white shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-extrabold text-[#A8452D]">
                  {tr("trySample")}
                </p>
                <p className="text-[11px] text-[#575A76]">
                  {L(
                    "Terai potong pelekat AI Nasi Kandar MJ",
                    "Cuba potong pelekat AI Nasi Kandar MJ",
                    "Try AI sticker cutout on Nasi Kandar MJ"
                  )}
                </p>
              </div>
              <Crop className="w-4 h-4 text-[#A8452D] shrink-0" />
            </button>
          </div>
        )}

        {/* CROP */}
        {step === "crop" && tablePhotoUrl && (
          <div className="space-y-3 pb-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              {modeToggle}
              <button
                type="button"
                data-haptic="none"
                onClick={handleAutoCut}
                className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-[#3D405B] text-[#F4F1DE] text-[11px] font-extrabold shadow-sm cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-[#F2CC8F]" />
                {cutoutMode === "square"
                  ? L("Terus Persegi", "Terus Persegi", "Quick Square")
                  : L("Potong Terus (Auto)", "Potong Terus (Auto)", "Auto-Cut")}
              </button>
            </div>

            <InteractiveCropper
              imageUrl={tablePhotoUrl}
              rects={cropRects}
              onChange={setCropRects}
              addLabel={`+ ${tr("addCropBox")}`}
              hintText={tr("cropHint")}
              centerLabel={L("Tengah", "Tengah", "Center")}
              fullLabel={L("Penuh", "Penuh", "Full")}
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
                data-haptic="shutter"
                onClick={handleLiftFromCrops}
                className="flex-1 py-3 rounded-full bg-[#B85037] text-white text-[13.5px] font-extrabold shadow-md cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {cutoutMode === "square" ? <Square className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                {cutoutMode === "square"
                  ? L(
                      `Guna ${cropRects.length} Foto Persegi`,
                      `Guna ${cropRects.length} Foto Persegi`,
                      `Use ${cropRects.length} Square Photo${cropRects.length > 1 ? "s" : ""}`
                    )
                  : tr("liftCount", { count: cropRects.length })}
              </button>
            </div>
          </div>
        )}

        {/* LIFTING */}
        {step === "lifting" && (
          <div className="pd-card p-6 text-center space-y-4 mb-5">
            <motion.div
              animate={{ rotate: [0, 8, -8, 0], scale: [1, 1.08, 1] }}
              transition={{ repeat: Infinity, duration: 1.4 }}
              className="w-14 h-14 rounded-full bg-[#FDECE6] text-[#E07A5F] mx-auto flex items-center justify-center"
            >
              {cutoutMode === "fast" ? <Zap className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
            </motion.div>
            <div>
              <p className="text-[14px] font-extrabold text-[#3D405B]">
                {progressMsg || tr("liftingSaves")}
              </p>
              <p className="text-[12px] text-[#6D708A] mt-0.5">{tr("liftingHint")}</p>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#EAE4CE] overflow-hidden">
              <div
                className="h-full bg-[#E07A5F] transition-[width] duration-300 rounded-full"
                style={{ width: `${Math.max(10, progressPct)}%` }}
              />
            </div>
            {cutoutMode === "ai" && (
              <button
                type="button"
                data-haptic="medium"
                onClick={handleSwitchToFast}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E8F3ED] text-[#3D405B] text-[12px] font-extrabold border border-[#81B29A]/50 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-[#81B29A]" />
                {L(
                  "Lama beno? Tukar ke Kilat (<1s)",
                  "Lama sangat? Tukar ke Kilat (<1s)",
                  "Taking long? Switch to Instant (<1s)"
                )}
              </button>
            )}
          </div>
        )}

        {/* SAVE (combined review + tag) */}
        {step === "save" && (
          <div className="space-y-3.5">
            {drafts.length === 1 ? (
              (() => {
                const d = drafts[0];
                const isSquare = d.engine === "square";
                return (
                  <div className="pd-card p-3 space-y-2.5">
                    <div
                      className={cn(
                        "w-full rounded-2xl flex items-center justify-center relative overflow-hidden",
                        isSquare ? "h-[210px] bg-[#FAF5E6] p-2" : "h-[200px] pd-checkerboard p-2"
                      )}
                    >
                      <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded-full bg-[#3D405B]/85 text-[#F4F1DE] text-[8.5px] font-bold uppercase tracking-wider">
                        {engineBadge(d.engine)}
                      </span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={d.imageUrl}
                        alt={d.label}
                        className={
                          isSquare
                            ? "w-[190px] h-[190px] object-cover rounded-2xl border-2 border-white shadow-md"
                            : "w-full h-full object-contain"
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isSquare && isolateButton(d, false)}
                      {!isSquare && touchupButton(d, false)}
                      <button
                        type="button"
                        onClick={handleBackToCrop}
                        className="py-1.5 px-2.5 rounded-full bg-[#F7EFD9] text-[#3D405B] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer border border-[#F2CC8F]"
                      >
                        <Crop className="w-3 h-3" />
                        {L("Kepit semula", "Kepit semula", "Re-crop")}
                      </button>
                    </div>
                    {nameInput(d)}
                    {categoryPills(d)}
                    {calorieEditor(d)}
                  </div>
                );
              })()
            ) : (
              <div className="space-y-2.5">
                {drafts.map((d) => {
                  const isSquare = d.engine === "square";
                  return (
                    <div
                      key={d.id}
                      className={cn(
                        "pd-card-sm p-2.5 flex items-start gap-3 transition-opacity",
                        !d.keep && "opacity-45"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => updateDraft(d.id, { keep: !d.keep })}
                        className={cn(
                          "relative w-[104px] h-[104px] shrink-0 rounded-2xl flex items-center justify-center cursor-pointer overflow-hidden",
                          isSquare ? "bg-[#FAF5E6] p-1" : "pd-checkerboard p-1.5"
                        )}
                        aria-label="Toggle keep"
                      >
                        <span
                          className={cn(
                            "absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full flex items-center justify-center text-white shadow",
                            d.keep ? "bg-[#3F735B]" : "bg-[#9193A8]"
                          )}
                        >
                          {d.keep ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                        </span>
                        <span className="absolute top-1.5 left-1.5 z-10 px-1 py-0.5 rounded-full bg-[#3D405B]/85 text-[#F4F1DE] text-[7px] font-bold uppercase tracking-wider">
                          {engineBadge(d.engine)}
                        </span>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={d.imageUrl}
                          alt={d.label}
                          className={
                            isSquare
                              ? "w-full h-full object-cover rounded-xl border border-white"
                              : "w-full h-full object-contain"
                          }
                        />
                      </button>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        {nameInput(d)}
                        {categoryPills(d)}
                        {calorieEditor(d)}
                        {!isSquare && (
                          <div className="flex items-center gap-1.5">
                            {isolateButton(d, true)}
                            {touchupButton(d, true)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {drafts.some((d) => d.engine === "color_fallback") && (
              <p className="text-[11px] text-[#3D405B] text-center bg-[#F7EFD9] rounded-xl px-3 py-2 border border-[#F2CC8F]">
                {L("AI luar talian tak sempat muat turun — guna butang ", "AI luar talian — guna butang ", "Offline AI unavailable — use ")}
                <strong>{tr("touchUp")}</strong>
                {L(" untuk kemaskan tepi.", " untuk kemaskan tepi.", " to tidy the edges.")}
              </p>
            )}

            {/* Place */}
            <div className="pd-card-sm p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-extrabold text-[#A8452D] uppercase tracking-wider flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {tr("placeLabel")}
                </label>
                <button
                  type="button"
                  id="btn-capture-gps"
                  data-haptic="light"
                  onClick={handleUseGpsLocation}
                  disabled={gpsLoading}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors",
                    detectedCoords
                      ? "bg-[#2563EB] text-white"
                      : "bg-[#E8F3ED] text-[#3F735B] hover:bg-[#D5EADF]"
                  )}
                >
                  {gpsLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <LocateFixed className="w-3 h-3" />
                  )}
                  <span>
                    {detectedCoords
                      ? L("GPS Aktif", "GPS Aktif", "GPS Synced")
                      : L("Lokasi Saya", "Lokasi Saya", "Use GPS")}
                  </span>
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => {
                    setPlaceQuery(e.target.value);
                    setSelectedPlace(null);
                  }}
                  aria-label={tr("placeLabel")}
                  placeholder={L(
                    "cth: Swissomelt, Restoran Madinah, Nasi Kandar MJ...",
                    "cth: Swissomelt, Restoran Madinah, Nasi Kandar MJ...",
                    "e.g. Swissomelt, Restoran Madinah, Nasi Kandar MJ..."
                  )}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#F4F1DE] text-[13px] font-semibold text-[#3D405B] outline-none"
                />
                <button
                  type="button"
                  onClick={handleNominatimSearch}
                  className="px-3 rounded-xl bg-[#FDECE6] text-[#A8452D] text-[11px] font-bold cursor-pointer"
                >
                  {L("Cari", "Cari", "Find")}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {matchingPlaces.slice(0, 4).map((p) => {
                  const dist = detectedCoords
                    ? formatDistance(distanceKm(detectedCoords, { lat: p.lat, lng: p.lng }))
                    : null;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-haptic="light"
                      onClick={() => {
                        setSelectedPlace(p);
                        setPlaceQuery(p.name);
                        setNominatimResults([]);
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer inline-flex items-center gap-1",
                        selectedPlace?.id === p.id
                          ? "bg-[#B85037] text-white"
                          : "bg-[#F7EFD9] text-[#3D405B]"
                      )}
                    >
                      <span>{p.name}</span>
                      {dist && <span className="opacity-75 text-[9.5px] font-semibold">· {dist}</span>}
                    </button>
                  );
                })}
                {nominatimResults.map((nr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    data-haptic="light"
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
            </div>

            {/* Collapsible extras */}
            <div className="pd-card-sm overflow-hidden">
              <button
                type="button"
                data-haptic="light"
                onClick={() => setExtrasOpen((o) => !o)}
                aria-expanded={extrasOpen}
                className="w-full px-3.5 py-3 flex items-center gap-2 text-left cursor-pointer"
              >
                <Plus
                  className={cn(
                    "w-4 h-4 text-[#E07A5F] shrink-0 transition-transform",
                    extrasOpen && "rotate-45"
                  )}
                />
                <span className="text-[12px] font-extrabold text-[#3D405B] flex-1 min-w-0 truncate">
                  {L("Tarikh, kome, mood & labun", "Tarikh, rakan, mood & nota", "Date, friends, mood & notes")}
                </span>
                {!extrasOpen && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F7EFD9] text-[10px] font-bold text-[#6D708A] shrink-0 max-w-[48%] truncate">
                    {extrasSummary}
                  </span>
                )}
                <ChevronDown
                  className={cn(
                    "w-4 h-4 text-[#6D708A] shrink-0 transition-transform",
                    extrasOpen && "rotate-180"
                  )}
                />
              </button>

              {extrasOpen && (
                <div className="px-3.5 pb-3.5 space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="px-3 py-2.5 rounded-2xl bg-[#F4F1DE] text-[12.5px] font-semibold text-[#3D405B] outline-none"
                    />
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="px-3 py-2.5 rounded-2xl bg-[#F4F1DE] text-[12.5px] font-semibold text-[#3D405B] outline-none"
                    />
                  </div>

                  <div className="space-y-2">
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
                            data-haptic="light"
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
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={quickCompName}
                        onChange={(e) => setQuickCompName(e.target.value)}
                        aria-label={L("Tambah member cepat", "Tambah rakan pantas", "Quick add friend")}
                        placeholder={L("Tambah member cepat...", "Tambah rakan pantas...", "Quick add friend...")}
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#F4F1DE] text-[12px] outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleQuickAddCompanion}
                        aria-label="Add companion"
                        className="px-2.5 rounded-xl bg-[#FDECE6] text-[#E07A5F] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-extrabold text-[#E07A5F] uppercase tracking-wider">
                        {tr("moodLabel")}
                      </p>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((st) => (
                          <button
                            key={st}
                            type="button"
                            data-haptic="light"
                            onClick={() => setRating(st)}
                            aria-label={`${st} star`}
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
                          data-haptic="light"
                          onClick={() => setMood(mp)}
                          className={cn(
                            "px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer",
                            mood === mp ? "bg-[#3F735B] text-white" : "bg-[#F7EFD9] text-[#575A76]"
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
                      aria-label={tr("notesLabel")}
                      placeholder={L(
                        "Labun sikit kenangan kat meja ni...",
                        "Nota kenangan di meja ini...",
                        "A little note about this table..."
                      )}
                      className="w-full px-3 py-2 rounded-xl bg-[#F4F1DE] text-[12.5px] outline-none resize-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Sticky CTA */}
            <div className="sticky bottom-0 -mx-5 px-5 pt-3 pb-5 bg-gradient-to-t from-[#F4F1DE] via-[#F4F1DE] to-[#F4F1DE]/80 space-y-2">
              {calorieOn && keptCount > 0 && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-full bg-[#E8F3ED] text-[#3F735B] text-[11.5px] font-extrabold tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" />
                    {L("Jumlah sesi", "Jumlah sesi", "Session total")}
                  </span>
                  <span>{formatKcal(totalDraftCalories)}</span>
                </div>
              )}
              <button
                type="button"
                id="btn-save-moment"
                data-haptic="success"
                disabled={saving || keptCount === 0}
                onClick={handleSaveMoment}
                className="w-full py-3.5 rounded-full bg-[#B85037] text-white text-[14.5px] font-extrabold shadow-lg disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? L("Tengah simpan...", "Sedang menyimpan...", "Saving...")
                  : L(
                      `Simpan Terus! (${keptCount})`,
                      `Simpan Terus! (${keptCount})`,
                      `Save Now! (${keptCount})`
                    )}
              </button>
            </div>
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
