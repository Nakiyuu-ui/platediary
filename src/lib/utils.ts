import type { Language, Moment, SaveItem } from "./types";

const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTHS_MS = [
  "Januari", "Februari", "Mac", "April", "Mei", "Jun",
  "Julai", "Ogos", "September", "Oktober", "November", "Disember",
];
const MONTHS_SHORT_EN = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];
const MONTHS_SHORT_MS = [
  "JAN", "FEB", "MAC", "APR", "MEI", "JUN",
  "JUL", "OGO", "SEP", "OKT", "NOV", "DIS",
];
const WEEKDAYS_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const WEEKDAYS_MS = ["AHD", "ISN", "SEL", "RAB", "KHA", "JUM", "SAB"];
const WEEKDAYS_LONG_EN = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];
const WEEKDAYS_LONG_MS = [
  "Ahad", "Isnin", "Selasa", "Rabu", "Khamis", "Jumaat", "Sabtu",
];

const isMalay = (lang: Language) => lang === "ms" || lang === "prk";

export function parseDateLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatMonthYear(yearMonth: string, lang: Language = "prk"): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const names = isMalay(lang) ? MONTHS_MS : MONTHS_EN;
  return `${names[(m || 1) - 1]} ${y}`;
}

export function formatShortDate(dateStr: string, lang: Language = "prk"): string {
  const dt = parseDateLocal(dateStr);
  const names = isMalay(lang) ? MONTHS_MS : MONTHS_EN;
  return `${names[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatFullDate(dateStr: string, lang: Language = "prk"): string {
  const dt = parseDateLocal(dateStr);
  const names = isMalay(lang) ? MONTHS_MS : MONTHS_EN;
  return `${dt.getDate()} ${names[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatDayHeading(dateStr: string, lang: Language = "prk"): string {
  const dt = parseDateLocal(dateStr);
  const wds = isMalay(lang) ? WEEKDAYS_LONG_MS : WEEKDAYS_LONG_EN;
  const names = isMalay(lang) ? MONTHS_MS : MONTHS_EN;
  return `${wds[dt.getDay()]}, ${dt.getDate()} ${names[dt.getMonth()]}`;
}

export function formatDayMarker(dateStr: string, lang: Language = "prk"): { day: number; weekday: string } {
  const dt = parseDateLocal(dateStr);
  const arr = isMalay(lang) ? WEEKDAYS_MS : WEEKDAYS_EN;
  return { day: dt.getDate(), weekday: arr[dt.getDay()] };
}

export function formatMonthShort(dateStr: string, lang: Language = "prk"): string {
  const dt = parseDateLocal(dateStr);
  const arr = isMalay(lang) ? MONTHS_SHORT_MS : MONTHS_SHORT_EN;
  return `${arr[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatPostmarkParts(dateStr: string, lang: Language = "prk"): { monthDay: string; year: string } {
  const dt = parseDateLocal(dateStr);
  const arr = isMalay(lang) ? MONTHS_SHORT_MS : MONTHS_SHORT_EN;
  return {
    monthDay: `${arr[dt.getMonth()]} ${dt.getDate()}`,
    year: String(dt.getFullYear()),
  };
}

export function formatTime12h(time24: string): string {
  const [hh, mm] = (time24 || "12:00").split(":").map(Number);
  const period = hh >= 12 ? "PM" : "AM";
  const hour12 = hh % 12 || 12;
  return `${hour12}:${String(mm || 0).padStart(2, "0")} ${period}`;
}

export function formatRelativeLabel(dateStr: string, refDateStr = todayLocalDate(), lang: Language = "prk"): string {
  const d = parseDateLocal(dateStr);
  const r = parseDateLocal(refDateStr);
  const diffDays = Math.round((r.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return lang === "en" ? "Today" : "Hari ni";
  if (diffDays === 1) return lang === "en" ? "Yesterday" : "Semalam";
  if (diffDays > 1 && diffDays < 7) return lang === "en" ? `${diffDays}d ago` : `${diffDays} hari lepas`;
  return formatShortDate(dateStr, lang);
}

export function formatMonthsAgo(dateStr: string, refDateStr = todayLocalDate(), lang: Language = "prk"): string {
  const d = parseDateLocal(dateStr);
  const r = parseDateLocal(refDateStr);
  const months = Math.max(
    1,
    (r.getFullYear() - d.getFullYear()) * 12 + (r.getMonth() - d.getMonth())
  );
  if (lang === "prk") return `${months} bulan lepas`;
  if (lang === "ms") return `${months} bulan lalu`;
  return `${months} ${months === 1 ? "month" : "months"} ago`;
}

export function summarizeCategories(saves: SaveItem[], lang: Language = "prk"): string {
  let food = 0;
  let drink = 0;
  let other = 0;
  for (const s of saves) {
    if (s.category === "food") food++;
    else if (s.category === "drink") drink++;
    else other++;
  }
  const parts: string[] = [];
  if (food > 0) parts.push(`${food} ${lang === "prk" ? "makan" : lang === "ms" ? "makanan" : "food"}`);
  if (drink > 0) parts.push(`${drink} ${lang === "prk" ? "minum" : lang === "ms" ? "minuman" : drink === 1 ? "drink" : "drinks"}`);
  if (other > 0) parts.push(`${other} ${isMalay(lang) ? "lain" : other === 1 ? "other" : "others"}`);
  return parts.join(" · ") || (isMalay(lang) ? "0 gambo" : "0 saves");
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
  if (parts.length === 0) return "MP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// Warm retro MakanPaDia palette badges
export const BADGE_COLORS = [
  "#E07A5F",
  "#3D405B",
  "#81B29A",
  "#C46349",
  "#555A7A",
  "#5E8F78",
  "#B35C44",
  "#CFA052",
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
