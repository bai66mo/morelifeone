"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApp, getActive, getCareer } from "@/lib/store";
import { simulatePath } from "@/lib/simulate";
import { clampEfficiency, getMbtiMeta } from "@/lib/mbti";
import { WorkspaceFrame } from "@/components/WorkspaceFrame";

export default function SimulatePage() {
  const state = useApp();
  const { configureLine, socialEvents, refresh } = state;
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const inst = getActive(state);
  const career = inst ? getCareer(inst.careerId) : undefined;

  const result = useMemo(() => {
    if (!inst) return null;
    return simulatePath({
      dailyHours: inst.dailyHours,
      focus: inst.focus,
      efficiency: inst.learningEfficiency,
      career,
      events: socialEvents,
      targetMonths: 3,
    });
  }, [inst, career, socialEvents]);

  if (!hydrated || !inst || !result) {
    return <p className="text-[var(--ink-soft)]">载入推演…</p>;
  }

  const meta = getMbtiMeta(inst.mbtiCode);

  return (
    <WorkspaceFrame
      title="路径推演"
      subtitle={`调节每天投入和专注度，推演「${career?.name ?? "当前身份"}」达成目标大概要多久，并结合行业趋势提醒。`}
    >
      {!inst.careerId && (
        <Link
          href="/workspace/lines"
          className="mt-4 block border border-[var(--warn)] bg-orange-50/80 px-4 py-3 text-sm"
        >
          请先在今日学习里选择职业，推演才会更准 →
        </Link>
      )}

      <div className="mt-8 grid gap-4">
        <section className="panel p-5">
          <p className="text-xs text-[var(--ink-soft)]">当前身份</p>
          <h2 className="mt-1 text-xl leading-snug md:text-2xl">
            <span className="font-normal text-[var(--ink-soft)]">如果你是一个</span>
            <span className="ml-1 font-semibold text-[var(--accent-deep)] underline decoration-[var(--mint)] decoration-2 underline-offset-4">
              {career?.name ?? "探索者"}
            </span>
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink)]">
            <span className="text-[var(--ink-soft)]">当前目标 · </span>
            {inst.goal}
          </p>
          <p className="mt-2 text-xs text-[var(--ink-soft)]">
            阶段性目标：{inst.milestone} · {meta.code} · {meta.alias}
          </p>

          <label className="mt-6 block text-sm">
            <div className="flex justify-between">
              <span>每日投入时长</span>
              <span>{inst.dailyHours} 小时</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={8}
              step={0.5}
              value={inst.dailyHours}
              onChange={(e) =>
                configureLine(inst.id, { dailyHours: Number(e.target.value) })
              }
              className="slider mt-3"
            />
          </label>

          <label className="mt-5 block text-sm">
            <div className="flex justify-between">
              <span>学习专注度</span>
              <span>×{inst.focus.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={1.2}
              step={0.05}
              value={inst.focus}
              onChange={(e) =>
                configureLine(inst.id, { focus: Number(e.target.value) })
              }
              className="slider mt-3"
            />
          </label>

          <label className="mt-5 block text-sm">
            <div className="flex justify-between">
              <span>学习效率（受学习风格影响）</span>
              <span>×{inst.learningEfficiency.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={meta.efficiencyRange[0]}
              max={meta.efficiencyRange[1]}
              step={0.01}
              value={inst.learningEfficiency}
              onChange={(e) =>
                configureLine(inst.id, {
                  learningEfficiency: clampEfficiency(
                    inst.mbtiCode,
                    Number(e.target.value)
                  ),
                })
              }
              className="slider mt-3"
            />
          </label>
        </section>

        <section className="panel p-5">
          <p className="text-xs text-[var(--ink-soft)]">推演结果</p>
          <p className="display mt-2 text-4xl font-bold text-[var(--mint)]">
            {result.months} 个月
          </p>
          <p className="mt-3 text-sm">{result.summary}</p>
          <div className="mt-4 h-2 bg-[var(--bg-deep)]">
            <div
              className="h-full bg-[var(--ink)]"
              style={{ width: `${Math.min(100, (3 / result.months) * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-[var(--ink-soft)]">
            阶段性目标约 3 个月（可在平行的你里修改）
          </p>
          <ul className="mt-5 space-y-2">
            {result.tips.map((t) => (
              <li
                key={t}
                className="border-l-2 border-[var(--accent)] pl-3 text-sm text-[var(--ink-soft)]"
              >
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3 text-sm">
            <Link href="/workspace/lines" className="text-[var(--accent-deep)]">
              确认后去今日学习 →
            </Link>
            <Link href="/workspace/companion" className="text-[var(--ink-soft)]">
              查看 AI 学习伴侣
            </Link>
          </div>
        </section>
      </div>
    </WorkspaceFrame>
  );
}
