Dr. Unslopovich's diagnosis
Verdict: Warm, unmistakably Seri Manjung and full of real food, but pinch zoom is locked off, eight icon buttons have no accessible name, and twelve inputs rely on placeholders as labels.
Stack: Next.js 16.5.3 + React 19 + Tailwind CSS v4 + Framer Motion + Leaflet (mobile-first web app)
Reviewed: `/` (Home Timeline + Kome + Peta), `/stamps`, `/tools` (Kalori & Diet), `/you`, `CaptureModal`, `MomentDetailModal`, `SaveDetailModal`, `SearchModal`, `SettingsModal`, `ShareCardModal`, `ServedStoryModal`, `TouchupCanvasModal`. Top tasks: log a meal with square photo + calories + GPS, monitor daily calorie target, browse Seri Manjung dining history. Reviewed from full source code + detector scan (no live dark/200% zoom pass this run).
Score: 17/24 Outpatient  Task path 4 · Truth 3 · Native fit ~2 · States ~3 · Access ~2 · Specificity 3
Performance: Not profiled. Static leads: `MomentTimeline` and `ListView` render all moments without virtualization (`SEED_MOMENTS` is small now, 16 moments, so harmless until history grows past ~100).

Detector summary (`node scripts/detect.js src --platform web --json`)
- Scanned: 46 files | Skipped: 0 | Total raw hits: 108 (32 `noticeable`, 76 `minor`).
- After triage: 17 `focus-removed` hits are mitigated globally by `:focus-visible` in `src/app/globals.css:171`; 2 `decorative-pulse` hits are legitimate loading states (`MapView.tsx:11` skeleton, `CaptureModal.tsx:923` processing spinner); 3 `icon-tile` hits in `ServedStoryModal.tsx` are plain translucent circular close/arrow buttons, not feature icon tiles; 3 `status-dot` hits in `you/page.tsx` are legend swatches for the 3-tone category bar.

Critical
- `src/app/layout.tsx:36` `maximumScale: 1` turns off pinch zoom on mobile browsers (`zoom-disabled`). Low-vision users cannot zoom in to read food labels or addresses -> remove `maximumScale: 1` from `viewport`.
- 8 icon-only buttons have no `aria-label` (High on sight): `TouchupCanvasModal.tsx:178`, `MomentDetailModal.tsx:68`, `SaveDetailModal.tsx:82`, `SearchModal.tsx:69`, `SettingsModal.tsx:85`, `ShareCardModal.tsx:251` (close `X`), and `ServedStoryModal.tsx:187,209` (prev/next chevrons) -> add descriptive `aria-label` to each.
- `src/components/table/MapViewInner.tsx:122` `<img src="${st.coverImg}" ... />` inside the Leaflet `divIcon` HTML string has no `alt` attribute (`img-no-alt`) -> add `alt="${p.name}"` (escaped) or `alt=""` if decorative.

Noticeable
- 12 inputs/textareas use placeholders as their only label (`placeholder-label`): `tools/page.tsx:321`, `you/page.tsx:380`, `CaptureModal.tsx:693,1108,1265,1324`, `SaveDetailModal.tsx:125,155`, `SearchModal.tsx:60`, `SettingsModal.tsx:266`, `CompanionsView.tsx:271,279` -> pair each with a visible `<label>` or `aria-label`.
- `src/components/capture/CaptureModal.tsx:294` `"Oops, couldn't process that photo — try again."` (`oops-error`) gives no cause and no recovery path -> explain what happened and point to `Persegi` / `Kilat` fallback.
- `src/components/table/MomentTimeline.tsx:118,236` (+39 more `tracked-caps-label` hits across `you/page.tsx`, `stamps/page.tsx`, `ServedStoryModal.tsx`, `CaptureModal.tsx`) small tracked-uppercase eyebrows sit above almost every section -> keep only on genuine stamps/postmarks; shift routine section labels to sentence case.
- `src/app/tools/page.tsx:348`, `src/components/table/CalendarView.tsx:221` minor `status-dot` hits: check that color is never the sole indicator without text backup.
- `src/components/ui/PlateLogo.tsx:15`, `src/components/BottomNav.tsx:94`, `src/app/stamps/[id]/page.tsx:117`, `src/components/table/MapViewInner.tsx:157` colored `glow-shadow` hits -> swap tinted shadows to softer neutral `rgba(61,64,91,...)` depth shadows where not part of the brand mark.

Minor
- `transition-all` in 8 files (`you/page.tsx:237`, `CaptureModal.tsx:938`, `CalendarView.tsx:100`, `CompanionsView.tsx:189`, `MapViewInner.tsx:243`, `MomentTimeline.tsx:170`, `TableTabs.tsx:38`, `ServedStoryModal.tsx:70`) -> specify `transition-colors` or `transition-[transform,opacity]`.
- `hover-scale` in 6 files (`globals.css:103`, `stamps/[id]/page.tsx:135`, `tools/page.tsx:249`, `you/page.tsx:326`, `BottomNav.tsx:90`, `CompanionsView.tsx:161`) -> safe to keep on the physical sticker/FAB if wrapped cleanly in `prefers-reduced-motion` (already handled in `globals.css:176`).
- `sparkle-icon` in 6 places (`you/page.tsx:5,369`, `CaptureModal.tsx:19,624,907,928`) -> keep `Sparkles` only where genuinely signifying AI cutout, swap elsewhere (e.g. `Ask` search prompt in `you/page.tsx`) for `MessageSquare` or `Search`.
- `template-punctuation` at `src/app/companions/[id]/page.tsx:301` (`topPlace.name · count× together · date`) -> fine as compact metadata, or split into two lines.

Ask first
- `src/app/globals.css:171` already defines a global `:focus-visible` outline (`2.5px solid #B85037`). Confirm in a real browser whether removing Tailwind `outline-none` on the 17 flagged inputs is preferred so keyboard focus rings never conflict with custom styling.
- Removing `tracked-caps-label` globally changes the retro scrapbook eyebrow vibe slightly; decide whether to keep it on `Cop Port` postage stamps only or everywhere.
- `dark` mode is not implemented (light warm eggshell palette only by brand choice).

Worth keeping
- Warm eggshell/burnt-peach/twilight-indigo/muted-teal/apricot-cream palette with genuine Seri Manjung eateries and real food review photos — instantly passes the "could this be any other app?" test.
- Direct, thumb-friendly 5-slot bottom dock with the centered `68px` Camera FAB and clean `Persegi` default capture mode.
- Daily Calorie Monitor and `Kalori & Diet` drawer in Tools with realistic local kcal estimates and `GPS Lokasi Saya` sync.
- Global `prefers-reduced-motion` reset (`globals.css:176`) and `<MotionConfig reducedMotion="user">` (`AppShell.tsx:39`).

Not checked
- Live browser screenshots at 375/768/1280/1920 wide, dark mode emulation, and 200% zoom reflow in this run.
- Screen reader announcements (VoiceOver/TalkBack) on the live modals.
- Runtime performance profiling (frame drops during scroll/animations on a physical mid-range phone).
