"use client";

import { milestonesForCareer, getCareer } from "@/lib/data";
import { useApp } from "@/lib/store";
import type { LifeInstance } from "@/lib/types";

export function MilestoneChecklist({ instance }: { instance: LifeInstance }) {
  const toggleChecklistItem = useApp((s) => s.toggleChecklistItem);
  const career = getCareer(instance.careerId);
  const items = milestonesForCareer(instance.careerId, career?.track);
  const done = new Set(instance.checklistDoneIds ?? []);
  const doneCount = items.filter((i) => done.has(i.id)).length;

  if (!items.length) return null;

  return (
    <section className="mt-4 border border-[var(--line)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="display text-base tracking-tight">30 天里程碑</h3>
        <p className="text-[11px] text-[var(--ink-soft)]">
          {doneCount}/{items.length} 完成
        </p>
      </div>
      <ul className="mt-2 space-y-2">
        {([1, 2, 3, 4] as const).map((week) => {
          const weekItems = items.filter((i) => i.week === week);
          if (!weekItems.length) return null;
          return (
            <li key={week}>
              <p className="mb-1 text-[10px] uppercase tracking-wide text-[var(--ink-soft)]">
                第 {week} 周
              </p>
              <ul className="space-y-1.5">
                {weekItems.map((item) => {
                  const checked = done.has(item.id);
                  return (
                    <li key={item.id}>
                      <label className="flex cursor-pointer items-start gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleChecklistItem(instance.id, item.id)
                          }
                          className="mt-0.5"
                        />
                        <span className={checked ? "text-[var(--ink-soft)] line-through" : ""}>
                          <span className="font-medium">{item.title}</span>
                          <span className="mt-0.5 block text-[10px] text-[var(--ink-soft)] no-underline">
                            验收：{item.acceptance}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
