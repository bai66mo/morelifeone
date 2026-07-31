"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/lib/store";
import { useActiveInstance } from "@/lib/selectors";
import { buildLearningContext } from "@/lib/learning-context";
import { explainSocialValue } from "@/lib/domain";
import { callLocalAi } from "@/lib/ai-client";
import { weekEvidence, stuckTags, portfolioCards } from "@/lib/backup";
import { proactiveNudge, getCompanionMemory } from "@/lib/companion-memory";

/**
 * 新人主路径：今日复盘 → 伴侣一句建议 → 知识库一条笔记
 * 紧凑条：尽量少占「平行的你」可视高度
 */
export function FocusHomeStrip() {
  const state = useApp();
  const active = useActiveInstance();
  const [tip, setTip] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const valueHint = useMemo(() => {
    if (!active) return "";
    return explainSocialValue(active, state.eventTasks, state.socialEvents);
  }, [active, state.eventTasks, state.socialEvents]);

  const topicCards = useMemo(() => {
    if (!active) return [];
    const topic = state.topics.find((t) => t.id === active.topicId);
    return topic?.cards.filter((c) => !c.archived) ?? [];
  }, [active, state.topics]);

  const latestCard = useMemo(() => {
    return (
      [...topicCards].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ??
      null
    );
  }, [topicCards]);

  const evidence = useMemo(() => weekEvidence(topicCards, 7).slice(0, 3), [topicCards]);
  const stuck = useMemo(() => stuckTags(topicCards, 3), [topicCards]);
  const portfolio = useMemo(() => portfolioCards(topicCards).slice(0, 2), [topicCards]);

  const nudge = useMemo(() => {
    if (!active) return null;
    const latest = latestCard;
    const daysSince = latest
      ? Math.floor(
          (Date.now() - new Date(latest.createdAt).getTime()) / 86400000
        )
      : 99;
    return proactiveNudge({
      daysSinceCard: daysSince,
      nextLesson: active.nextLessonPrompt,
      memory: getCompanionMemory(active.id),
    });
  }, [active, latestCard]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const ctx = buildLearningContext(state, active.id);
      if (!ctx) {
        setLoading(false);
        return;
      }
      const res = await callLocalAi<{ text?: string }>("companion_insight", {
        ...ctx,
      });
      if (cancelled) return;
      if (res.ok && res.text) setTip(res.text);
      else
        setTip(
          active.todayDone
            ? "今日已复盘。去知识库收一收，或跟伴侣聊卡点。"
            : "先完成今日复盘，再让伴侣给一句建议。"
        );
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.todayDone]);

  if (!active) return null;

  return (
    <section className="mb-4 shrink-0 border-b border-[var(--line)] pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
          <span className="display text-[15px] tracking-tight">今日主路径</span>
          <span
            className={
              active.todayDone ? "text-[var(--ok)]" : "text-[var(--warn)]"
            }
          >
            复盘{active.todayDone ? "已完成" : "待完成"}
          </span>
          <Link
            href="/workspace/companion"
            className="text-[var(--ink)] underline-offset-4 hover:underline"
          >
            伴侣
          </Link>
          <Link
            href="/workspace/knowledge"
            className="text-[var(--ink)] underline-offset-4 hover:underline"
          >
            知识库
            {latestCard ? ` · ${latestCard.title.slice(0, 16)}` : ""}
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-[11px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
        >
          {open ? "收起" : "展开建议"}
        </button>
      </div>

      {nudge ? (
        <p className="mt-2 text-[11px] text-[var(--warn)]">{nudge}</p>
      ) : null}

      {open ? (
        <div className="mt-2 space-y-1.5 text-[12px] text-[var(--ink-soft)]">
          {valueHint ? <p>{valueHint}</p> : null}
          <p className="leading-relaxed">
            {loading && !tip ? "正在想…" : tip || "—"}
          </p>
          {active.nextLessonPrompt ? (
            <p>待回应课题：{active.nextLessonPrompt}</p>
          ) : null}
          {(evidence.length > 0 || stuck.length > 0 || portfolio.length > 0) && (
            <div className="space-y-0.5 text-[11px]">
              {evidence.length > 0 && (
                <p>本周证据：{evidence.map((c) => c.title).join(" · ")}</p>
              )}
              {stuck.length > 0 && (
                <p>
                  反复卡点：{stuck.map((s) => `${s.tag}×${s.n}`).join("、")}
                </p>
              )}
              {portfolio.length > 0 && (
                <p>作品集：{portfolio.map((c) => c.title).join(" · ")}</p>
              )}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
