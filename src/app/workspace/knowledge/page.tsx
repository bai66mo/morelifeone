"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useApp, getActive, getCareer } from "@/lib/store";
import type { KnowledgeCard, KnowledgeKind, LifeInstance } from "@/lib/types";
import { VaultWorkspace } from "@/components/VaultWorkspace";
import { countSince, daysAgoKey, todayKey, localDateKey, relativeDayLabel, shiftDay } from "@/lib/streak";
import { callLocalAi } from "@/lib/ai-client";
import { WorkspaceFrame } from "@/components/WorkspaceFrame";
import { KnowledgeCalendar } from "@/components/KnowledgeCalendar";
import {
  cleanCardTitle,
  resolveCardDisplay,
} from "@/lib/knowledge-display";
import { identityLabel, identityRouteLabel } from "@/lib/identity";

const KIND_LABEL: Record<KnowledgeKind, string> = {
  concept: "概念卡",
  practice: "实操卡",
  pitfall: "避坑卡",
};

const KIND_TONE: Record<KnowledgeKind, string> = {
  concept: "bg-sky-100 text-sky-800",
  practice: "bg-[var(--mint-soft)] text-[var(--mint)]",
  pitfall: "bg-amber-100 text-amber-900",
};

const THICKNESS_CAP = 50;
const LEVEL_STEP = 5;

type MainTab = "daily" | "vault";
type ViewMode = "calendar" | "list" | "map";
type DailyPane = "board" | "cards";

function levelOf(count: number) {
  return Math.max(1, Math.floor(count / LEVEL_STEP) + 1);
}

function stageOf(count: number) {
  return Math.max(1, Math.ceil((count + 1) / LEVEL_STEP));
}

function cleanTitle(title: string) {
  return cleanCardTitle(title);
}

function highlightBody(body: string) {
  const parts = body.split(/(步骤\s*\d+|第\s*\d+\s*步)/g);
  return parts.map((part, i) =>
    /^(步骤\s*\d+|第\s*\d+\s*步)$/.test(part) ? (
      <strong key={i} className="font-semibold text-[var(--mint)]">
        {part}
      </strong>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

function Sparkline({ values }: { values: number[] }) {
  const w = 88;
  const h = 28;
  const max = Math.max(1, ...values);
  const pts = values
    .map((v, i) => {
      const x = values.length <= 1 ? 0 : (i / (values.length - 1)) * w;
      const y = h - (v / max) * (h - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      <polyline
        fill="none"
        stroke="var(--mint)"
        strokeWidth="2"
        points={pts}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Tip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className="group relative inline-flex">
      {children}
      <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-48 -translate-x-1/2 rounded bg-[var(--ink)] px-2 py-1.5 text-[10px] leading-snug text-[var(--sand)] group-hover:block">
        {text}
      </span>
    </span>
  );
}

type FlatCard = KnowledgeCard & { topicTitle: string; line?: LifeInstance };

export default function KnowledgePage() {
  const state = useApp();
  const {
    topics,
    instances,
    vaults,
    socialEvents,
    addManualCard,
    patchCard,
    promoteCardToVault,
    createVault,
    refresh,
  } = state;
  const [hydrated, setHydrated] = useState(false);
  const [mainTab, setMainTab] = useState<MainTab>("daily");
  const [dailyPane, setDailyPane] = useState<DailyPane>("cards");
  const [filter, setFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>("calendar");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newKind, setNewKind] = useState<KnowledgeKind>("concept");
  const [newErr, setNewErr] = useState("");
  const [weekSummary, setWeekSummary] = useState("");
  const [summarizing, setSummarizing] = useState(false);
  const [editCard, setEditCard] = useState<FlatCard | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayKindTab, setDayKindTab] = useState<KnowledgeKind | "all">("all");

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const active = getActive(state);

  const historyTopics = useMemo(
    () =>
      topics.filter(
        (t) =>
          !instances.some((i) => i.topicId === t.id) &&
          t.cards.some((c) => !c.archived)
      ),
    [topics, instances]
  );

  const allCards: FlatCard[] = useMemo(() => {
    return topics.flatMap((t) => {
      const line = instances.find((i) => i.topicId === t.id);
      return t.cards
        .filter((c) => !c.archived)
        .map((c) => ({ ...c, topicTitle: t.title, line }));
    });
  }, [topics, instances]);

  const dailySeries = useMemo(() => {
    const days = 14;
    return Array.from({ length: days }, (_, i) => {
      const key = daysAgoKey(days - 1 - i);
      return allCards.filter((c) => localDateKey(c.createdAt) === key).length;
    });
  }, [allCards]);

  const monthCards = useMemo(
    () => countSince(
      allCards.map((c) => c.createdAt),
      daysAgoKey(29)
    ),
    [allCards]
  );

  const filteredCards = useMemo(() => {
    let list = allCards;
    if (filter === "history") {
      list = list.filter((c) => !c.line);
    } else if (filter !== "all") {
      list = list.filter((c) => {
        const topic = topics.find((t) => t.cards.some((x) => x.id === c.id));
        return topic?.id === filter;
      });
    }
    if (tagFilter) {
      list = list.filter((c) => c.tags.some((t) => t === tagFilter));
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.body.toLowerCase().includes(q) ||
          c.tags.some((t) => t.toLowerCase().includes(q)) ||
          localDateKey(c.createdAt).includes(q) ||
          relativeDayLabel(c.createdAt).includes(q)
      );
    }
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [allCards, filter, tagFilter, search, topics]);

  const dayDigests = useMemo(() => {
    const byDay = new Map<string, FlatCard[]>();
    for (const c of filteredCards) {
      const day = localDateKey(c.createdAt);
      const list = byDay.get(day) ?? [];
      list.push(c);
      byDay.set(day, list);
    }
    const today = todayKey();
    const yesterday = shiftDay(today, -1);
    return [...byDay.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([day, cards]) => {
        const byKind: Record<KnowledgeKind, FlatCard[]> = {
          concept: [],
          practice: [],
          pitfall: [],
        };
        for (const c of cards) byKind[c.kind].push(c);
        const label =
          day === today ? "今天" : day === yesterday ? "昨天" : day;
        const preview =
          resolveCardDisplay(
            cards[0]?.title ?? "",
            cards[0]?.body ?? ""
          ).body.slice(0, 48) || "点击查看当日三类沉淀";
        return { day, label, cards, byKind, preview };
      });
  }, [filteredCards]);

  const countsByDay = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of filteredCards) {
      const k = localDateKey(c.createdAt);
      map[k] = (map[k] ?? 0) + 1;
    }
    return map;
  }, [filteredCards]);

  const dayCards = useMemo(() => {
    if (!selectedDay) return [];
    return filteredCards.filter((c) => localDateKey(c.createdAt) === selectedDay);
  }, [filteredCards, selectedDay]);

  const dayByKind = useMemo(() => {
    const byKind: Record<KnowledgeKind, FlatCard[]> = {
      concept: [],
      practice: [],
      pitfall: [],
    };
    for (const c of dayCards) byKind[c.kind].push(c);
    return byKind;
  }, [dayCards]);

  useEffect(() => {
    setDayKindTab("all");
    setExpanded({});
  }, [selectedDay]);

  const totalCards = allCards.length;
  const remain = Math.max(0, THICKNESS_CAP - totalCards);
  const thicknessPct = Math.min(100, (totalCards / THICKNESS_CAP) * 100);
  const currentRouteLabel =
    filter === "all"
      ? "全部身份"
      : filter === "history"
        ? "历史沉淀"
        : identityRouteLabel(
            instances.find((i) => i.topicId === filter) ?? instances[0]
          );

  if (!hydrated) return <p className="text-[var(--ink-soft)]">载入中…</p>;

  const openEdit = (c: FlatCard) => {
    setEditCard(c);
    setEditTitle(c.title);
    setEditBody(c.body);
  };

  if (mainTab === "vault") {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setMainTab("daily")}
            className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--ink-soft)] hover:bg-[var(--bg-deep)]"
          >
            打卡资产 · {totalCards}
          </button>
          <button
            type="button"
            onClick={() => setMainTab("vault")}
            className="rounded-full bg-[var(--mint-soft)] px-3 py-1.5 text-xs font-medium "
          >
            自建库 · {vaults.length}
          </button>
        </div>
        <div className="min-h-0 flex-1">
          <VaultWorkspace />
        </div>
      </div>
    );
  }

  return (
    <WorkspaceFrame
      title="个人知识库"
      subtitle="把记录变成可复用资产 · 分区浏览，不堆成一条长瀑布"
      tabs={[
        { id: "daily", label: `打卡资产 · ${totalCards}` },
        { id: "vault", label: `自建库 · ${vaults.length}` },
      ]}
      activeTab={mainTab}
      onTabChange={(id) => setMainTab(id as MainTab)}
    >
      <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDailyPane("board")}
              className={`rounded-full px-3 py-1 text-xs ${
                dailyPane === "board"
                  ? "bg-[var(--ink)] text-[var(--sand)]"
                  : "bg-[var(--bg-deep)]"
              }`}
            >
              仪表盘
            </button>
            <button
              type="button"
              onClick={() => setDailyPane("cards")}
              className={`rounded-full px-3 py-1 text-xs ${
                dailyPane === "cards"
                  ? "bg-[var(--ink)] text-[var(--sand)]"
                  : "bg-[var(--bg-deep)]"
              }`}
            >
              卡片浏览
            </button>
          </div>

          {dailyPane === "board" && (
          <section className="border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium tracking-wide text-[var(--mint)]">
                知识资产仪表盘
              </p>
              <Tip text="充盈度按知识卡片数量估算，约 50 篇为视觉满格，不是游戏等级。">
                <span className="cursor-help text-xs text-[var(--ink-soft)] underline decoration-dotted">
                  这些数字是什么？
                </span>
              </Tip>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-[var(--bg)]/80 px-3 py-3">
                <p className="text-xs text-[var(--ink-soft)]">知识卡片数</p>
                <p className="display mt-1 text-3xl font-bold">{totalCards}</p>
                <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
                  已解锁的可复用笔记
                </p>
              </div>
              <div className="rounded-lg bg-[var(--bg)]/80 px-3 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[var(--ink-soft)]">本月成长值</p>
                    <p className="display mt-1 text-3xl font-bold">+{monthCards}</p>
                  </div>
                  <Sparkline values={dailySeries} />
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-soft)]">近 14 天新增趋势</p>
              </div>
              <div className="rounded-lg bg-[var(--bg)]/80 px-3 py-3">
                <p className="text-xs text-[var(--ink-soft)]">当前探索路线</p>
                <p className="display mt-1 text-lg font-bold leading-snug">
                  {currentRouteLabel}
                </p>
                <div className="mt-2 space-y-1 text-[11px] text-[var(--ink-soft)]">
                  {instances.map((i) => {
                    const n = topics.find((t) => t.id === i.topicId)?.cards.filter((c) => !c.archived).length ?? 0;
                    return (
                      <Tip
                        key={i.id}
                        text={
                          `「${identityLabel(i)}」进度：按这个身份记下的卡片数估算等级。`
                        }
                      >
                        <p className="cursor-help">
                          {identityLabel(i)}：
                          {`Lv.${levelOf(n)}`}
                          <span className="text-[var(--ink)]"> · {n} 卡</span>
                        </p>
                      </Tip>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-sm font-medium">知识库充盈度</p>
                  <p className="mt-1 text-xs text-[var(--ink-soft)]">
                    {remain > 0
                      ? `再积累 ${remain} 篇，即可更接近「专家」徽章视觉满格`
                      : "已经很厚了，继续保持！"}
                  </p>
                </div>
                <span className="text-sm text-[var(--mint)]">{thicknessPct.toFixed(0)}%</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--bg-deep)]">
                <div
                  className="h-full rounded-full bg-[var(--mint)] transition-[width] duration-500"
                  style={{ width: `${thicknessPct}%` }}
                />
              </div>
            </div>
          </section>
          )}

          {dailyPane === "cards" && (
          <>
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setTagFilter(null);
                }}
                className={`px-3 py-1.5 text-xs ${
                  filter === "all" && !tagFilter
                    ? "bg-[var(--ink)] text-[var(--sand)]"
                    : "bg-[var(--surface)] ring-1 ring-[var(--line)]"
                }`}
              >
                全部
              </button>
              {instances.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  title={i.goal}
                  onClick={() => {
                    setFilter(i.topicId);
                    setTagFilter(null);
                  }}
                  className={`max-w-[200px] truncate px-3 py-1.5 text-xs ${
                    filter === i.topicId
                      ? "bg-[var(--ink)] text-[var(--sand)]"
                      : "bg-[var(--surface)] ring-1 ring-[var(--line)]"
                  }`}
                >
                  {identityRouteLabel(i)}
                </button>
              ))}
              {historyTopics.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter("history");
                    setTagFilter(null);
                  }}
                  className={`px-3 py-1.5 text-xs ${
                    filter === "history"
                      ? "bg-[var(--ink)] text-[var(--sand)]"
                      : "bg-[var(--surface)] ring-1 ring-[var(--line)]"
                  }`}
                >
                  历史沉淀 ·{" "}
                  {historyTopics.reduce(
                    (n, t) => n + t.cards.filter((c) => !c.archived).length,
                    0
                  )}
                </button>
              )}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {(
                  [
                    ["calendar", "日历"],
                    ["list", "列表"],
                    ["map", "关系"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setView(id)}
                    className={`px-2.5 py-1 text-xs ${
                      view === id
                        ? "bg-[var(--mint-soft)] "
                        : "bg-[var(--bg-deep)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索标题、标签、日期或关键词…"
                className="min-w-[200px] flex-1 border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm text-white"
              >
                新建卡片
              </button>
              <button
                type="button"
                disabled={summarizing || filteredCards.length === 0}
                onClick={async () => {
                  setSummarizing(true);
                  setWeekSummary("");
                  const week = daysAgoKey(6);
                  const notes = filteredCards
                    .filter((c) => localDateKey(c.createdAt) >= week)
                    .slice(0, 12)
                    .map(
                      (c) =>
                        `- ${c.title}：${c.body.slice(0, 80).replace(/\n/g, " ")}`
                    )
                    .join("\n");
                  const res = await callLocalAi<{ text?: string }>("week_summary", {
                    goal: active?.goal,
                    notes: notes || "（本周暂无笔记）",
                  });
                  setSummarizing(false);
                  setWeekSummary(
                    res.ok
                      ? res.text || "暂时总结不出来"
                      : res.error || "本地 AI 暂时不可用"
                  );
                }}
                className="border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm disabled:opacity-40"
              >
                {summarizing ? "总结中…" : "AI 总结本周重点"}
              </button>
            </div>

            {tagFilter && (
              <p className="text-xs text-[var(--ink-soft)]">
                正在看标签 #{tagFilter}
                <button
                  type="button"
                  className="ml-2 text-[var(--accent-deep)]"
                  onClick={() => setTagFilter(null)}
                >
                  清除
                </button>
              </p>
            )}

            {weekSummary && (
              <div className="rounded-lg border border-[var(--mint)]/30 bg-[var(--mint-soft)]/40 px-4 py-3 text-sm">
                <p className="text-xs text-[var(--mint)]">本周学习重点</p>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed">{weekSummary}</p>
                <button
                  type="button"
                  className="mt-2 text-xs text-[var(--ink-soft)]"
                  onClick={() => setWeekSummary("")}
                >
                  收起
                </button>
              </div>
            )}
          </section>

          {/* 内容区 */}
          {view === "calendar" ? (
            <KnowledgeCalendar
              year={calYear}
              month={calMonth}
              countsByDay={countsByDay}
              selectedDay={selectedDay}
              onSelectDay={(day) => setSelectedDay(day)}
              onMonthChange={(y, m) => {
                setCalYear(y);
                setCalMonth(m);
              }}
            />
          ) : filteredCards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm">
              {totalCards === 0 ? (
                <>
                  <p>还没有沉淀知识哦。</p>
                  <p className="mt-2 text-[var(--ink-soft)]">
                    去【每日作战室】完成复盘，或点「新建卡片」手动补一条。
                  </p>
                  <Link
                    href="/workspace/lines"
                    className="mt-4 inline-block text-[var(--accent-deep)]"
                  >
                    去今日学习 →
                  </Link>
                </>
              ) : (
                <p className="text-[var(--ink-soft)]">没有匹配的卡片，试试换个关键词或路线。</p>
              )}
            </div>
          ) : view === "map" ? (
            <MindMap cards={filteredCards} instances={instances} />
          ) : (
            <ul className="space-y-3">
              {dayDigests.map((d) => {
                const kinds = (
                  [
                    ["concept", d.byKind.concept.length],
                    ["practice", d.byKind.practice.length],
                    ["pitfall", d.byKind.pitfall.length],
                  ] as const
                ).filter(([, n]) => n > 0);
                return (
                  <li key={d.day}>
                    <button
                      type="button"
                      onClick={() => setSelectedDay(d.day)}
                      className="w-full border border-[var(--line)] bg-white/95 p-4 text-left shadow-sm transition hover:border-[var(--mint)] hover:bg-white"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">{d.label}</p>
                          <p className="mt-0.5 text-[11px] text-[var(--ink-soft)]">
                            {d.day}
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] text-[var(--accent-deep)]">
                          点开查看 →
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {kinds.map(([k, n]) => (
                          <span
                            key={k}
                            className={`px-2 py-0.5 text-[11px] ${KIND_TONE[k]}`}
                          >
                            {KIND_LABEL[k]}
                            {n > 1 ? ` · ${n}` : ""}
                          </span>
                        ))}
                      </div>
                      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[var(--ink-soft)]">
                        {d.preview}
                        {d.preview.length >= 48 ? "…" : ""}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {active && (
            <p className="text-xs text-[var(--ink-soft)]">
              当前优先身份在学「{active.goal}」（{identityLabel(active)}）
              {active.streak ? ` · 连学 ${active.streak} 天` : ""}。
            </p>
          )}
          </>
          )}
        </div>

      {/* 某日知识卡片弹层：三类分区 */}
      {selectedDay && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-center sm:p-6">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            aria-label="关闭"
            onClick={() => setSelectedDay(null)}
          />
          <div className="relative z-10 flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-2xl border border-[var(--line)] bg-[var(--sand)] shadow-lg sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-4 py-3">
              <div>
                <p className="text-xs text-[var(--mint)]">当日沉淀</p>
                <h3 className="display mt-1 text-lg font-bold">
                  {relativeDayLabel(selectedDay)}
                  <span className="ml-2 text-sm font-normal text-[var(--ink-soft)]">
                    {selectedDay}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                className="shrink-0 text-sm text-[var(--ink-soft)]"
                onClick={() => setSelectedDay(null)}
              >
                关闭
              </button>
            </div>

            <div className="flex gap-1 border-b border-[var(--line)] px-3 py-2">
              {(
                [
                  ["all", "全部"],
                  ["concept", KIND_LABEL.concept],
                  ["practice", KIND_LABEL.practice],
                  ["pitfall", KIND_LABEL.pitfall],
                ] as const
              ).map(([id, label]) => {
                const n =
                  id === "all"
                    ? dayCards.length
                    : dayByKind[id].length;
                if (id !== "all" && n === 0) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDayKindTab(id)}
                    className={`rounded-full px-2.5 py-1 text-xs ${
                      dayKindTab === id
                        ? "bg-[var(--ink)] text-[var(--sand)]"
                        : "bg-[var(--bg-deep)] text-[var(--ink-soft)]"
                    }`}
                  >
                    {label}
                    {n ? ` · ${n}` : ""}
                  </button>
                );
              })}
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {dayCards.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--line)] bg-[var(--surface)] p-6 text-center text-sm text-[var(--ink-soft)]">
                  <p>这一天还没有记录。</p>
                  <Link
                    href="/workspace/lines"
                    className="mt-3 inline-block text-[var(--accent-deep)]"
                    onClick={() => setSelectedDay(null)}
                  >
                    去每日作战室复盘 →
                  </Link>
                </div>
              ) : (
                (
                  [
                    "concept",
                    "practice",
                    "pitfall",
                  ] as KnowledgeKind[]
                )
                  .filter(
                    (k) =>
                      dayByKind[k].length > 0 &&
                      (dayKindTab === "all" || dayKindTab === k)
                  )
                  .map((k) => (
                    <section key={k}>
                      <p className={`inline-block px-2 py-0.5 text-xs ${KIND_TONE[k]}`}>
                        {KIND_LABEL[k]}
                      </p>
                      <div className="mt-2 space-y-3">
                        {dayByKind[k].map((c) => {
                          const open = !!expanded[c.id];
                          const disp = resolveCardDisplay(c.title, c.body);
                          const preview = disp.body.replace(/^```\n?|\n?```$/g, "");
                          const long =
                            preview.length > 160 ||
                            preview.split("\n").length > 4;
                          const shown = open
                            ? preview
                            : preview
                                .split("\n")
                                .slice(0, 5)
                                .join("\n")
                                .slice(0, 280);
                          return (
                            <article
                              key={c.id}
                              className="border border-[var(--line)] bg-[var(--surface)] px-3 py-3"
                            >
                              {disp.showTitle && (
                                <p className="mb-1 text-xs text-[var(--ink-soft)]">
                                  {disp.title}
                                </p>
                              )}
                              {k === "practice" ? (
                                <pre className="overflow-x-auto whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink)]">
                                  {shown}
                                  {!open && long ? "…" : ""}
                                </pre>
                              ) : (
                                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                                  {highlightBody(shown)}
                                  {!open && long ? "…" : ""}
                                </p>
                              )}
                              {long && (
                                <button
                                  type="button"
                                  className="mt-1 text-xs text-[var(--accent-deep)]"
                                  onClick={() =>
                                    setExpanded((e) => ({
                                      ...e,
                                      [c.id]: !open,
                                    }))
                                  }
                                >
                                  {open ? "收起" : "展开"}
                                </button>
                              )}
                              <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--ink-soft)]">
                                <button type="button" onClick={() => openEdit(c)}>
                                  编辑
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchCard(c.id, { portfolio: !c.portfolio })
                                  }
                                  className={
                                    c.portfolio ? "text-[var(--mint)]" : undefined
                                  }
                                >
                                  {c.portfolio ? "★ 作品集" : "标为作品集"}
                                </button>
                                {c.outdated && (
                                  <button
                                    type="button"
                                    className="text-[var(--warn)]"
                                    onClick={async () => {
                                      const ev = socialEvents.find(
                                        (e) => e.id === c.eventId
                                      );
                                      const res = await callLocalAi<{
                                        text?: string;
                                      }>("rewrite_outdated", {
                                        title: c.title,
                                        body: c.body,
                                        outdatedReason: c.outdatedReason,
                                        eventTitle: ev?.title,
                                        eventSummary: ev?.summary,
                                      });
                                      if (!res.ok || !res.text) {
                                        alert(res.error ?? "更新失败");
                                        return;
                                      }
                                      patchCard(c.id, {
                                        body: res.text.trim(),
                                        outdated: false,
                                        outdatedReason: undefined,
                                        title: c.title.startsWith("【已更新】")
                                          ? c.title
                                          : `【已更新】${c.title}`,
                                      });
                                    }}
                                  >
                                    AI 对照更新
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const vaultId =
                                      vaults[0]?.id ?? createVault("我的知识库");
                                    const res = promoteCardToVault(
                                      c.id,
                                      vaultId,
                                      "打卡沉淀"
                                    );
                                    if (res.ok) setMainTab("vault");
                                    else alert(res.reason ?? "收入失败");
                                  }}
                                >
                                  收入自建库
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    patchCard(c.id, { archived: true })
                                  }
                                >
                                  归档
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 新建 */}
      {showNew && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setShowNew(false)}
        >
          <div
            className="w-full max-w-md border border-[var(--line)] bg-[var(--sand)] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="display text-xl font-bold">新建知识卡片</h3>
            <p className="mt-1 text-xs text-[var(--ink-soft)]">
              手动补充非每日打卡的内容，会记入当前优先身份的资产库。
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(KIND_LABEL) as KnowledgeKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setNewKind(k)}
                  className={`px-2.5 py-1 text-xs ${
                    newKind === k
                      ? "bg-[var(--mint-soft)] "
                      : "bg-[var(--bg-deep)]"
                  }`}
                >
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="标题"
              className="mt-3 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
            <textarea
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              rows={5}
              placeholder="写一点你想留下的干货…"
              className="mt-2 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
            {newErr && <p className="mt-2 text-sm text-[var(--danger)]">{newErr}</p>}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="bg-[var(--accent)] px-4 py-2 text-sm text-white"
                onClick={() => {
                  if (!active) return;
                  const career = getCareer(active.careerId);
                  const res = addManualCard({
                    instanceId: active.id,
                    title: newTitle,
                    body: newBody,
                    kind: newKind,
                    tags: [career?.name ?? "学习", KIND_LABEL[newKind], "手动补充"],
                  });
                  if (!res.ok) {
                    setNewErr(res.reason ?? "没写成功");
                    return;
                  }
                  setShowNew(false);
                  setNewTitle("");
                  setNewBody("");
                  setNewErr("");
                }}
              >
                存入知识库
              </button>
              <button
                type="button"
                className="px-3 py-2 text-sm"
                onClick={() => setShowNew(false)}
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑 */}
      {editCard && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setEditCard(null)}
        >
          <div
            className="w-full max-w-md border border-[var(--line)] bg-[var(--sand)] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="display text-xl font-bold">编辑卡片</h3>
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="mt-3 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
            <textarea
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
              rows={6}
              className="mt-2 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="bg-[var(--accent)] px-4 py-2 text-sm text-white"
                onClick={() => {
                  patchCard(editCard.id, {
                    title: editTitle.trim() || editCard.title,
                    body: editBody,
                  });
                  setEditCard(null);
                }}
              >
                保存
              </button>
              <button
                type="button"
                className="px-3 py-2 text-sm"
                onClick={() => setEditCard(null)}
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </WorkspaceFrame>
  );
}

function MindMap({
  cards,
  instances,
}: {
  cards: FlatCard[];
  instances: LifeInstance[];
}) {
  const w = 560;
  const h = 320;
  const cx = w / 2;
  const cy = h / 2;
  const hubs = instances.length
    ? instances
    : [{ id: "all", slot: "A" as const, goal: "全部" } as LifeInstance];

  return (
    <div className="overflow-x-auto border border-[var(--line)] bg-[var(--surface)] p-4">
      <p className="mb-2 text-xs text-[var(--ink-soft)]">
        简易关系图：中间是路线，周围是近期卡片（点击列表视图看全文）。
      </p>
      <svg viewBox={`0 0 ${w} ${h}`} className="mx-auto h-auto w-full max-w-xl">
        {hubs.map((inst, hi) => {
          const hx = hubs.length === 1 ? cx : cx + (hi === 0 ? -90 : 90);
          const hy = cy;
          const related = cards
            .filter((c) => !c.line || c.line.id === inst.id)
            .slice(0, 8);
          return (
            <g key={inst.id}>
              {related.map((c, i) => {
                const ang = (i / Math.max(1, related.length)) * Math.PI * 2 - Math.PI / 2;
                const r = 95 + (i % 3) * 18;
                const x = hx + Math.cos(ang) * r;
                const y = hy + Math.sin(ang) * r;
                return (
                  <g key={c.id}>
                    <line
                      x1={hx}
                      y1={hy}
                      x2={x}
                      y2={y}
                      stroke="var(--line)"
                      strokeWidth="1"
                    />
                    <circle cx={x} cy={y} r="5" fill="var(--mint)" />
                    <text
                      x={x}
                      y={y - 10}
                      textAnchor="middle"
                      fontSize="9"
                      fill="var(--ink-soft)"
                    >
                      {cleanTitle(c.title).slice(0, 8)}
                    </text>
                  </g>
                );
              })}
              <circle cx={hx} cy={hy} r="28" fill="var(--mint-soft)" stroke="var(--mint)" />
              <text
                x={hx}
                y={hy + 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="var(--ink)"
              >
                {identityLabel(inst)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
