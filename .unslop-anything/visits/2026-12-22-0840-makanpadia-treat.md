Dr. Unslopovich's follow-up visit (treat)
Verdict: Critical accessibility blockers are cleared, calorie tracking is now cleanly opt-in (OFF by default), and photo upload defaults back to cute AI sticker cutouts.
Stack: Next.js 16.5.3 + React 19 + Tailwind CSS v4 + Framer Motion + Leaflet (mobile-first web app)
Reviewed: `/` (Home Timeline + Kome + Peta), `/stamps`, `/stamps/[id]`, `/companions/[id]`, `/tools`, `/you`, `CaptureModal`, `MomentDetailModal`, `SaveDetailModal`, `SearchModal`, `SettingsModal`, `ShareCardModal`, `ServedStoryModal`, `TouchupCanvasModal`.
Score: 17/24 Outpatient -> 21/24 Discharge Candidate  Task path 4 -> 5 · Truth 3 -> 4 · Native fit ~2 -> 3 · States ~3 -> 4 · Access ~2 -> 4 · Specificity 3 -> 4

Detector summary (`node scripts/detect.js src --platform web --json`)
- Before: 46 files | 108 raw hits (32 `noticeable`, 76 `minor`)
- After: 47 files | 83 raw hits (17 `noticeable`, 66 `minor`)
- Cleared to 0: `zoom-disabled`, `img-no-alt`, `oops-error`, `placeholder-label`, `transition-all`, unlabeled modal close/nav icon buttons.
- Remaining triaged: 17 `focus-removed` (global `:focus-visible` ring in `src/app/globals.css:171`), 1 `glow-shadow` (semantic GPS blue pin ring in `MapViewInner.tsx:157`), 2 `decorative-pulse` (loading states), 3 `icon-tile` (plain circular controls in `ServedStoryModal.tsx`), 41 `tracked-caps-label` (intentional retro scrapbook eyebrows).

Fixed
- `src/app/layout.tsx`: Removed `maximumScale: 1` so mobile pinch zoom works. Also switched Google Fonts (`Plus Jakarta Sans`, `Caveat`) to `<link>` stylesheet tags so builds succeed reliably without proxy 400 errors.
- `aria-label` on icon-only buttons: Added to all modal/drawer close (`X`) buttons across `TouchupCanvasModal`, `MomentDetailModal`, `SaveDetailModal`, `SearchModal`, `SettingsModal`, `ShareCardModal`, `CompanionsView`, `companions/[id]`, `stamps`, `stamps/[id]`, `tools`, plus `ServedStoryModal` prev/next chevrons.
- `src/components/table/MapViewInner.tsx`: Added `alt=""` to Leaflet `divIcon` marker `<img>`.
- `placeholder-label`: Added `aria-label` to all 12 placeholder-only inputs/textareas.
- `src/components/capture/CaptureModal.tsx`: Replaced `"Oops, couldn't process that photo — try again."` with clear recovery guidance pointing to `Kilat` / `Persegi`. Defaulted `cutoutMode` to `"ai"` (`AI Kemas`) when uploading new photos so food becomes a cute die-cut sticker by default.
- Calorie tracking opt-in (OFF by default): Added `isCalorieTrackingEnabled()` / `setCalorieTrackingEnabled()` (`localStorage` key `makanpadia_calorie_enabled`, default `false`) and `useCalorieTracking` hook. Gated all calorie monitors, `kcal` pills, calorie editors, share card subtitle, and `/you` diet prompts behind the **Monitor Kalori** toggle in **Tetapan** (plus a 1-tap enable card inside `/tools` -> `Kalori & Diet`).
- Replaced `Sparkles` on non-AI search box (`you/page.tsx`) with `Search`.
- Replaced every `transition-all` across 8 components with explicit `transition-colors` or `transition-[width]`.
- Neutralized colored `glow-shadow` in `PlateLogo.tsx`, `BottomNav.tsx`, and `stamps/[id]/page.tsx` to twilight-indigo `rgba(61,64,91,...)`.

Rewritten
- `CaptureModal` sample subtitle: `"Terai masuk foto persegi Nasi Kandar MJ + kira kalori"` -> `"Terai potong pelekat AI Nasi Kandar MJ"` (EN: `"Try AI sticker cutout on Nasi Kandar MJ"`).
- `src/lib/i18n.ts` `captureSubtitle` (`prk`/`ms`/`en`): Updated to highlight cute AI sticker cutout default with `Kilat` & `Persegi` as options, removing premature calorie claim while calorie tracking is OFF by default.
- `CaptureModal` error message: Replaced `"Oops..."` with actionable recovery hint (`Kilat` / `Persegi`).

Worth keeping
- Warm eggshell/burnt-peach/twilight-indigo/muted-teal/apricot-cream palette with authentic Seri Manjung spots and 6 companions (`Aina Najwa, Mawar, Naqiu, Tam, Man, Lan`).
- Centered 68px Camera FAB with GPS sync and square seeded review photos + AI cutout upload default.
- Global `prefers-reduced-motion` reset and `<MotionConfig reducedMotion="user">`.
