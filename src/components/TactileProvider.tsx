"use client";

import { useEffect } from "react";
import { triggerFeedback, unlockTactileAudio, type FeedbackKind } from "@/lib/haptics";

const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], input[type="checkbox"], input[type="radio"], summary, [data-haptic], .cursor-pointer';

const VALID_FEEDBACK_KINDS: ReadonlySet<string> = new Set<FeedbackKind>([
  "light",
  "tap",
  "medium",
  "shutter",
  "success",
  "delete",
]);

function isElementDisabled(el: Element): boolean {
  if (
    el instanceof HTMLButtonElement ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLFieldSetElement
  ) {
    if (el.disabled) return true;
  }
  if (el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true") {
    return true;
  }
  return Boolean(el.closest('[disabled], [aria-disabled="true"]'));
}

function inferDefaultKind(target: Element): FeedbackKind {
  const tag = target.tagName;
  const role = target.getAttribute("role");

  if (tag === "A" || role === "tab" || Boolean(target.closest("nav"))) {
    return "light";
  }

  if (tag === "INPUT") {
    return "light";
  }

  if (target.classList.contains("rounded-full")) {
    const rect = target.getBoundingClientRect();
    if (rect.height > 0 && rect.height <= 36 && rect.width <= 160) {
      return "light";
    }
  }

  return "tap";
}

export function TactileProvider() {
  useEffect(() => {
    if (typeof document === "undefined") return;

    const handleTouchUnlock = () => {
      unlockTactileAudio();
    };

    const handlePointerDown = (event: PointerEvent) => {
      unlockTactileAudio();

      if (event.pointerType === "mouse" && event.button !== 0) return;

      const rawTarget = event.target;
      const startEl =
        rawTarget instanceof Element
          ? rawTarget
          : rawTarget instanceof Node
            ? rawTarget.parentElement
            : null;
      if (!startEl) return;

      const target = startEl.closest(INTERACTIVE_SELECTOR);
      if (!target) return;

      if (isElementDisabled(target)) return;

      const explicitAttr =
        target.getAttribute("data-haptic") ??
        target.closest("[data-haptic]")?.getAttribute("data-haptic") ??
        null;

      if (explicitAttr === "none") return;

      const kind: FeedbackKind =
        explicitAttr && VALID_FEEDBACK_KINDS.has(explicitAttr)
          ? (explicitAttr as FeedbackKind)
          : inferDefaultKind(target);

      triggerFeedback(kind);
    };

    document.addEventListener("pointerdown", handlePointerDown, {
      capture: true,
      passive: true,
    });
    document.addEventListener("touchstart", handleTouchUnlock, {
      capture: true,
      passive: true,
    });

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, { capture: true });
      document.removeEventListener("touchstart", handleTouchUnlock, { capture: true });
    };
  }, []);

  return null;
}
