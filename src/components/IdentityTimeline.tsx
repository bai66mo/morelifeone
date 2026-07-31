"use client";

import { useMemo } from "react";
import { useApp } from "@/lib/store";
import type { LifeInstance } from "@/lib/types";

type TimelineItem = {
  at: string;
  label: string;
  detail?: string;
};

export function IdentityTimeline({ instance }: { instance: LifeInstance }) {
  const topics = useApp((s) => s.topics);
  const eventTasks = useApp((s) => s.eventTasks);

  const items = useMemo(() => {
    const list: TimelineItem[] = [];
    list.push({
      at: instance.createdAt ?? new Date().toISOString(),
      label: "身份创建",
      detail: instance.goal,
    });
    if (instance.lastCheckIn) {
      list.push({
        at: `${instance.lastCheckIn}T12:00:00.000Z`,
        label: "最近复盘",
        detail: `连学 ${instance.streak ?? 0} 天 · 进度 ${Math.round(instance.progress)}%`,
      });
    }
    const topic = topics.find((t) => t.id === instance.topicId);
    const portfolio = (topic?.cards ?? []).filter(
      (c) => !c.archived && c.portfolio
    );
    for (const c of portfolio.slice(0, 5)) {
      list.push({
        at: c.createdAt,
        label: "作品集条目",
        detail: c.title,
      });
    }
    const resolved = eventTasks
      .filter((t) => t.instanceId === instance.id && t.resolved)
      .slice(0, 4);
    for (const t of resolved) {
      list.push({
        at: t.createdAt ?? instance.lastCheckIn ?? new Date().toISOString(),
        label: "处理趋势",
        detail: t.title,
      });
    }
    if (instance.lastDecisionNote) {
      list.push({
        at: new Date().toISOString(),
        label: "最近决策反馈",
        detail: instance.lastDecisionNote,
      });
    }
    return list
      .sort((a, b) => a.at.localeCompare(b.at))
      .slice(-12);
  }, [instance, topics, eventTasks]);

  if (!items.length) return null;

  return (
    <section className="mt-4 border border-[var(--line)] bg-[var(--surface)] p-5">
      <h3 className="display text-base tracking-tight">身份时间线</h3>
      <ol className="mt-4 space-y-3 border-l border-[var(--line)] pl-4">
        {items.map((it, idx) => (
          <li key={`${it.at}-${idx}`} className="relative text-[12px]">
            <span className="absolute -left-[19px] top-1.5 h-1.5 w-1.5 bg-[var(--ink)]" />
            <p className="text-[10px] tracking-wide text-[var(--ink-soft)]">
              {it.at.slice(0, 10)}
            </p>
            <p className="mt-0.5 font-medium">{it.label}</p>
            {it.detail && (
              <p className="mt-0.5 text-[var(--ink-soft)]">{it.detail}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
