import type { Language, Moment, SaveItem } from "./types";

const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_MS = [
  "Januari", "Februari", "Mac", "April", "Mei", "Jun",
  "Julai", "Ogos", "September", "Oktober", "November", "Disember",
];
const MONTHS_SHORT = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];
const WEEKDAYS_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const WEEKDAYS_LONG_EN = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];
const WEEKDAYS_LONG_MS = [
  "Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu",
];

export function parseDateLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatMonthYear(yearMonth: string, lang: Language = "en"): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const names = lang === "ms" ? MONTHS_MS : MONTHS_EN;
  return `${names[(m || 1) - 1]} ${y}`;
}

export function formatShortDate(dateStr: string, lang: Language = "en"): string {
  const dt = parseDateLocal(dateStr);
  const names = lang === "ms" ? MONTHS_MS : MONTHS_EN;
  return `${names[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatFullDate(dateStr: string, lang: Language = "en"): string {
  const dt = parseDateLocal(dateStr);
  const names = lang === "ms" ? MONTHS_MS : MONTHS_EN;
  return `${names[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatDayHeading(dateStr: string, lang: Language = "en"): string {
  const dt = parseDateLocal(dateStr);
  const wds = lang === "ms" ? WEEKDAYS_LONG_MS : WEEKDAYS_LONG_EN;
  const names = lang === "ms" ? MONTHS_MS : MONTHS_EN;
  return `${wds[dt.getDay()]}, ${names[dt.getMonth()]} ${dt.getDate()}`;
}

const WEEKDAYS_MS = ["AHD", "ISN", "SEL", "RAB", "KHA", "JUM", "SAB"];

export function formatDayMarker(dateStr: string, lang: Language = "en"): { day: number; weekday: string } {
  const dt = parseDateLocal(dateStr);
  const arr = lang === "ms" ? WEEKDAYS_MS : WEEKDAYS_EN;
  return { day: dt.getDate(), weekday: arr[dt.getDay()] };
}

export function formatMonthShort(dateStr: string): string {
  const dt = parseDateLocal(dateStr);
  return `${MONTHS_SHORT[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatPostmarkParts(dateStr: string): { monthDay: string; year: string } {
  const dt = parseDateLocal(dateStr);
  return {
    monthDay: `${MONTHS_SHORT[dt.getMonth()]} ${dt.getDate()}`,
    year: String(dt.getFullYear()),
  };
}

export function formatTime12h(time24: string): string {
  const [hh, mm] = (time24 || "12:00").split(":").map(Number);
  const period = hh >= 12 ? "PM" : "AM";
  const hour12 = hh % 12 || 12;
  return `${hour12}:${String(mm || 0).padStart(2, "0")} ${period}`;
}

export function formatRelativeLabel(dateStr: string, refDateStr = "2026-12-20", lang: Language = "en"): string {
  const d = parseDateLocal(dateStr);
  const r = parseDateLocal(refDateStr);
  const diffDays = Math.round((r.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return lang === "ms" ? "Hari ini" : "Today";
  if (diffDays === 1) return lang === "ms" ? "Semalam" : "Yesterday";
  if (diffDays > 1 && diffDays < 7) return lang === "ms" ? `${diffDays}h lalu` : `${diffDays}d ago`;
  return formatShortDate(dateStr, lang);
}

export function formatMonthsAgo(dateStr: string, refDateStr = "2026-12-20", lang: Language = "en"): string {
  const d = parseDateLocal(dateStr);
  const r = parseDateLocal(refDateStr);
  const months = Math.max(
    1,
    (r.getFullYear() - d.getFullYear()) * 12 + (r.getMonth() - d.getMonth())
  );
  if (lang === "ms") return `${months} bulan lalu`;
  return `${months} ${months === 1 ? "month" : "months"} ago`;
}

export function summarizeCategories(saves: SaveItem[], lang: Language = "en"): string {
  let food = 0;
  let drink = 0;
  let other = 0;
  for (const s of saves) {
    if (s.category === "food") food++;
    else if (s.category === "drink") drink++;
    else other++;
  }
  const parts: string[] = [];
  if (food > 0) parts.push(`${food} ${lang === "ms" ? "makanan" : "food"}`);
  if (drink > 0) parts.push(`${drink} ${lang === "ms" ? "minuman" : drink === 1 ? "drink" : "drinks"}`);
  if (other > 0) parts.push(`${other} ${lang === "ms" ? "lain" : other === 1 ? "other" : "others"}`);
  return parts.join(" · ") || (lang === "ms" ? "0 simpanan" : "0 saves");
}

export function groupMomentsByMonth(moments: Moment[]) {
  const map = new Map<string, Moment[]>();
  const sorted = [...moments].sort((a, b) =>
    `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)
  );
  for (const m of sorted) {
    const ym = m.date.slice(0, 7);
    const arr = map.get(ym) ?? [];
    arr.push(m);
    map.set(ym, arr);
  }
  return Array.from(map.entries()).map(([yearMonth, items]) => {
    const saves = items.flatMap((i) => i.saves);
    return {
      yearMonth,
      moments: items,
      saveCount: saves.length,
      foodCount: saves.filter((s) => s.category === "food").length,
      drinkCount: saves.filter((s) => s.category === "drink").length,
      otherCount: saves.filter((s) => s.category === "other").length,
    };
  });
}

export function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export const BADGE_COLORS = [
  "#2D4BA6",
  "#2E6F40",
  "#7A3E48",
  "#6D4C41",
  "#5C4B7D",
  "#9A5B25",
  "#3A5A8C",
  "#8C4A32",
];

export function uid(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function todayLocalDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function nowLocalTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function clampLabel(text: string, max = 18): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + "…";
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
