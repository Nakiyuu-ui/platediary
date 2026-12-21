"use client";

import { useRef } from "react";
import { motion } from "framer-motion";
import { Download, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { cn } from "@/lib/utils";

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const {
    settings,
    tr,
    updateSettings,
    clearAllData,
    restoreDemoData,
    exportBackup,
    importBackup,
    showToast,
  } = useDiary();

  const handleExport = async () => {
    const json = await exportBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `platediary-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup exported");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importBackup(await file.text());
      onClose();
    } catch {
      showToast("Invalid JSON file");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#17203A]/45 backdrop-blur-[2px] flex items-end justify-center p-3"
    >
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="w-full max-w-[404px] bg-white rounded-[28px] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[19px] font-extrabold text-[#17203A]">{tr("settingsTitle")}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F1F3FB] flex items-center justify-center text-[#66708A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language switch EN / BM */}
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-bold text-[#17203A]">{tr("language")}</span>
          <div className="bg-[#EFF1FA] rounded-full p-1 flex gap-1">
            <button
              type="button"
              id="btn-lang-en"
              onClick={() => updateSettings({ language: "en" })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                settings.language === "en" ? "bg-[#2D4BA6] text-white" : "text-[#525E7A]"
              )}
            >
              English
            </button>
            <button
              type="button"
              id="btn-lang-ms"
              onClick={() => updateSettings({ language: "ms" })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                settings.language === "ms" ? "bg-[#2D4BA6] text-white" : "text-[#525E7A]"
              )}
            >
              BM
            </button>
          </div>
        </div>

        {/* Timeline style */}
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-bold text-[#17203A]">{tr("viewMode")}</span>
          <div className="bg-[#EFF1FA] rounded-full p-1 flex gap-1">
            <button
              type="button"
              onClick={() => updateSettings({ viewMode: "cozy" })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                settings.viewMode === "cozy" ? "bg-[#2D4BA6] text-white" : "text-[#525E7A]"
              )}
            >
              {tr("cozy")}
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ viewMode: "compact" })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                settings.viewMode === "compact" ? "bg-[#2D4BA6] text-white" : "text-[#525E7A]"
              )}
            >
              {tr("compact")}
            </button>
          </div>
        </div>

        {/* Default cutout mode */}
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-bold text-[#17203A]">{tr("defaultCutout")}</span>
          <div className="bg-[#EFF1FA] rounded-full p-1 flex gap-1">
            <button
              type="button"
              onClick={() => updateSettings({ fastCutoutDefault: false })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                !settings.fastCutoutDefault ? "bg-[#2D4BA6] text-white" : "text-[#525E7A]"
              )}
            >
              AI
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ fastCutoutDefault: true })}
              className={cn(
                "px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer",
                settings.fastCutoutDefault ? "bg-[#2D4BA6] text-white" : "text-[#525E7A]"
              )}
            >
              Fast
            </button>
          </div>
        </div>

        <hr className="border-[#EEF0F8]" />

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleExport}
            className="w-full py-2.5 rounded-2xl bg-[#F4F5FC] text-[#17203A] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#2D4BA6]" />
            {tr("exportBackup")}
          </button>

          <input ref={fileRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full py-2.5 rounded-2xl bg-[#F4F5FC] text-[#17203A] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#2D4BA6]" />
            {tr("importBackup")}
          </button>

          <button
            type="button"
            onClick={async () => {
              await restoreDemoData();
              onClose();
            }}
            className="w-full py-2.5 rounded-2xl bg-[#E8EEFC] text-[#2D4BA6] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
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
            className="w-full py-2.5 rounded-2xl bg-[#FBECEF] text-[#9E2A44] text-[13px] font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            {tr("clearDemo")}
          </button>
        </div>

        <p className="text-[10.5px] text-[#8A94AF] text-center">
          PlateDiary v1 · Local-first PWA (IndexedDB)
        </p>
      </motion.div>
    </motion.div>
  );
}
