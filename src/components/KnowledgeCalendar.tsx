"use client";

import { useMemo } from "react";
import { localDateKey, todayKey } from "@/lib/streak";

const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function padDay(year: number, month: number, day: number) {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function KnowledgeCalendar({
  year,
  month,
  countsByDay,
  selectedDay,
  onSelectDay,
  onMonthChange,
}: {
  year: number;
  /** 0–11 */
  month: number;
  countsByDay: Record<string, number>;
  selectedDay: string | null;
  onSelectDay: (dayKey: string) => void;
  onMonthChange: (year: number, month: number) => void;
}) {
  const today = todayKey();
  const cells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const total = daysInMonth(year, month);
    const list: ({ type: "empty" } | { type: "day"; day: number; key: string })[] =
      [];
    for (let i = 0; i < firstWeekday; i++) list.push({ type: "empty" });
    for (let d = 1; d <= total; d++) {
      list.push({ type: "day", day: d, key: padDay(year, month, d) });
    }
    return list;
  }, [year, month]);

  const monthLabel = `${year} 年 ${month + 1} 月`;
  const monthCardCount = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    return Object.entries(countsByDay)
      .filter(([k]) => k.startsWith(prefix))
      .reduce((n, [, c]) => n + c, 0);
  }, [countsByDay, year, month]);

  const prev = () => {
    if (month === 0) onMonthChange(year - 1, 11);
    else onMonthChange(year, month - 1);
  };
  const next = () => {
    if (month === 11) onMonthChange(year + 1, 0);
    else onMonthChange(year, month + 1);
  };

  return (
    <div className="border border-[var(--line)] bg-white/95 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prev}
            className="rounded-lg bg-[var(--bg-deep)] px-2.5 py-1 text-sm"
            aria-label="上一月"
          >
            ‹
          </button>
          <h3 className="display text-lg font-bold">{monthLabel}</h3>
          <button
            type="button"
            onClick={next}
            className="rounded-lg bg-[var(--bg-deep)] px-2.5 py-1 text-sm"
            aria-label="下一月"
          >
            ›
          </button>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--ink-soft)]">
          <span>本月 {monthCardCount} 张</span>
          <button
            type="button"
            className="text-[var(--accent-deep)]"
            onClick={() => {
              const d = new Date();
              onMonthChange(d.getFullYear(), d.getMonth());
              onSelectDay(today);
            }}
          >
            回到今天
          </button>
        </div>
      </div>

      <p className="mt-2 text-xs text-[var(--ink-soft)]">
        点击有记录的日期，查看当天沉淀的知识卡片
      </p>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] text-[var(--ink-soft)]">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1 font-medium">
            {w}
          </div>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell, i) => {
          if (cell.type === "empty") {
            return <div key={`e-${i}`} className="aspect-square" />;
          }
          const count = countsByDay[cell.key] ?? 0;
          const isToday = cell.key === today;
          const isSelected = cell.key === selectedDay;
          const has = count > 0;
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => onSelectDay(cell.key)}
              title={
                has
                  ? `${cell.key} · ${count} 张卡片`
                  : `${cell.key} · 暂无卡片`
              }
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm transition ${
                isSelected
                  ? "bg-[var(--ink)] text-[var(--sand)]"
                  : has
                    ? "bg-[var(--mint-soft)] text-[var(--ink)] hover:ring-1 hover:ring-[var(--mint)]"
                    : isToday
                      ? "bg-[var(--bg)] text-[var(--ink)] ring-1 ring-[var(--line)] hover:ring-[var(--mint)]"
                      : "text-[var(--ink-soft)] hover:bg-[var(--bg)]"
              }`}
            >
              <span className={isToday && !isSelected ? "font-bold" : ""}>
                {cell.day}
              </span>
              {has ? (
                <span
                  className={`mt-0.5 text-[10px] leading-none ${
                    isSelected ? "text-[var(--sand)]/80" : "text-[var(--mint)]"
                  }`}
                >
                  {count}
                </span>
              ) : (
                <span className="mt-0.5 h-2.5" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function monthOf(isoOrDay: string): { year: number; month: number } {
  const key = isoOrDay.length > 10 ? localDateKey(isoOrDay) : isoOrDay;
  const [y, m] = key.split("-").map(Number);
  return { year: y, month: m - 1 };
}
