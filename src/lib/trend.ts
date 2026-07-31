import type { SocialEvent } from "./types";

export type TrendMood = "buff" | "debuff" | "neutral";

export function trendMood(ev: Pick<SocialEvent, "valueImpact" | "type">): TrendMood {
  if (ev.type === "risk" || ev.valueImpact <= 0.95) return "debuff";
  if (ev.valueImpact >= 1.05) return "buff";
  return "neutral";
}

export function opportunityIndex(impact: number): number {
  if (impact >= 1) return Math.min(98, Math.round(55 + (impact - 1) * 280));
  return Math.max(8, Math.round(45 - (1 - impact) * 220));
}

export function riskLevel(impact: number): { label: string; rank: "低" | "中" | "高" } {
  if (impact >= 1.05) return { label: "顺风", rank: "低" };
  if (impact >= 0.95) return { label: "观望", rank: "中" };
  if (impact >= 0.88) return { label: "承压", rank: "中" };
  return { label: "逆风", rank: "高" };
}

export function impactWeight(impact: number): number {
  const d = Math.abs(impact - 1);
  return Math.min(5, Math.max(1, Math.round(d * 28 + 1)));
}

export function relativeTime(isoDate: string): string {
  const t = new Date(`${isoDate}T12:00:00`).getTime();
  const diff = Date.now() - t;
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "刚刚";
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  if (d === 1) return "昨天";
  if (d < 7) return `${d} 天前`;
  return isoDate;
}

export const MOOD_STYLE: Record<
  TrendMood,
  { bar: string; bg: string; badge: string; label: string; arrow: string }
> = {
  buff: {
    bar: "border-l-[3px] border-l-[var(--ok)]",
    bg: "bg-emerald-50/80",
    badge: "bg-emerald-100 text-[var(--ok)]",
    label: "利好",
    arrow: "↑",
  },
  debuff: {
    bar: "border-l-[3px] border-l-[var(--warn)]",
    bg: "bg-orange-50/80",
    badge: "bg-orange-100 text-[var(--warn)]",
    label: "风险",
    arrow: "!",
  },
  neutral: {
    bar: "border-l-[3px] border-l-sky-500",
    bg: "bg-sky-50/70",
    badge: "bg-sky-100 text-sky-800",
    label: "更新",
    arrow: "·",
  },
};
