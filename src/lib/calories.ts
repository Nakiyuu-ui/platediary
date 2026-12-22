import type { Moment, SaveCategory, SaveItem } from "./types";

export const DEFAULT_DAILY_CALORIE_GOAL = 1800;
export const CALORIE_GOAL_PRESETS = [1500, 1800, 2000, 2200] as const;
export const DISH_CALORIE_PRESETS = [250, 450, 650, 850] as const;

const STORAGE_KEY = "makanpadia_calorie_goal";
const ENABLED_KEY = "makanpadia_calorie_enabled";
const listeners = new Set<(kcal: number) => void>();
const enabledListeners = new Set<(enabled: boolean) => void>();

export function isCalorieTrackingEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ENABLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function setCalorieTrackingEnabled(enabled: boolean): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(ENABLED_KEY, enabled ? "1" : "0");
    } catch {
      // ignore storage quota / privacy errors
    }
  }
  enabledListeners.forEach((cb) => cb(enabled));
}

export function subscribeCalorieTracking(cb: (enabled: boolean) => void): () => void {
  enabledListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === ENABLED_KEY) {
      cb(isCalorieTrackingEnabled());
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    enabledListeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function clampGoal(val: number): number {
  if (!Number.isFinite(val)) return DEFAULT_DAILY_CALORIE_GOAL;
  return Math.min(5000, Math.max(800, Math.round(val)));
}

export function getDailyCalorieGoal(): number {
  if (typeof window === "undefined") return DEFAULT_DAILY_CALORIE_GOAL;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DAILY_CALORIE_GOAL;
    return clampGoal(Number(raw));
  } catch {
    return DEFAULT_DAILY_CALORIE_GOAL;
  }
}

export function setDailyCalorieGoal(kcal: number): void {
  const safe = clampGoal(kcal);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(safe));
    } catch {
      // ignore storage quota / privacy errors
    }
  }
  listeners.forEach((cb) => cb(safe));
}

export function subscribeCalorieGoal(cb: (kcal: number) => void): () => void {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cb(getDailyCalorieGoal());
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function sumSavesCalories(saves: SaveItem[]): number {
  let total = 0;
  for (const s of saves) {
    if (typeof s.calories === "number" && Number.isFinite(s.calories) && s.calories > 0) {
      total += s.calories;
    }
  }
  return Math.round(total);
}

export function sumMomentCalories(moment: Moment): number {
  return sumSavesCalories(moment.saves);
}

export function sumDateCalories(moments: Moment[], dateStr: string): number {
  let total = 0;
  for (const m of moments) {
    if (m.date === dateStr) {
      total += sumMomentCalories(m);
    }
  }
  return Math.round(total);
}

export function getDailyCalorieSeries(
  moments: Moment[],
  maxDays = 7
): Array<{ date: string; calories: number; mealCount: number }> {
  const map = new Map<string, { calories: number; mealCount: number }>();
  for (const m of moments) {
    const cur = map.get(m.date) ?? { calories: 0, mealCount: 0 };
    cur.calories += sumMomentCalories(m);
    cur.mealCount += 1;
    map.set(m.date, cur);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, maxDays)
    .map(([date, info]) => ({
      date,
      calories: Math.round(info.calories),
      mealCount: info.mealCount,
    }));
}

export function estimateCaloriesForDish(label: string, category: SaveCategory): number {
  const q = label.toLowerCase();
  if (q.includes("salad")) return 310;
  if (q.includes("teh hijau") || q.includes("teh o") || q.includes("air kosong") || q.includes("kopi o")) return 25;
  if (q.includes("teh tarik") || q.includes("kopi") || q.includes("latte") || q.includes("cendol") || q.includes("milo")) return 170;
  if (q.includes("soto") || q.includes("bihun sup")) return 410;
  if (q.includes("apam balik") || q.includes("kuih")) return 290;
  if (q.includes("aiskrim") || q.includes("puding") || q.includes("kek")) return 280;
  if (q.includes("ikan bakar") || q.includes("talapia") || q.includes("siakap")) return 480;
  if (q.includes("gulai") || q.includes("salai") || q.includes("masak lemak")) return 580;
  if (q.includes("mee kari") || q.includes("kari")) return 590;
  if (q.includes("pizza")) return 620;
  if (q.includes("pasta") || q.includes("meatball") || q.includes("spaghetti")) return 640;
  if (q.includes("ayam gepuk") || q.includes("gepuk")) return 660;
  if (q.includes("chicken chop") || q.includes("steak") || q.includes("lamb") || q.includes("cordon")) return 690;
  if (q.includes("nasi kandar") || q.includes("kuah banjir")) return 720;
  if (q.includes("char kuey teow") || q.includes("kuey teow") || q.includes("ckt")) return 740;
  if (q.includes("beriani") || q.includes("briyani") || q.includes("biriyani") || q.includes("arab")) return 760;
  if (q.includes("nasi lemak")) return 520;
  if (q.includes("mee goreng")) return 610;
  if (q.includes("roti canai")) return 380;
  if (category === "drink") return 160;
  if (category === "other") return 260;
  return 520;
}

export function formatKcal(kcal: number): string {
  return `${Math.round(kcal).toLocaleString("en-US")} kcal`;
}
