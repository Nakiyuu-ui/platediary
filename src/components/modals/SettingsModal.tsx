"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, Download, Flame, KeyRound, LogIn, LogOut, RefreshCw, Trash2, Upload, Vibrate, Volume2, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import {
  CALORIE_GOAL_PRESETS,
  DEFAULT_DAILY_CALORIE_GOAL,
  getDailyCalorieGoal,
  isCalorieTrackingEnabled,
  setCalorieTrackingEnabled,
  setDailyCalorieGoal,
  subscribeCalorieGoal,
  subscribeCalorieTracking,
} from "@/lib/calories";
import {
  getTactilePrefs,
  setTactilePrefs,
  subscribeTactilePrefs,
  triggerFeedback,
  type TactilePrefs,
} from "@/lib/haptics";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const {
    user,
    signInWithGoogle,
    signOutUser,
    settings,
    tr,
    updateSettings,
    clearAllData,
    restoreDemoData,
    exportBackup,
    importBackup,
    showToast,
  } = useDiary();
  const [showApiKey, setShowApiKey] = useState(Boolean(settings.removeBgApiKey));
  const [apiDraft, setApiDraft] = useState(settings.removeBgApiKey ?? "");
  const [tactile, setTactile] = useState<TactilePrefs>({ soundEnabled: true, hapticsEnabled: true });
  const [calorieOn, setCalorieOn] = useState(false);
  const [calorieGoal, setCalorieGoal] = useState(DEFAULT_DAILY_CALORIE_GOAL);

  useEffect(() => {
    setTactile(getTactilePrefs());
    setCalorieOn(isCalorieTrackingEnabled());
    setCalorieGoal(getDailyCalorieGoal());
    const unsubTactile = subscribeTactilePrefs(setTactile);
    const unsubCal = subscribeCalorieTracking(setCalorieOn);
    const unsubGoal = subscribeCalorieGoal(setCalorieGoal);
    return () => {
      unsubTactile();
      unsubCal();
      unsubGoal();
    };
  }, []);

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
      await importBackup(await file.text());
      onClose();
    } catch {
      showToast("Fail JSON tak sah yob");
    }
  };

  const langs: Array<{ id: Language; label: string }> = [
    { id: "prk", label: "Perak" },
    { id: "ms", label: "BM" },
    { id: "en", label: "EN" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#3D405B]/50 backdrop-blur-[2px] flex items-end justify-center p-3"
    >
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="w-full max-w-[404px] max-h-[88dvh] overflow-y-auto bg-[#FFFDF7] rounded-[28px] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[19px] font-extrabold text-[#3D405B]">{tr("settingsTitle")}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("close")}
            className="w-8 h-8 rounded-full bg-[#F4F1DE] flex items-center justify-center text-[#575A76] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Account / Sign in with Google */}
        <div className="rounded-2xl bg-[#FAF4E4] border border-[#E6D8B8] p-3.5">
          {user ? (
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? "Account"}
                    className="w-10 h-10 rounded-full object-cover shrink-0 border-2 border-white shadow-sm"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-[13px] font-extrabold text-[#3D405B] truncate">
                    {user.displayName || "Akaun Kome"}
                  </p>
                  <p className="text-[10.5px] text-[#6D708A] truncate">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await signOutUser();
                  onClose();
                }}
                className="px-3 py-1.5 rounded-full bg-[#FFFDF7] text-[#3D405B] text-[11px] font-bold inline-flex items-center gap-1 shadow-sm shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const signed = await signInWithGoogle();
                if (signed) showToast(`Hai ${signed.displayName ?? "yob"}!`);
              }}
              className="w-full py-2.5 rounded-full bg-[#B85037] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign in with Google
            </button>
          )}
        </div>

        {/* 3-Way Language Switcher: Perak | BM | EN */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13.5px] font-bold text-[#3D405B]">{tr("language")}</span>
          <div className="bg-[#F4F1DE] rounded-full p-1 flex gap-1">
            {langs.map((l) => (
              <button
                key={l.id}
                type="button"
                id={`btn-lang-${l.id}`}
                onClick={() => updateSettings({ language: l.id })}
                className={cn(
                  "px-3 py-1 rounded-full text-[11.5px] font-extrabold cursor-pointer transition-colors",
                  settings.language === l.id
                    ? "bg-[#E07A5F] text-white"
                    : "text-[#575A76]"
                )}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {/* Timeline style */}
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-bold text-[#3D405B]">{tr("viewMode")}</span>
          <div className="bg-[#F4F1DE] rounded-full p-1 flex gap-1">
            <button
              type="button"
              onClick={() => updateSettings({ viewMode: "cozy" })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                settings.viewMode === "cozy" ? "bg-[#E07A5F] text-white" : "text-[#575A76]"
              )}
            >
              {tr("cozy")}
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ viewMode: "compact" })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                settings.viewMode === "compact" ? "bg-[#E07A5F] text-white" : "text-[#575A76]"
              )}
            >
              {tr("compact")}
            </button>
          </div>
        </div>

        {/* Sound & Haptics */}
        <div className="rounded-2xl bg-[#FAF4E4] border border-[#E6D8B8] p-3.5 space-y-3">
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#3D405B]">
            <Vibrate className="w-3.5 h-3.5 text-[#E07A5F]" />
            {settings.language === "en" ? "Sound & Haptics" : "Bunyi & Getaran"}
          </p>
          {(
            [
              {
                key: "soundEnabled" as const,
                icon: Volume2,
                label: settings.language === "en" ? "Tap Sound" : "Bunyi Ketikan",
              },
              {
                key: "hapticsEnabled" as const,
                icon: Vibrate,
                label: settings.language === "en" ? "Haptic Vibration" : "Getaran Haptic",
              },
            ]
          ).map((row) => {
            const on = tactile[row.key];
            const RowIcon = row.icon;
            return (
              <div key={row.key} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] font-bold text-[#3D405B]">
                  <RowIcon className="w-4 h-4 text-[#81B29A]" />
                  {row.label}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={row.label}
                  data-haptic="none"
                  onClick={() => {
                    const next = !on;
                    setTactilePrefs({ [row.key]: next });
                    if (next) triggerFeedback("medium");
                  }}
                  className={cn(
                    "relative w-[46px] h-[28px] rounded-full shrink-0 cursor-pointer transition-colors border border-[#E6D8B8]",
                    on ? "bg-[#81B29A]" : "bg-[#E6D8B8]"
                  )}
                >
                  <span
                    className={cn(
                      "absolute top-[2px] left-[2px] w-[22px] h-[22px] rounded-full bg-white shadow-[0_2px_4px_rgba(61,64,91,0.25)] transition-transform duration-200",
                      on && "translate-x-[18px]"
                    )}
                  />
                </button>
              </div>
            );
          })}
        </div>

        {/* Monitor Kalori & Diet (off by default) */}
        <div className="rounded-2xl bg-[#FAF4E4] border border-[#E6D8B8] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#3D405B]">
                <Flame className="w-4 h-4 text-[#3F735B] shrink-0" />
                {settings.language === "en" ? "Calorie Monitor" : "Monitor Kalori"}
              </p>
              <p className="text-[10.5px] text-[#575A76]">
                {settings.language === "en"
                  ? "Show kcal tracking for diet monitoring"
                  : "Papar kiraan kcal untuk pantau diet"}
              </p>
            </div>
            <button
              type="button"
              id="toggle-calorie-monitor"
              role="switch"
              aria-checked={calorieOn}
              aria-label={settings.language === "en" ? "Calorie Monitor" : "Monitor Kalori"}
              data-haptic="none"
              onClick={() => {
                const next = !calorieOn;
                setCalorieTrackingEnabled(next);
                triggerFeedback("medium");
                showToast(
                  next
                    ? settings.language === "en"
                      ? "Calorie monitor enabled"
                      : "Monitor kalori diaktifkan!"
                    : settings.language === "en"
                      ? "Calorie monitor hidden"
                      : "Monitor kalori ditutup."
                );
              }}
              className={cn(
                "relative w-[46px] h-[28px] rounded-full shrink-0 cursor-pointer transition-colors border border-[#E6D8B8]",
                calorieOn ? "bg-[#3F735B]" : "bg-[#E6D8B8]"
              )}
            >
              <span
                className={cn(
                  "absolute top-[2px] left-[2px] w-[22px] h-[22px] rounded-full bg-white shadow-[0_2px_4px_rgba(61,64,91,0.25)] transition-transform duration-200",
                  calorieOn && "translate-x-[18px]"
                )}
              />
            </button>
          </div>

          {calorieOn && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#E6DFC5]">
              {CALORIE_GOAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-haptic="light"
                  onClick={() => setDailyCalorieGoal(preset)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[10.5px] font-bold tabular-nums cursor-pointer",
                    calorieGoal === preset
                      ? "bg-[#3F735B] text-white"
                      : "bg-[#FFFDF7] text-[#3D405B] border border-[#E6DFC5]"
                  )}
                >
                  {preset.toLocaleString("en-US")} kcal
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Optional Poof AI API Key (stays strictly in browser memory) */}
        <div className="rounded-2xl bg-[#FAF4E4] border border-[#E6D8B8] p-3 space-y-2">
          <button
            type="button"
            onClick={() => setShowApiKey((v) => !v)}
            className="w-full flex items-center justify-between text-[12px] font-extrabold text-[#3D405B] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#A8452D]" />
              Poof AI API Key (Pilihan)
            </span>
            <ChevronDown className={cn("w-4 h-4 transition-transform", showApiKey && "rotate-180")} />
          </button>
          {showApiKey && (
            <div className="space-y-2 pt-1">
              <p className="text-[10.5px] text-[#575A76]">
                100 gambo/bulan percuma di poof.bg. Kosongkan untuk guna key server atau potongan AI percuma dalam app. Key ni kekal sementara dalam sesi pelayar mike je.
              </p>
              <div className="flex gap-1.5">
                <input
                  type="password"
                  value={apiDraft}
                  onChange={(e) => setApiDraft(e.target.value)}
                  aria-label="Poof AI API Key"
                  placeholder="API Key Poof (poof.bg)..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-[#FFFDF7] text-[12px] outline-none border border-[#E6DFC5]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await updateSettings({ removeBgApiKey: apiDraft.trim() });
                    showToast(apiDraft.trim() ? "Key Poof dipakai untuk sesi ni!" : "Guna server / AI percuma balik.");
                  }}
                  className="px-3 rounded-xl bg-[#3F735B] text-white text-[11px] font-bold cursor-pointer"
                >
                  {tr("saveBtn")}
                </button>
              </div>
            </div>
          )}
        </div>

        <hr className="border-[#ECE6CE]" />

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleExport}
            className="w-full py-2.5 rounded-2xl bg-[#F4F1DE] text-[#3D405B] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#E07A5F]" />
            {tr("exportBackup")}
          </button>

          <input ref={fileRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full py-2.5 rounded-2xl bg-[#F4F1DE] text-[#3D405B] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#81B29A]" />
            {tr("importBackup")}
          </button>

          <button
            type="button"
            onClick={async () => {
              await restoreDemoData();
              onClose();
            }}
            className="w-full py-2.5 rounded-2xl bg-[#FDECE6] text-[#E07A5F] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            {tr("restoreDemo")}
          </button>

          <button
            type="button"
            onClick={async () => {
              await clearAllData();
              onClose();
            }}
            className="w-full py-2.5 rounded-2xl bg-[#3D405B]/10 text-[#3D405B] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            {tr("clearDemo")}
          </button>
        </div>

        <p className="text-[10.5px] text-[#575A76] text-center">
          MakanPaDia. · Diari makan kome
        </p>
      </motion.div>
    </motion.div>
  );
}
