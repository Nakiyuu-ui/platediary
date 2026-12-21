"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useDiary } from "@/context/DiaryContext";
import { BottomNav } from "./BottomNav";
import { PlateLogo } from "./ui/PlateLogo";
import { CaptureModal } from "./capture/CaptureModal";
import { ShareCardModal } from "./share/ShareCardModal";
import { MomentDetailModal } from "./modals/MomentDetailModal";
import { SaveDetailModal } from "./modals/SaveDetailModal";
import { SettingsModal } from "./modals/SettingsModal";
import { SearchModal } from "./modals/SearchModal";

export function AppShell({ children }: { children: ReactNode }) {
  const {
    isLoaded,
    captureOpen,
    capturePreset,
    closeCapture,
    shareTarget,
    closeShareCard,
    selectedMomentId,
    closeMomentDetail,
    selectedSaveRef,
    closeSaveDetail,
    settingsOpen,
    closeSettings,
    searchOpen,
    closeSearch,
    toastMessage,
  } = useDiary();

  return (
    <div className="min-h-dvh w-full flex justify-center">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#F4F3FB] relative pb-28 sm:shadow-[0_0_60px_-15px_rgba(45,75,166,0.22)]">
        {!isLoaded ? (
          <div className="min-h-dvh flex flex-col items-center justify-center gap-3">
            <PlateLogo size={54} />
            <p className="text-[16px] font-extrabold text-[#17203A] tracking-tight">
              PlateDiary<span className="text-[#2D4BA6]">.</span>
            </p>
          </div>
        ) : (
          <main>{children}</main>
        )}

        <BottomNav />

        <AnimatePresence>
          {captureOpen && <CaptureModal preset={capturePreset} onClose={closeCapture} />}
        </AnimatePresence>

        <AnimatePresence>
          {shareTarget && <ShareCardModal target={shareTarget} onClose={closeShareCard} />}
        </AnimatePresence>

        <AnimatePresence>
          {selectedMomentId && (
            <MomentDetailModal momentId={selectedMomentId} onClose={closeMomentDetail} />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {selectedSaveRef && (
            <SaveDetailModal
              momentId={selectedSaveRef.momentId}
              saveId={selectedSaveRef.saveId}
              onClose={closeSaveDetail}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {settingsOpen && <SettingsModal onClose={closeSettings} />}
        </AnimatePresence>

        <AnimatePresence>
          {searchOpen && <SearchModal onClose={closeSearch} />}
        </AnimatePresence>

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#17203A] text-white text-[12px] font-bold shadow-lg whitespace-nowrap"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
