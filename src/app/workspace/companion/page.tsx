"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useApp, getActive, getCareer } from "@/lib/store";
import { getMbtiMeta } from "@/lib/mbti";
import { todayLesson } from "@/lib/rules";
import { callLocalAi, streamLocalAi } from "@/lib/ai-client";
import { buildLearningContext } from "@/lib/learning-context";
import { identityLabel, identityPhrase } from "@/lib/identity";
import {
  getCompanionMemory,
  saveCompanionMemory,
  proactiveNudge,
} from "@/lib/companion-memory";
import type { KnowledgeCard, LifeInstance } from "@/lib/types";

type ChatRole = "user" | "assistant";
type ChatMsg = { id: string; role: ChatRole; content: string };

const PROMPT_CHIPS = [
  { id: "plan", label: "📅 制定明日计划", prompt: "帮我制定一份明天可执行的学习计划，要具体到时间块和验收标准。" },
  { id: "kb", label: "🧠 总结今日知识库", prompt: "请根据我知识库里最近的笔记，总结我今天/最近学到了什么，并标出还薄弱的点。" },
  { id: "lost", label: "💡 我有点迷茫，聊聊", prompt: "我有点迷茫，不想学了又怕落下。陪我聊聊，并给一个今晚 15 分钟能做完的微小行动。" },
  { id: "progress", label: "🔍 评估我的学习进度", prompt: "请结合我的笔记和打卡，评估我当前进度：哪里卡住了、下一步该补理论还是实操？" },
] as const;

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function chatStorageKey(instanceId: string) {
  return `morelife-companion-chat-${instanceId}`;
}

function loadChat(instanceId: string): ChatMsg[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(chatStorageKey(instanceId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMsg[];
    return Array.isArray(parsed) ? parsed.slice(-40) : [];
  } catch {
    return [];
  }
}

function saveChat(instanceId: string, messages: ChatMsg[]) {
  try {
    localStorage.setItem(
      chatStorageKey(instanceId),
      JSON.stringify(messages.slice(-40))
    );
  } catch {
    /* ignore quota */
  }
}

function recentCards(cards: KnowledgeCard[], days = 7): KnowledgeCard[] {
  const cut = Date.now() - days * 86400000;
  return cards
    .filter((c) => !c.archived && new Date(c.createdAt).getTime() >= cut)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

function formatNotesForAi(cards: KnowledgeCard[], limit = 8): string {
  if (!cards.length) return "（暂无）";
  return cards
    .slice(0, limit)
    .map((c) => {
      const body = c.body.replace(/\s+/g, " ").slice(0, 120);
      const day = c.createdAt.slice(0, 10);
      return `- [${day}][${c.kind}] ${c.title}：${body}${c.tags?.length ? ` #${c.tags.slice(0, 3).join("#")}` : ""}`;
    })
    .join("\n");
}

function energyFromInstance(inst: LifeInstance) {
  let score = 48;
  if (inst.todayDone) score += 18;
  else score -= 8;
  if (inst.studyDays >= 7) score += 12;
  else if (inst.studyDays >= 3) score += 8;
  if (inst.cardCount >= 10) score += 8;
  else if (inst.cardCount >= 3) score += 4;
  const gap = Math.abs(inst.userTheory - inst.userPractice);
  if (gap > 25) score -= 6;
  score = Math.max(12, Math.min(98, score));
  let label = "状态平稳";
  if (score >= 75) label = "精力充沛";
  else if (score >= 55) label = "专注可用";
  else if (score >= 40) label = "略显疲惫";
  else label = "需要充电";
  return { score, label };
}

function kbGraphBlurb(cards: KnowledgeCard[]) {
  const recent = recentCards(cards, 14);
  if (!recent.length) {
    return "知识图谱还很安静。今晚记一张卡，我就能开始帮你抽关键、找缺口。";
  }
  const tagCount = new Map<string, number>();
  for (const c of recent) {
    for (const t of c.tags ?? []) {
      tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
    }
    tagCount.set(c.kind, (tagCount.get(c.kind) ?? 0) + 1);
  }
  const top = [...tagCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);
  const concepts = recent.filter((c) => c.kind === "concept").length;
  const practices = recent.filter((c) => c.kind === "practice").length;
  const pitfalls = recent.filter((c) => c.kind === "pitfall").length;
  return `你最近新增了 ${recent.length} 篇笔记（概念 ${concepts} · 实操 ${practices} · 踩坑 ${pitfalls}）。我已从中看到与「${top.join(" / ") || "当前路线"}」相关的线索，要一起过一遍吗？`;
}

export default function CompanionPage() {
  const state = useApp();
  const { refresh, profile, topics } = state;
  const [hydrated, setHydrated] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [greetingBusy, setGreetingBusy] = useState(false);
  const [insight, setInsight] = useState("");
  const [insightBusy, setInsightBusy] = useState(false);
  const [modelInfo, setModelInfo] = useState("");
  const [error, setError] = useState("");
  const [panelOpen, setPanelOpen] = useState(true);
  const [listening, setListening] = useState(false);
  /** 递增以强制重新拉开场/侧栏建议 */
  const [bootKey, setBootKey] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const greetedFor = useRef<string | null>(null);

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const inst = getActive(state);
  const setActive = useApp((s) => s.setActive);
  const instances = useApp((s) => s.instances);
  const career = inst ? getCareer(inst.careerId) : undefined;
  const meta = inst ? getMbtiMeta(inst.mbtiCode) : null;
  const lessonPrompt = useMemo(
    () => (inst ? todayLesson(inst.goal, inst.studyDays).prompt : ""),
    [inst?.goal, inst?.studyDays]
  );

  const topicCards = useMemo(() => {
    if (!inst) return [] as KnowledgeCard[];
    const topic = topics.find((t) => t.id === inst.topicId);
    return (topic?.cards ?? []).filter((c) => !c.archived);
  }, [inst?.topicId, topics]);

  const energy = useMemo(
    () => (inst ? energyFromInstance(inst) : { score: 50, label: "—" }),
    [
      inst?.todayDone,
      inst?.studyDays,
      inst?.cardCount,
      inst?.userTheory,
      inst?.userPractice,
    ]
  );
  const kbBlurb = useMemo(() => kbGraphBlurb(topicCards), [topicCards]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, busy, scrollToBottom]);

  useEffect(() => {
    if (!inst || !messages.length) return;
    saveChat(inst.id, messages);
  }, [messages, inst?.id]);

  const buildPayload = useCallback(() => {
    if (!inst) return null;
    const ctx = buildLearningContext(state, inst.id);
    if (!ctx) return null;
    return {
      ...ctx,
      name: profile.name || ctx.name,
      identity: profile.identity,
      painPoint: profile.painPoint,
    };
  }, [inst, state, profile.name, profile.identity, profile.painPoint]);

  /** 仅在切换身份时拉一次开场 + 侧栏建议，避免回调引用变化导致死循环请求 */
  useEffect(() => {
    if (!hydrated || !inst || !meta) return;
    const instanceId = inst.id;
    let cancelled = false;

    const saved = loadChat(instanceId);
    setMessages(saved);
    setInsight("");
    setError("");
    greetedFor.current = null;

    const ctx = buildLearningContext(state, instanceId);
    const p = ctx
      ? { ...ctx, name: profile.name || ctx.name }
      : {
          name: profile.name || "旅人",
          identity: profile.identity,
          painPoint: profile.painPoint,
          career: career?.name ?? identityLabel(inst),
          goal: inst.goal,
          milestone: inst.milestone,
          mbti: inst.mbtiCode,
          mbtiAlias: meta.alias,
          studyDays: inst.studyDays,
          cardCount: inst.cardCount,
          todayDone: inst.todayDone,
          lesson: lessonPrompt,
          userTheory: inst.userTheory,
          userPractice: inst.userPractice,
          recentNotes: formatNotesForAi(recentCards(topicCards, 14), 6),
          kbNotes: formatNotesForAi(recentCards(topicCards, 14), 8),
          recentTags: [
            ...new Set(
              recentCards(topicCards, 14)
                .flatMap((c) => c.tags ?? [])
                .slice(0, 8)
            ),
          ].join("、"),
          vaultMaterial: "",
          companionMemory: getCompanionMemory(instanceId),
        };

    const energySnap = energyFromInstance(inst);
    const blurb = kbGraphBlurb(topicCards);

    (async () => {
      // 侧栏短评（与开场并行；失败/超时用本地兜底，绝不一直转圈）
      setInsightBusy(true);
      try {
        const res = await Promise.race([
          callLocalAi<{ text?: string }>("companion_insight", p),
          new Promise<{ ok: false; error: string }>((resolve) =>
            setTimeout(
              () => resolve({ ok: false, error: "timeout" }),
              40000
            )
          ),
        ]);
        if (cancelled) return;
        if (res.ok && "text" in res && res.text) setInsight(String(res.text).trim());
        else
          setInsight(
            `${energySnap.label}。${
              inst.todayDone
                ? "复盘已完成，晚上可以补一块薄弱理论或做一个小 Demo。"
                : "今天还没复盘——先完成最小打卡，再谈加练。"
            }`
          );
      } catch {
        if (!cancelled)
          setInsight(`${energySnap.label}。本地模型稍慢，先看对话区即可。`);
      } finally {
        if (!cancelled) setInsightBusy(false);
      }
    })();

    (async () => {
      if (saved.some((m) => m.role === "assistant")) {
        greetedFor.current = instanceId;
        return;
      }
      if (greetedFor.current === instanceId) return;
      greetedFor.current = instanceId;

      setGreetingBusy(true);
      try {
        const res = await callLocalAi<{ text?: string }>("companion", p);
        if (cancelled) return;
        if (!res.ok) {
          setError(res.error ?? "本地模型暂时不可用");
          setMessages([
            {
              id: uid(),
              role: "assistant",
              content: inst.todayDone
                ? `嘿！今天复盘已经打卡了。我翻了翻你最近的笔记——${blurb} 想从哪聊起？`
                : `嘿！我注意到你今天还没复盘。最近方向是「${lessonPrompt || inst.goal}」。今晚要不要先用 15 分钟写一张卡，还是直接聊聊卡住的地方？`,
            },
          ]);
          return;
        }
        setModelInfo(res.model ?? "");
        setMessages([
          {
            id: uid(),
            role: "assistant",
            content: res.text?.trim() || "我在这儿。今天想推进哪一块？",
          },
        ]);
      } catch {
        if (!cancelled) {
          setError("开场请求失败，可点「重新开场」重试");
          setMessages([
            {
              id: uid(),
              role: "assistant",
              content: `我在。先根据你的状态估一下：${energySnap.label}。想聊计划、知识库，还是卡点？`,
            },
          ]);
        }
      } finally {
        if (!cancelled) setGreetingBusy(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // 故意只跟身份切换 / 手动重开绑定，避免 store/回调抖动刷爆 Ollama
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, inst?.id, bootKey]);

  const send = async (text: string) => {
    const trimmed = text.trim();
    const p = buildPayload();
    if (!trimmed || !p || !inst || busy) return;

    const userMsg: ChatMsg = { id: uid(), role: "user", content: trimmed };
    const next = [...messages, userMsg];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");

    const history = next.map((m) => ({ role: m.role, content: m.content }));
    const assistantId = uid();
    setMessages((cur) => [
      ...cur,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    try {
      const res = await streamLocalAi(
        "companion_chat",
        { ...p, history },
        (_piece, full) => {
          setMessages((cur) =>
            cur.map((m) =>
              m.id === assistantId ? { ...m, content: full } : m
            )
          );
        }
      );
      if (!res.ok) {
        setMessages((cur) =>
          cur.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: res.error || "本地模型暂时没空，稍后再试。",
                }
              : m
          )
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  const runWeekReport = async () => {
    const p = buildPayload();
    if (!p || !inst || busy) return;
    const prompt =
      "请生成我的周报：高光时刻、待改进点、下周预测。依据我的知识库与对话。";
    const userMsg: ChatMsg = { id: uid(), role: "user", content: "📊 生成周报" };
    setMessages((m) => [...m, userMsg]);
    setBusy(true);
    const digest = messages
      .slice(-8)
      .map((m) => `${m.role === "user" ? "我" : "AI"}：${m.content.slice(0, 80)}`)
      .join("\n");
    const assistantId = uid();
    setMessages((m) => [
      ...m,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    try {
      const res = await streamLocalAi(
        "companion_week",
        {
          ...p,
          notes: p.kbNotes,
          chatDigest: digest || prompt,
        },
        (_piece, full) => {
          setMessages((cur) =>
            cur.map((m) =>
              m.id === assistantId ? { ...m, content: full } : m
            )
          );
        }
      );
      if (!res.ok) {
        setMessages((cur) =>
          cur.map((m) =>
            m.id === assistantId
              ? { ...m, content: res.error || "周报生成失败" }
              : m
          )
        );
      } else if (res.text) {
        const mem = res.text
          .replace(/\s+/g, " ")
          .slice(0, 280);
        saveCompanionMemory(
          inst.id,
          `周报要点（${new Date().toISOString().slice(0, 10)}）：${mem}`
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = () => {
    const SR =
      typeof window !== "undefined"
        ? (
            window as unknown as {
              SpeechRecognition?: new () => SpeechRecognitionLike;
              webkitSpeechRecognition?: new () => SpeechRecognitionLike;
            }
          ).SpeechRecognition ||
          (
            window as unknown as {
              webkitSpeechRecognition?: new () => SpeechRecognitionLike;
            }
          ).webkitSpeechRecognition
        : undefined;

    if (!SR) {
      setError("当前浏览器不支持语音输入，可改用文字。");
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    recognitionRef.current = rec;
    rec.lang = "zh-CN";
    rec.interimResults = false;
    rec.onresult = (ev: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => {
      const text = ev.results[0]?.[0]?.transcript ?? "";
      if (text) setInput((prev) => (prev ? `${prev}${text}` : text));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    setError("");
    rec.start();
  };

  if (!hydrated || !inst || !meta) {
    return <p className="text-[var(--ink-soft)]">载入中…</p>;
  }

  const dims = [
    { label: "总体", user: inst.progress, ai: inst.companion.progress },
    { label: "理论", user: inst.userTheory, ai: inst.companion.theory },
    { label: "实操", user: inst.userPractice, ai: inst.companion.practice },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* 状态条 */}
      <header className="flex shrink-0 flex-wrap items-center gap-4 border-b border-[var(--line)] pb-4">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--line)] bg-[var(--surface)] text-[11px] tracking-wide text-[var(--ink-soft)]"
          aria-hidden
        >
          AI
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="display text-xl tracking-tight md:text-2xl">
              AI 学习伴侣
            </h1>
            <span className="text-[11px] text-[var(--ink-soft)]">
              {meta.code} · {meta.alias}
            </span>
            <span className="text-[11px] text-[var(--ink-soft)]">
              本地 Ollama{modelInfo ? ` · ${modelInfo}` : ""}
            </span>
          </div>
          <p className="mt-1 truncate text-[12px] text-[var(--ink-soft)]">
            {identityPhrase(inst.careerId)} · {energy.label}
          </p>
          {instances.length > 1 && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-[var(--ink-soft)]">切换身份</span>
              {instances.map((i) => {
                const c = getCareer(i.careerId);
                const on = i.id === inst.id;
                return (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => {
                      if (i.id === inst.id) return;
                      setActive(i.id);
                      setBootKey((k) => k + 1);
                    }}
                    className={`border px-2.5 py-1 text-[11px] transition-colors ${
                      on
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--sand)]"
                        : "border-[var(--line)] text-[var(--ink-soft)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {c?.name ?? "未选职业"}
                  </button>
                );
              })}
              <Link
                href="/workspace/lines"
                className="text-[11px] text-[var(--accent-deep)] underline-offset-2 hover:underline"
              >
                去调整参数 →
              </Link>
            </div>
          )}
          {instances.length <= 1 && (
            <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
              只有一条身份时无法切换。可在
              <Link
                href="/workspace/lines"
                className="mx-1 text-[var(--accent-deep)] underline-offset-2 hover:underline"
              >
                平行的你
              </Link>
              开启另一身份，或调整当前职业。
            </p>
          )}
          {(() => {
            const latest = recentCards(topicCards, 30)[0];
            const daysSince = latest
              ? Math.floor(
                  (Date.now() - new Date(latest.createdAt).getTime()) /
                    86400000
                )
              : 99;
            const nudge = proactiveNudge({
              daysSinceCard: daysSince,
              nextLesson: inst.nextLessonPrompt,
              memory: getCompanionMemory(inst.id),
            });
            return nudge ? (
              <p className="mt-1 text-xs text-[var(--warn)]">{nudge}</p>
            ) : null;
          })()}
        </div>
        <button
          type="button"
          onClick={() => setPanelOpen((v) => !v)}
          className="px-3 py-1.5 text-xs ring-1 ring-[var(--line)] hover:bg-[var(--bg-deep)] md:hidden"
        >
          {panelOpen ? "收起洞察" : "深度分析"}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        {/* 对话主区 */}
        <section className="panel flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            ref={listRef}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
          >
            {(greetingBusy || !messages.length) && (
              <div className="flex gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--mint-soft)] text-[10px] font-bold text-[var(--mint)]">
                  AI
                </div>
                <p className="max-w-[92%] rounded-2xl rounded-tl-sm bg-[var(--bg-deep)]/80 px-3.5 py-2.5 text-sm leading-relaxed text-[var(--ink-soft)]">
                  {greetingBusy
                    ? "正在根据你的笔记与打卡想开场白…"
                    : "准备好了就开口。"}
                </p>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    m.role === "user"
                      ? "bg-[var(--accent)]/15 text-[var(--accent-deep)]"
                      : "bg-[var(--mint-soft)] text-[var(--mint)]"
                  }`}
                >
                  {m.role === "user" ? "我" : "AI"}
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === "user"
                      ? "rounded-tr-sm bg-[var(--accent)]/12"
                      : "rounded-tl-sm bg-[var(--bg-deep)]/80"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--mint-soft)] text-[10px] font-bold text-[var(--mint)]">
                  AI
                </div>
                <p className="rounded-2xl rounded-tl-sm bg-[var(--bg-deep)]/80 px-3.5 py-2.5 text-sm text-[var(--ink-soft)]">
                  思考中…
                </p>
              </div>
            )}
          </div>

          {error && (
            <p className="shrink-0 px-4 pb-1 text-xs text-[var(--danger)]">
              {error}
            </p>
          )}

          {/* 快捷指令 */}
          <div className="shrink-0 border-t border-[var(--line)] px-3 pt-2">
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
              {PROMPT_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  disabled={busy || greetingBusy}
                  onClick={() => void send(chip.prompt)}
                  className="shrink-0 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs ring-1 ring-[var(--line)] transition hover:bg-[var(--mint-soft)] disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
              <button
                type="button"
                disabled={busy || greetingBusy}
                onClick={() => void runWeekReport()}
                className="shrink-0 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs ring-1 ring-[var(--line)] transition hover:bg-[var(--sand)] disabled:opacity-50"
              >
                📊 生成周报
              </button>
            </div>
          </div>

          {/* 输入区 */}
          <form
            onSubmit={onSubmit}
            className="shrink-0 border-t border-[var(--line)] px-3 py-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={2}
                placeholder="告诉 AI 你的想法…（Enter 发送，Shift+Enter 换行）"
                className="min-h-[2.75rem] flex-1 resize-none rounded-xl bg-[var(--bg-deep)]/60 px-3 py-2 text-sm outline-none ring-1 ring-[var(--line)] focus:ring-[var(--mint)]/40"
                disabled={busy}
              />
              <button
                type="button"
                onClick={toggleVoice}
                title="语音转文字"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm ring-1 ring-[var(--line)] ${
                  listening
                    ? "bg-[var(--accent)]/20 text-[var(--accent-deep)]"
                    : "bg-[var(--surface)] hover:bg-[var(--bg-deep)]"
                }`}
              >
                🎤
              </button>
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="h-10 shrink-0 rounded-xl bg-[var(--mint)] px-4 text-sm font-medium text-white disabled:opacity-45"
              >
                发送
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void send(PROMPT_CHIPS[0].prompt)}
                className="text-xs text-[var(--accent-deep)] underline-offset-2 hover:underline disabled:opacity-50"
              >
                📅 生成计划
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void runWeekReport()}
                className="text-xs text-[var(--accent-deep)] underline-offset-2 hover:underline disabled:opacity-50"
              >
                📊 复盘
              </button>
              <button
                type="button"
                disabled={greetingBusy || busy}
                onClick={() => {
                  greetedFor.current = null;
                  setMessages([]);
                  saveChat(inst.id, []);
                  setBootKey((k) => k + 1);
                }}
                className="text-xs text-[var(--ink-soft)] underline-offset-2 hover:underline disabled:opacity-50"
              >
                重新开场
              </button>
            </div>
          </form>
        </section>

        {/* 动态仪表盘 */}
        <aside
          className={`panel flex w-full shrink-0 flex-col overflow-hidden lg:w-[280px] xl:w-[300px] ${
            panelOpen ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="display text-base font-bold">深度分析</h2>
            <p className="mt-0.5 text-[11px] text-[var(--ink-soft)]">
              辅助对话，不是主界面
            </p>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            <div>
              <p className="text-xs font-medium text-[var(--ink-soft)]">
                今日状态
              </p>
              <div className="mt-2 flex items-end justify-between gap-2">
                <p className="display text-2xl font-bold">{energy.label}</p>
                <p className="text-sm text-[var(--mint)]">
                  能量 {energy.score}
                </p>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-deep)]">
                <div
                  className="h-full rounded-full bg-[var(--mint)] transition-all"
                  style={{ width: `${energy.score}%` }}
                />
              </div>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">
                {insightBusy
                  ? "正在写今日建议…"
                  : insight || "打开对话后，这里会有一段简短评语。"}
              </p>
              <p className="mt-2 text-[11px] text-[var(--ink-soft)]">
                {inst.todayDone ? "今日已复盘" : "今日待复盘"} · 坚持{" "}
                {inst.studyDays} 天 · {inst.cardCount} 张笔记
              </p>
            </div>

            <div className="border-t border-[var(--line)] pt-4">
              <p className="text-xs font-medium text-[var(--ink-soft)]">
                知识图谱更新
              </p>
              <p className="mt-2 text-sm leading-relaxed">{kbBlurb}</p>
              <Link
                href="/workspace/knowledge"
                className="mt-2 inline-block text-xs text-[var(--accent-deep)] underline-offset-2 hover:underline"
              >
                打开知识库 →
              </Link>
            </div>

            <div className="border-t border-[var(--line)] pt-4">
              <p className="text-xs font-medium text-[var(--ink-soft)]">
                掌握度对照
              </p>
              <div className="mt-3 space-y-3">
                {dims.map((d) => (
                  <div key={d.label}>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span>{d.label}</span>
                      <span className="text-[var(--ink-soft)]">
                        你 {d.user.toFixed(0)} · 参照 {d.ai.toFixed(0)}
                      </span>
                    </div>
                    <div className="relative h-2 bg-[var(--bg-deep)]">
                      <div
                        className="absolute inset-y-0 left-0 bg-[var(--accent)]/70"
                        style={{ width: `${Math.min(100, d.user)}%` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 border-r-2 border-[var(--ink)]"
                        style={{ width: `${Math.min(100, d.ai)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <Link
                href="/workspace/mbti"
                className="mt-3 inline-block text-xs text-[var(--accent-deep)] underline-offset-2 hover:underline"
              >
                调整学习风格 →
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Minimal SpeechRecognition shape for browsers that expose it */
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};
