"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Flame, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import type { SaveCategory } from "@/lib/types";
import { DISH_CALORIE_PRESETS } from "@/lib/calories";
import { useCalorieTracking } from "@/hooks/useCalorieTracking";
import { cn } from "@/lib/utils";
import { StickerImg } from "@/components/ui/StickerImg";

export function SaveDetailModal({
  momentId,
  saveId,
  onClose,
}: {
  momentId: string;
  saveId: string;
  onClose: () => void;
}) {
  const {
    moments,
    collections,
    lang,
    tr,
    updateSaveItem,
    toggleSaveInCollection,
    showToast,
  } = useDiary();
  const calorieOn = useCalorieTracking();

  const moment = moments.find((m) => m.id === momentId);
  const save = moment?.saves.find((s) => s.id === saveId);

  const [label, setLabel] = useState(save?.label ?? "");
  const [category, setCategory] = useState<SaveCategory>(save?.category ?? "food");
  const [caloriesText, setCaloriesText] = useState(
    save?.calories != null ? String(save.calories) : ""
  );
  const [tagsText, setTagsText] = useState((save?.tags ?? []).join(", "));

  if (!moment || !save) return null;

  const handleSave = async () => {
    const rawCal = caloriesText.trim();
    const parsedCal = rawCal === "" ? undefined : Number(rawCal);
    const cleanCal =
      parsedCal !== undefined && Number.isFinite(parsedCal) && parsedCal >= 0
        ? Math.min(10000, Math.round(parsedCal))
        : undefined;

    await updateSaveItem(moment.id, {
      ...save,
      label: label.trim() || save.label,
      category,
      calories: cleanCal,
      tags: tagsText
        .split(",")
        .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
        .filter(Boolean),
    });
    showToast(lang === "en" ? "Dish updated" : "Hidangan dah dikemas kini!");
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#3D405B]/45 backdrop-blur-[2px] flex items-end justify-center p-3"
    >
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="w-full max-w-[404px] max-h-[90dvh] overflow-y-auto bg-[#FFFDF7] rounded-[28px] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold tracking-[0.1em] text-[#A8452D] uppercase">
            {moment.placeName}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("close")}
            className="w-8 h-8 rounded-full bg-[#F4EFDC] flex items-center justify-center text-[#575A76] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="pd-tray py-5 flex flex-col items-center">
          <StickerImg src={save.imageUrl} alt={save.label} size={146} animatePop />
        </div>

        <div className="space-y-3">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            aria-label={lang === "en" ? "Dish name" : "Nama hidangan"}
            className="w-full px-4 py-2.5 rounded-2xl bg-[#F4F1DE] text-[14px] font-bold text-[#3D405B] outline-none"
          />

          <div className="flex gap-1.5">
            {(["food", "drink", "other"] as SaveCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  "flex-1 py-2 rounded-full text-[12px] font-bold capitalize cursor-pointer",
                  category === cat ? "bg-[#E07A5F] text-white" : "bg-[#F7EFD9] text-[#575A76]"
                )}
              >
                {cat === "food" ? (lang === "en" ? "Food" : "Makan") : cat === "drink" ? (lang === "en" ? "Drink" : "Minum") : (lang === "en" ? "Other" : "Lain")}
              </button>
            ))}
          </div>

          {/* Calorie editor (opt-in via Settings) */}
          {calorieOn && (
            <div className="rounded-2xl bg-[#FAF5E6] p-3 space-y-2">
              <label className="text-[10.5px] font-extrabold text-[#3F735B] uppercase tracking-wider flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                {lang === "en" ? "Calories (kcal)" : "Kalori (kcal)"}
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                step={10}
                value={caloriesText}
                onChange={(e) => setCaloriesText(e.target.value)}
                aria-label={lang === "en" ? "Calories (kcal)" : "Kalori (kcal)"}
                placeholder={lang === "en" ? "e.g. 520" : "cth: 520"}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FFFDF7] text-[13px] font-bold text-[#3D405B] outline-none border border-[#E6DFC5] tabular-nums"
              />
              <div className="flex flex-wrap gap-1.5">
                {DISH_CALORIE_PRESETS.map((kcal) => (
                  <button
                    key={kcal}
                    type="button"
                    data-haptic="light"
                    onClick={() => setCaloriesText(String(kcal))}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-[10.5px] font-bold tabular-nums cursor-pointer",
                      caloriesText === String(kcal)
                        ? "bg-[#3F735B] text-white"
                        : "bg-[#FFFDF7] text-[#3D405B] border border-[#E6DFC5]"
                    )}
                  >
                    {kcal} kcal
                  </button>
                ))}
              </div>
            </div>
          )}

          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            aria-label={lang === "en" ? "Tags" : "Tag"}
            placeholder={lang === "en" ? "Tags (comma separated)" : "Tag (asingkan dengan koma)"}
            className="w-full px-4 py-2 rounded-2xl bg-[#F4F1DE] text-[12.5px] outline-none"
          />

          {collections.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10.5px] font-extrabold text-[#575A76] uppercase tracking-wider">
                {lang === "en" ? "Collections" : "Koleksi"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {collections.map((col) => {
                  const inside = col.saveIds.includes(save.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => toggleSaveInCollection(save.id, col.id)}
                      className={cn(
                        "px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer",
                        inside ? "bg-[#E07A5F] text-white" : "bg-[#F7EFD9] text-[#3D405B]"
                      )}
                    >
                      {inside && <Check className="w-3 h-3" />}
                      {col.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="w-full py-3 rounded-full bg-[#B85037] text-white text-[13.5px] font-bold shadow-md cursor-pointer"
        >
          {tr("saveBtn")}
        </button>
      </motion.div>
    </motion.div>
  );
}
