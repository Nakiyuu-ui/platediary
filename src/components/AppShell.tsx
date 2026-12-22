"use client";

import type { ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ExternalLink, X } from "lucide-react";
import { useDiary } from "@/context/DiaryContext";
import { BottomNav } from "./BottomNav";
import { TactileProvider } from "./TactileProvider";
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
    authPopupFallbackUrl,
    dismissAuthFallback,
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
    <MotionConfig reducedMotion="user">
    <div className="min-h-dvh w-full flex justify-center">
      <TactileProvider />
      <div className="w-full max-w-[430px] min-h-dvh bg-[#F4F1DE] relative pb-28 sm:shadow-[0_0_60px_-15px_rgba(61,64,91,0.22)]">
        {!isLoaded ? (
          <div className="min-h-dvh flex flex-col items-center justify-center gap-3">
            <PlateLogo size={54} />
            <p className="text-[16px] font-extrabold text-[#3D405B] tracking-tight">
              MakanPaDia<span className="text-[#E07A5F]">.</span>
            </p>
          </div>
        ) : (
          <>
            {authPopupFallbackUrl && (
              <div className="mx-4 mt-3 rounded-2xl bg-[#3D405B] text-[#F4F1DE] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-md">
                <a
                  href={authPopupFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12px] font-extrabold text-[#F2CC8F] inline-flex items-center gap-1.5 underline underline-offset-2"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  Open in Browser to Sign In
                </a>
                <button
                  type="button"
                  onClick={dismissAuthFallback}
                  aria-label="Close banner"
                  className="p-1 text-[#F4F1DE]/80 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <main>{children}</main>
          </>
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
              className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#3D405B] text-[#F4F1DE] text-[12px] font-bold shadow-lg whitespace-nowrap"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
    </MotionConfig>
  );
}
