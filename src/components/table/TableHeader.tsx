"use client";

import { LayoutGrid, LogIn, Rows3, Search, Settings } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { PlateLogo } from "@/components/ui/PlateLogo";

export function TableHeader() {
  const {
    user,
    tr,
    settings,
    updateSettings,
    openSearch,
    openSettings,
    signInWithGoogle,
  } = useDiary();

  const toggleView = () => {
    updateSettings({ viewMode: settings.viewMode === "cozy" ? "compact" : "cozy" });
  };

  return (
    <header className="flex items-center justify-between pt-5 pb-3 px-4 gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <PlateLogo size={40} />
        <div className="min-w-0">
          <h1 className="text-[20px] font-extrabold tracking-[-0.03em] text-[#3D405B] leading-tight">
            MakanPaDia<span className="text-[#E07A5F]">.</span>
          </h1>
          <p className="text-[10.5px] font-medium text-[#575A76] leading-tight truncate">
            {tr("brandSubtitle")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          id="btn-search"
          onClick={openSearch}
          aria-label="Search memories"
          className="pd-icon-btn w-9.5 h-9.5 flex items-center justify-center text-[#3D405B] hover:text-[#A8452D] transition-colors cursor-pointer"
        >
          <Search className="w-[16px] h-[16px]" strokeWidth={2.1} />
        </button>
        <button
          type="button"
          id="btn-grid-toggle"
          onClick={toggleView}
          aria-label="Toggle cozy or compact view"
          className="pd-icon-btn w-9.5 h-9.5 flex items-center justify-center text-[#3D405B] hover:text-[#A8452D] transition-colors cursor-pointer"
        >
          {settings.viewMode === "cozy" ? (
            <LayoutGrid className="w-[16px] h-[16px]" strokeWidth={2.1} />
          ) : (
            <Rows3 className="w-[16px] h-[16px]" strokeWidth={2.1} />
          )}
        </button>
        {user ? (
          <button
            type="button"
            id="btn-settings"
            onClick={openSettings}
            aria-label="Account and settings"
            className="w-9.5 h-9.5 rounded-full overflow-hidden ring-2 ring-[#E07A5F]/40 shadow-sm shrink-0 cursor-pointer bg-[#FDECE6]"
          >
            {user.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoURL}
                alt={user.displayName ?? "Profile"}
                className="w-full h-full object-cover"
              />
            ) : (
              <Settings className="w-4 h-4 mx-auto text-[#3D405B]" />
            )}
          </button>
        ) : (
          <>
            <button
              type="button"
              id="btn-signin-header"
              onClick={() => signInWithGoogle()}
              aria-label="Sign in with Google"
              title="Sign in with Google"
              className="pd-icon-btn w-9.5 h-9.5 flex items-center justify-center text-[#A8452D] hover:bg-[#FDECE6] transition-colors cursor-pointer"
            >
              <LogIn className="w-[16px] h-[16px]" strokeWidth={2.3} />
            </button>
            <button
              type="button"
              id="btn-settings"
              onClick={openSettings}
              aria-label="Settings"
              className="pd-icon-btn w-9.5 h-9.5 flex items-center justify-center text-[#3D405B] hover:text-[#A8452D] transition-colors cursor-pointer"
            >
              <Settings className="w-[16px] h-[16px]" strokeWidth={2.1} />
            </button>
          </>
        )}
      </div>
    </header>
  );
}
