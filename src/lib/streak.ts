/** YYYY-MM-DD helpers for streak / weekly stats — 一律用本地日历日，避免 UTC 把「昨天」算丢 */

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** ISO 时间戳 → 本地日历日 */
export function localDateKey(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return todayKey(d);
}

export function shiftDay(isoDate: string, delta: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return todayKey(d);
}

export function daysAgoKey(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return todayKey(d);
}

/** 相对日期文案 */
export function relativeDayLabel(isoOrDay: string, today = todayKey()) {
  const day = isoOrDay.length > 10 ? localDateKey(isoOrDay) : isoOrDay;
  if (day === today) return "今天";
  if (day === shiftDay(today, -1)) return "昨天";
  return day;
}

/** 根据上次产卡日推进连续天数（同一天多次记笔记不重复加） */
export function nextStreak(
  lastCardDate: string | null,
  currentStreak: number,
  today = todayKey()
): number {
  if (lastCardDate === today) return Math.max(1, currentStreak || 1);
  if (lastCardDate === shiftDay(today, -1)) return Math.max(1, (currentStreak || 0) + 1);
  return 1;
}

/** 断签后刷新展示用：若 lastCardDate 已断，streak 归零展示 */
export function displayStreak(
  lastCardDate: string | null,
  streak: number,
  today = todayKey()
): number {
  if (!lastCardDate || !streak) return 0;
  if (lastCardDate === today || lastCardDate === shiftDay(today, -1)) {
    return streak;
  }
  return 0;
}

export function countSince(
  isoDates: string[],
  sinceKey: string
): number {
  return isoDates.filter((d) => localDateKey(d) >= sinceKey).length;
}
