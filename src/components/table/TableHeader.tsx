"use client";

import { LayoutGrid, Rows3, Search, Settings } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { PlateLogo } from "@/components/ui/PlateLogo";

export function TableHeader() {
  const { tr, settings, updateSettings, openSearch, openSettings } = useDiary();

  const toggleView = () => {
    updateSettings({ viewMode: settings.viewMode === "cozy" ? "compact" : "cozy" });
  };

  return (
    <header className="flex items-center justify-between pt-5 pb-3 px-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <PlateLogo size={40} />
        <div className="min-w-0">
          <h1 className="text-[20px] font-extrabold tracking-[-0.03em] text-[#17203A] leading-tight">
            PlateDiary<span className="text-[#2D4BA6]">.</span>
          </h1>
          <p className="text-[11px] font-medium text-[#66708A] leading-tight truncate">
            {tr("brandSubtitle")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          id="btn-search"
          onClick={openSearch}
          aria-label="Search memories"
          className="pd-icon-btn w-9 h-9 flex items-center justify-center text-[#17203A] hover:text-[#2D4BA6] transition-colors cursor-pointer"
        >
          <Search className="w-[17px] h-[17px]" strokeWidth={2.1} />
        </button>
        <button
          type="button"
          id="btn-grid-toggle"
          onClick={toggleView}
          aria-label="Toggle cozy or compact view"
          className="pd-icon-btn w-9 h-9 flex items-center justify-center text-[#17203A] hover:text-[#2D4BA6] transition-colors cursor-pointer"
        >
          {settings.viewMode === "cozy" ? (
            <LayoutGrid className="w-[17px] h-[17px]" strokeWidth={2.1} />
          ) : (
            <Rows3 className="w-[17px] h-[17px]" strokeWidth={2.1} />
          )}
        </button>
        <button
          type="button"
          id="btn-settings"
          onClick={openSettings}
          aria-label="Settings"
          className="pd-icon-btn w-9 h-9 flex items-center justify-center text-[#17203A] hover:text-[#2D4BA6] transition-colors cursor-pointer"
        >
          <Settings className="w-[17px] h-[17px]" strokeWidth={2.1} />
        </button>
      </div>
    </header>
  );
}
