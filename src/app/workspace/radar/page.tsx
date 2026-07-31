"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApp, getActive, getCareer } from "@/lib/store";
import { EVENT_TYPE_LABEL } from "@/lib/data";
import { callLocalAi } from "@/lib/ai-client";
import type { KnowledgeKind, SocialEvent } from "@/lib/types";
import { WorkspaceFrame } from "@/components/WorkspaceFrame";
import { getMbtiMeta } from "@/lib/mbti";
import {
  MOOD_STYLE,
  impactWeight,
  opportunityIndex,
  relativeTime,
  riskLevel,
  trendMood,
} from "@/lib/trend";

type ChatMsg = { role: "user" | "assistant"; content: string };

function Stars({ n }: { n: number }) {
  return (
    <span className="tracking-tight text-[var(--accent)]" aria-label={`影响度 ${n}`}>
      {"★".repeat(n)}
      <span className="text-[var(--bg-deep)]">{"★".repeat(5 - n)}</span>
    </span>
  );
}

export default function EventTasksPage() {
  const state = useApp();
  const {
    eventTasks,
    instances,
    socialEvents,
    resolveEventTask,
    addManualCard,
    setNextLesson,
    refresh,
    profile,
    mbtiResult,
  } = state;
  const active = getActive(state);
  const setActive = useApp((s) => s.setActive);
  const [hydrated, setHydrated] = useState(false);
  const [pane, setPane] = useState<"intel" | "done">("intel");
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const [chatTaskId, setChatTaskId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chats, setChats] = useState<Record<string, ChatMsg[]>>({});

  const [actionDraft, setActionDraft] = useState<
    Record<string, { title: string; body: string; kind: KnowledgeKind; tags: string[] }>
  >({});
  const [whatIf, setWhatIf] = useState<Record<string, string>>({});
  const [brief, setBrief] = useState("");
  const [briefing, setBriefing] = useState(false);
  const [toast, setToast] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  /** 只展示「当前优先身份」赛道下的趋势，切换身份即切换情报 */
  const scopedTasks = useMemo(() => {
    if (!active) return [] as typeof eventTasks;
    const career = getCareer(active.careerId);
    return eventTasks.filter((t) => {
      if (t.instanceId !== active.id) return false;
      const ev = socialEvents.find((e) => e.id === t.eventId);
      if (!ev) return false;
      return ev.track === "all" || ev.track === career?.track;
    });
  }, [active, eventTasks, socialEvents]);

  const open = useMemo(
    () => scopedTasks.filter((t) => !t.resolved),
    [scopedTasks]
  );
  const done = useMemo(
    () => scopedTasks.filter((t) => t.resolved),
    [scopedTasks]
  );

  const activeCareer = active ? getCareer(active.careerId) : undefined;

  const windStats = useMemo(() => {
    let buff = 0;
    let debuff = 0;
    for (const t of open) {
      const ev = socialEvents.find((e) => e.id === t.eventId);
      if (!ev) continue;
      const m = trendMood(ev);
      if (m === "buff") buff++;
      else if (m === "debuff") debuff++;
    }
    return { buff, debuff, total: open.length };
  }, [open, socialEvents]);

  const ensureSummary = async (taskId: string, ev: SocialEvent, goal?: string, career?: string) => {
    if (summaries[taskId]) return;
    const res = await callLocalAi<{ text?: string; summary?: string }>("trend", {
      title: ev.title,
      summary: ev.summary,
      goal,
      career,
    });
    if (res.ok) {
      setSummaries((s) => ({
        ...s,
        [taskId]: res.summary || res.text?.slice(0, 48) || ev.summary.slice(0, 40),
      }));
    }
  };

  useEffect(() => {
    setBrief("");
    setPane("intel");
  }, [active?.id]);

  useEffect(() => {
    if (!hydrated) return;
    open.slice(0, 4).forEach((t) => {
      const ev = socialEvents.find((e) => e.id === t.eventId);
      const inst = instances.find((i) => i.id === t.instanceId);
      if (ev && inst) {
        void ensureSummary(
          t.id,
          ev,
          inst.goal,
          getCareer(inst.careerId)?.name
        );
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, open.length, active?.id]);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  };

  const genAction = async (taskId: string) => {
    const t = eventTasks.find((x) => x.id === taskId);
    const ev = socialEvents.find((e) => e.id === t?.eventId);
    const inst = instances.find((i) => i.id === t?.instanceId);
    if (!t || !ev || !inst) return;
    setLoadingId(taskId);
    const res = await callLocalAi<{
      task?: { title?: string; body?: string; kind?: string; tags?: string[] };
    }>("trend_action", {
      title: ev.title,
      summary: ev.summary,
      goal: inst.goal,
      career: getCareer(inst.careerId)?.name,
    });
    setLoadingId(null);
    if (!res.ok || !res.task?.title) {
      flash(res.error ?? "生成任务失败");
      return;
    }
    const kind = (["concept", "practice", "pitfall"].includes(res.task.kind || "")
      ? res.task.kind
      : "practice") as KnowledgeKind;
    setActionDraft((d) => ({
      ...d,
      [taskId]: {
        title: res.task!.title!,
        body: res.task!.body || ev.action,
        kind,
        tags: res.task!.tags?.length ? res.task!.tags : ["趋势转化", EVENT_TYPE_LABEL[ev.type]],
      },
    }));
  };

  const addToPlan = (taskId: string) => {
    const draft = actionDraft[taskId];
    const t = eventTasks.find((x) => x.id === taskId);
    if (!draft || !t) {
      flash("请先生成应对策略");
      return;
    }
    const res = addManualCard({
      instanceId: t.instanceId,
      title: draft.title,
      body: draft.body,
      kind: draft.kind,
      tags: [...draft.tags, "今日计划"],
    });
    if (!res.ok) {
      flash(res.reason ?? "加入失败");
      return;
    }
    flash("已加入学习计划（知识库可见）");
  };

  const runWhatIf = async (taskId: string) => {
    const t = eventTasks.find((x) => x.id === taskId);
    const ev = socialEvents.find((e) => e.id === t?.eventId);
    const inst = instances.find((i) => i.id === t?.instanceId);
    if (!t || !ev || !inst) return;
    setLoadingId(`whatif-${taskId}`);
    const res = await callLocalAi<{ text?: string }>("trend_whatif", {
      title: ev.title,
      summary: ev.summary,
      goal: inst.goal,
      career: getCareer(inst.careerId)?.name,
    });
    setLoadingId(null);
    setWhatIf((w) => ({
      ...w,
      [taskId]: res.ok ? res.text || "" : res.error || "推演失败",
    }));
  };

  const sendChat = async () => {
    if (!chatTaskId || !chatInput.trim()) return;
    const t = eventTasks.find((x) => x.id === chatTaskId);
    const ev = socialEvents.find((e) => e.id === t?.eventId);
    const inst = instances.find((i) => i.id === t?.instanceId);
    if (!t || !ev || !inst) return;
    const prev = chats[chatTaskId] ?? [];
    const nextUser: ChatMsg = { role: "user", content: chatInput.trim() };
    setChats((c) => ({ ...c, [chatTaskId]: [...prev, nextUser] }));
    setChatInput("");
    setChatBusy(true);
    const res = await callLocalAi<{ text?: string }>("trend_chat", {
      title: ev.title,
      summary: ev.summary,
      goal: inst.goal,
      milestone: inst.milestone,
      career: getCareer(inst.careerId)?.name,
      mbti: inst.mbtiCode,
      question: nextUser.content,
      history: [...prev, nextUser],
    });
    setChatBusy(false);
    setChats((c) => ({
      ...c,
      [chatTaskId]: [
        ...(c[chatTaskId] ?? []),
        {
          role: "assistant",
          content: res.ok ? res.text || "…" : res.error || "本地模型暂时没空",
        },
      ],
    }));
  };

  const loadBrief = async () => {
    const inst = active ?? instances[0];
    if (!inst) return;
    setBriefing(true);
    const items = open
      .slice(0, 6)
      .map((t) => {
        const ev = socialEvents.find((e) => e.id === t.eventId);
        return `- [${trendMood(ev || { valueImpact: 1, type: "market" })}] ${t.title}`;
      })
      .join("\n");
    const res = await callLocalAi<{ text?: string }>("daily_brief", {
      name: profile.name,
      mbti: mbtiResult?.code ?? inst.mbtiCode,
      career: getCareer(inst.careerId)?.name,
      goal: inst.goal,
      items: items || "（暂无待处理）",
    });
    setBriefing(false);
    setBrief(res.ok ? res.text || "" : res.error || "早报生成失败");
  };

  if (!hydrated) return <p className="text-[var(--ink-soft)]">载入情报台…</p>;

  const chatTask = chatTaskId
    ? eventTasks.find((t) => t.id === chatTaskId)
    : null;
  const chatEv = chatTask
    ? socialEvents.find((e) => e.id === chatTask.eventId)
    : null;

  const detailTask = detailId
    ? eventTasks.find((t) => t.id === detailId)
    : null;
  const detailEv = detailTask
    ? socialEvents.find((e) => e.id === detailTask.eventId)
    : null;

  return (
    <WorkspaceFrame
      title="趋势动态"
      subtitle={
        activeCareer
          ? `仅显示「${activeCareer.name}」赛道相关情报 · 切换优先身份后列表会变`
          : "情报仪表盘：先设定优先身份，再看对应赛道风向"
      }
      tabs={[
        { id: "intel", label: `待处理 · ${open.length}` },
        { id: "done", label: `已归档 · ${done.length}` },
      ]}
      activeTab={pane}
      onTabChange={(id) => setPane(id as "intel" | "done")}
      actions={
        <button
          type="button"
          onClick={loadBrief}
          disabled={briefing || !active}
          className="bg-[var(--mint-soft)] px-3 py-1.5 text-xs disabled:opacity-50"
        >
          {briefing ? "生成中…" : "今日早报"}
        </button>
      }
    >
      {instances.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-[var(--ink-soft)]">当前身份</span>
          {instances.map((inst) => {
            const c = getCareer(inst.careerId);
            const on = inst.id === active?.id;
            return (
              <button
                key={inst.id}
                type="button"
                onClick={() => setActive(inst.id)}
                className={`border px-2.5 py-1 transition-colors ${
                  on
                    ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--sand)]"
                    : "border-[var(--line)] text-[var(--ink-soft)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                }`}
              >
                {c?.name ?? "未选职业"}
              </button>
            );
          })}
        </div>
      )}

      {toast && (
        <div className="mb-3 rounded-lg bg-[var(--mint-soft)] px-3 py-2 text-sm">
          {toast}
        </div>
      )}

      {active?.lastDecisionNote && (
        <p className="mb-3 text-xs text-[var(--ink-soft)]">
          最近决策反馈：{active.lastDecisionNote}
        </p>
      )}

      {!active && (
        <div className="mb-4 border border-dashed border-[var(--line)] p-4 text-sm text-[var(--ink-soft)]">
          还没有优先身份。请先到「平行的你」设定职业并设为优先。
          <Link href="/workspace/lines" className="mt-2 block text-[var(--accent-deep)]">
            去平行的你 →
          </Link>
        </div>
      )}

      {/* 仪表概览 */}
      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-emerald-50/90 px-3 py-2">
          <p className="text-[10px] text-[var(--ok)]">利好 Buff</p>
          <p className="display text-xl font-bold">{windStats.buff}</p>
        </div>
        <div className="rounded-lg bg-orange-50/90 px-3 py-2">
          <p className="text-[10px] text-[var(--warn)]">风险 Debuff</p>
          <p className="display text-xl font-bold">{windStats.debuff}</p>
        </div>
        <div className="rounded-lg bg-sky-50/90 px-3 py-2">
          <p className="text-[10px] text-sky-800">今日风向</p>
          <p className="display text-sm font-bold leading-tight">
            {windStats.debuff > windStats.buff
              ? "逆风局"
              : windStats.buff > 0
                ? "顺风局"
                : open.length
                  ? "观望"
                  : "平静"}
          </p>
        </div>
      </div>

      {brief && (
        <div className="mb-4 rounded-xl border border-[var(--mint)]/30 bg-[var(--mint-soft)]/40 px-4 py-3 text-sm">
          <p className="text-xs text-[var(--mint)]">
            个性化早报
            {mbtiResult
              ? ` · ${mbtiResult.code} ${getMbtiMeta(mbtiResult.code).alias}`
              : ""}
          </p>
          <p className="mt-2 whitespace-pre-wrap leading-relaxed">{brief}</p>
          <button
            type="button"
            className="mt-2 text-xs text-[var(--ink-soft)]"
            onClick={() => setBrief("")}
          >
            收起
          </button>
        </div>
      )}

      {pane === "done" ? (
        done.length === 0 ? (
          <p className="text-sm text-[var(--ink-soft)]">还没有归档的动态。</p>
        ) : (
          <ul className="space-y-2">
            {done.map((t) => (
              <li
                key={t.id}
                className="border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink-soft)]"
              >
                ✓ {t.title}
              </li>
            ))}
          </ul>
        )
      ) : open.length === 0 ? (
        <div className="border border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-soft)]">
          {activeCareer
            ? `「${activeCareer.name}」赛道暂无待办动态。继续学习，相关政策与市场变化会出现在这里。`
            : "暂无待办动态。请先设定优先身份。"}
          <Link href="/workspace/lines" className="mt-3 block text-[var(--accent-deep)]">
            回平行的你 →
          </Link>
        </div>
      ) : (
        <ul className="space-y-3 pb-4">
          {open.map((t) => {
            const inst = instances.find((i) => i.id === t.instanceId);
            const ev = socialEvents.find((e) => e.id === t.eventId);
            if (!ev) return null;
            const mood = trendMood(ev);
            const style = MOOD_STYLE[mood];
            const opp = opportunityIndex(ev.valueImpact);
            const risk = riskLevel(ev.valueImpact);
            const weight = impactWeight(ev.valueImpact);
            const draft = actionDraft[t.id];

            return (
              <li
                key={t.id}
                className={`border border-[var(--line)] ${style.bg} ${style.bar} p-4 shadow-sm`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    <span className={`px-2 py-0.5 ${style.badge}`}>
                      {style.arrow} {style.label}
                    </span>
                    <span className="bg-[var(--surface)] px-2 py-0.5">
                      {EVENT_TYPE_LABEL[ev.type]}
                    </span>
                  </div>
                  <span className="text-[var(--ink-soft)]">
                    {relativeTime(ev.date)}
                  </span>
                </div>

                {/* Body */}
                <button
                  type="button"
                  onClick={() => setDetailId(t.id)}
                  className="mt-3 w-full text-left"
                >
                  <h2 className="display text-xl font-bold leading-snug hover:text-[var(--accent-deep)]">
                    {t.title}
                  </h2>
                  <p className="mt-2 text-sm text-[var(--ink-soft)]">
                    {summaries[t.id] || ev.summary}
                  </p>
                  <p className="mt-2 text-xs text-[var(--accent-deep)]">
                    阅读全文 / 打开原文 →
                  </p>
                </button>

                <p className="mt-2 text-[11px] text-[var(--ink-soft)]">
                  来源：{ev.sourceName} · {ev.date}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  {mood === "buff" ? (
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-1">
                      机会指数 ↑ {opp}
                      <span className="text-[var(--ok)]"> · 高</span>
                    </span>
                  ) : (
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-1">
                      风险等级 {risk.rank === "高" ? "⚠" : ""} {risk.rank}
                      <span className="text-[var(--ink-soft)]"> · {risk.label}</span>
                    </span>
                  )}
                  <span className="rounded-full bg-[var(--surface)] px-2.5 py-1">
                    影响度 <Stars n={weight} />
                  </span>
                  <span className="rounded-full bg-[var(--surface)] px-2.5 py-1 text-[var(--ink-soft)]">
                    {inst
                      ? `${getCareer(inst.careerId)?.name ?? "探索者"} · ${(inst.goal ?? "").slice(0, 12)}`
                      : "未绑定身份"}
                    {(inst?.goal?.length ?? 0) > 12 ? "…" : ""}
                  </span>
                </div>

                {draft && (
                  <div className="mt-3 border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm">
                    <p className="text-xs text-[var(--mint)]">行动转化卡</p>
                    <p className="mt-1 font-medium">{draft.title}</p>
                    <p className="mt-1 text-xs text-[var(--ink-soft)] whitespace-pre-wrap">
                      {draft.body}
                    </p>
                  </div>
                )}

                {whatIf[t.id] && (
                  <div className="mt-3 rounded-lg border border-[var(--warn)]/30 bg-[var(--surface)] px-3 py-2 text-sm">
                    <p className="text-xs text-[var(--warn)]">What-if 沙盘</p>
                    <p className="mt-1 whitespace-pre-wrap text-[var(--ink-soft)]">
                      {whatIf[t.id]}
                    </p>
                  </div>
                )}

                {/* Footer */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={ev.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-[var(--line)] bg-white px-3 py-2 text-xs"
                  >
                    打开原文
                  </a>
                  <button
                    type="button"
                    onClick={() => setDetailId(t.id)}
                    className="border border-[var(--line)] bg-white px-3 py-2 text-xs"
                  >
                    阅读要点
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChatTaskId(t.id);
                      if (!chats[t.id]?.length) {
                        setChats((c) => ({
                          ...c,
                          [t.id]: [
                            {
                              role: "assistant",
                              content: `这条「${ev.title}」已接入。你可以直接问：对我现在的学习有什么具体帮助？`,
                            },
                          ],
                        }));
                      }
                    }}
                    className="border border-[var(--line)] bg-white px-3 py-2 text-xs"
                  >
                    问问 AI
                  </button>
                  <button
                    type="button"
                    disabled={loadingId === t.id}
                    onClick={() => genAction(t.id)}
                    className="rounded-lg bg-[var(--accent)] px-3 py-2 text-xs text-white disabled:opacity-50"
                  >
                    {loadingId === t.id ? "生成中…" : "生成应对策略"}
                  </button>
                  <button
                    type="button"
                    onClick={() => addToPlan(t.id)}
                    className="rounded-lg border border-[var(--mint)]/40 bg-[var(--mint-soft)]/60 px-3 py-2 text-xs"
                  >
                    加入学习计划
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const inst = instances.find((i) => i.id === t.instanceId);
                      if (!inst) return;
                      const draft = actionDraft[t.id];
                      const prompt =
                        draft?.title ||
                        t.title ||
                        `围绕「${ev?.title ?? "趋势"}」做一次最小练习`;
                      setNextLesson(
                        inst.id,
                        `【趋势课题】${prompt}${draft?.body ? `：${draft.body.slice(0, 80)}` : ""}`
                      );
                      flash("已设为明日复盘课题（在「平行的你 / 今日主路径」可见）");
                    }}
                    className="border border-[var(--line)] bg-white px-3 py-2 text-xs"
                  >
                    设为明日课题
                  </button>
                  <button
                    type="button"
                    disabled={loadingId === `whatif-${t.id}`}
                    onClick={() => runWhatIf(t.id)}
                    className="border border-[var(--line)] bg-white px-3 py-2 text-xs disabled:opacity-50"
                  >
                    {loadingId === `whatif-${t.id}` ? "推演中…" : "如果我不处理？"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = resolveEventTask(
                        t.id,
                        draft
                          ? {
                              title: draft.title,
                              body: draft.body,
                              kind: draft.kind,
                              tags: draft.tags,
                            }
                          : {
                              title: `应对：${t.title}`,
                              body: summaries[t.id] || ev.action,
                              kind: "practice",
                              tags: ["趋势响应", EVENT_TYPE_LABEL[ev.type]],
                            }
                      );
                      flash(
                        res.ok
                          ? res.note ?? "已处理并写入知识库"
                          : res.reason ?? "处理失败"
                      );
                    }}
                    className="ml-auto rounded-lg bg-[var(--ink)] px-3 py-2 text-xs text-[var(--sand)]"
                  >
                    标记已处理
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* 原文要点侧栏 */}
      {detailId && detailEv && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/35">
          <button
            type="button"
            className="flex-1 cursor-default"
            aria-label="关闭"
            onClick={() => setDetailId(null)}
          />
          <aside className="flex h-full w-full max-w-lg flex-col border-l border-[var(--line)] bg-[var(--sand)] shadow-lg">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs text-[var(--mint)]">情报原文 · 要点</p>
                <p className="mt-1 text-sm font-medium leading-snug">
                  {detailEv.title}
                </p>
                <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
                  {detailEv.sourceName} · {detailEv.date}
                </p>
              </div>
              <button
                type="button"
                className="shrink-0 text-sm text-[var(--ink-soft)]"
                onClick={() => setDetailId(null)}
              >
                关闭
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                {detailEv.body}
              </p>
              <p className="mt-4 text-xs text-[var(--ink-soft)]">
                以上为基于官方原文的摘要。完整条文请打开来源页面核对。
              </p>
            </div>
            <div className="border-t border-[var(--line)] p-3">
              <a
                href={detailEv.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm text-white"
              >
                打开官方原文 ↗
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* 对话侧栏 */}
      {chatTaskId && chatEv && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/35">
          <button
            type="button"
            className="flex-1 cursor-default"
            aria-label="关闭"
            onClick={() => setChatTaskId(null)}
          />
          <aside className="flex h-full w-full max-w-md flex-col border-l border-[var(--line)] bg-[var(--sand)] shadow-lg">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
              <div>
                <p className="text-xs text-[var(--mint)]">对话式解读</p>
                <p className="mt-1 text-sm font-medium leading-snug">
                  {chatEv.title}
                </p>
              </div>
              <button
                type="button"
                className="text-sm text-[var(--ink-soft)]"
                onClick={() => setChatTaskId(null)}
              >
                关闭
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {(chats[chatTaskId] ?? []).map((m, i) => (
                <div
                  key={i}
                  className={`rounded-lg px-3 py-2 text-sm ${
                    m.role === "user"
                      ? "ml-8 bg-[var(--mint-soft)]"
                      : "mr-4 bg-[var(--surface)]"
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                </div>
              ))}
              {chatBusy && (
                <p className="text-xs text-[var(--ink-soft)]">本地模型思考中…</p>
              )}
            </div>
            <div className="border-t border-[var(--line)] p-3">
              <div className="mb-2 flex flex-wrap gap-1">
                {[
                  "对我现在学的东西有什么具体帮助？",
                  "我该立刻改学习计划吗？",
                  "有没有可申请的资源或补贴？",
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="rounded-full bg-[var(--surface)] px-2 py-1 text-[10px] text-[var(--ink-soft)]"
                    onClick={() => setChatInput(q)}
                  >
                    {q.slice(0, 12)}…
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void sendChat();
                  }}
                  placeholder="结合你的目标提问…"
                  className="min-w-0 flex-1 border border-[var(--line)] bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={chatBusy || !chatInput.trim()}
                  onClick={() => void sendChat()}
                  className="bg-[var(--accent)] px-4 py-2 text-sm text-white disabled:opacity-40"
                >
                  发送
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </WorkspaceFrame>
  );
}
