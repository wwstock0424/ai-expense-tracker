// 日期一律用台北時區，格式 YYYY-MM-DD。伺服器與瀏覽器共用。
export const TZ = "Asia/Taipei";

const fmtTaipei = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toTaipeiDate(d: Date): string {
  return fmtTaipei.format(d);
}

export function todayTaipei(): string {
  return toTaipeiDate(new Date());
}

export function isDate(s: unknown): s is string {
  return (
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) &&
    new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s
  );
}

export function isMonth(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function isYear(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}$/.test(s);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// "2026-12" + 1 → "2027-01"
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
export function weekdayZh(date: string): string {
  return WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()];
}
