"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApp, getCareer } from "@/lib/store";
import { tagsForCareer } from "@/lib/data";
import { getDailyRule, todayLesson } from "@/lib/rules";
import { noteForStudyDay, renderWikiPreview } from "@/lib/vault";
import { displayStreak, todayKey } from "@/lib/streak";
import { callLocalAi } from "@/lib/ai-client";
import type { KnowledgeKind, LifeInstance } from "@/lib/types";

type Mode = "full" | "light";

function StarRow({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 text-xs text-[var(--ink-soft)]">{label}</span>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`h-7 w-7 text-xs ${
              n <= value
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--bg-deep)] text-[var(--ink-soft)]"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

function plainFocus(prompt: string, goal: string) {
  if (prompt.includes("清单") || prompt.includes("三步")) {
    return "写清今日三步再动手";
  }
  if (prompt.includes("KPI") || prompt.includes("验收")) {
    return "锁定一个可验收结果";
  }
  if (prompt.includes("实验") || prompt.includes("实战")) {
    return "先做一个最小实验";
  }
  if (prompt.includes("步骤") || prompt.includes("操作")) {
    return "完成一小步可复现的实操";
  }
  return goal
    ? `推进「${goal.slice(0, 18)}${goal.length > 18 ? "…" : ""}」`
    : "推进一小块，能复盘出收获";
}

export function DailyReviewPanel({
  instance,
  preferredMode = "full",
}: {
  instance: LifeInstance;
  preferredMode?: Mode;
}) {
  const { completeToday, vaults } = useApp();
  const career = getCareer(instance.careerId);
  const tagPool = useMemo(
    () => tagsForCareer(instance.careerId, career?.track),
    [instance.careerId, career?.track]
  );
  const rule = getDailyRule(instance.mbtiCode);
  const [mode, setMode] = useState<Mode>(preferredMode);
  const [tags, setTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState("");
  const [insight, setInsight] = useState("");
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState("");
  const [solution, setSolution] = useState("");
  const [mastery, setMastery] = useState(3);
  const [focusScore, setFocusScore] = useState(4);
  const [err, setErr] = useState("");
  const [aiReview, setAiReview] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [lessonAck, setLessonAck] = useState(false);
  const [lessonNote, setLessonNote] = useState("");

  const pendingLesson = instance.nextLessonPrompt?.trim() || "";

  useEffect(() => {
    setMode(preferredMode);
    setInsight("");
    setCode("");
    setProblem("");
    setSolution("");
    setTags([]);
    setErr("");
    setAiReview("");
    setJustSaved(false);
    setLessonAck(false);
    setLessonNote("");
  }, [instance.id, instance.todayDone, preferredMode, pendingLesson, instance.careerId]);

  const boundVault = useMemo(
    () =>
      instance.learnFromVaultId
        ? vaults.find((v) => v.id === instance.learnFromVaultId)
        : undefined,
    [instance.learnFromVaultId, vaults]
  );
  const vaultNote = useMemo(
    () =>
      boundVault ? noteForStudyDay(boundVault, instance.studyDays ?? 0) : null,
    [boundVault, instance.studyDays]
  );
  const systemLesson = useMemo(
    () => todayLesson(instance.goal, instance.studyDays),
    [instance.goal, instance.studyDays]
  );
  const todayFocus = pendingLesson
    ? `完成课题：${pendingLesson.slice(0, 48)}${pendingLesson.length > 48 ? "…" : ""}`
    : vaultNote
      ? `读笔记「${vaultNote.title}」并写下收获`
      : plainFocus(systemLesson.prompt, instance.goal);

  const streakShown = displayStreak(
    instance.lastCardDate,
    instance.streak ?? 0
  );

  const needsSetup =
    !instance.careerId ||
    !instance.goal ||
    instance.goal === "设定你的发展目标";

  const toggleTag = (t: string) => {
    setTags((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
    );
  };

  const buildNotes = () => {
    const notes: {
      title?: string;
      body: string;
      kind: KnowledgeKind;
      tags?: string[];
    }[] = [];
    const baseTags = [
      ...(career?.name ? [career.name] : []),
      ...tags,
      `掌握${mastery}星`,
      `专注${focusScore}星`,
      mode === "light" ? "轻量打卡" : "完整复盘",
      ...(vaultNote ? ["自建库材料"] : []),
      ...(pendingLesson ? ["课题回应"] : []),
    ];

    if (pendingLesson && lessonNote.trim()) {
      notes.push({
        kind: "practice",
        title: "课题回应",
        body: `课题：${pendingLesson}\n\n回应：${lessonNote.trim()}`,
        tags: [...baseTags, "课题回应"],
      });
    }

    if (insight.trim()) {
      const vaultPrefix = vaultNote
        ? `【今日材料 · ${vaultNote.title}】\n`
        : "";
      notes.push({
        kind:
          mode === "light" && instance.mbtiCode === "ESTP"
            ? "practice"
            : "concept",
        title: mode === "light" ? "轻量打卡" : "核心收获",
        body: vaultPrefix + insight.trim(),
        tags: [...baseTags, mode === "light" ? "轻量打卡" : "核心收获"],
      });
    }
    if (mode === "full" && code.trim()) {
      notes.push({
        kind: "practice",
        title: `实操记录 · ${instance.goal.slice(0, 12)}`,
        body: "```\n" + code.trim() + "\n```",
        tags: [...baseTags, "代码/实操"],
      });
    }
    if (mode === "full" && (problem.trim() || solution.trim())) {
      notes.push({
        kind: "pitfall",
        title: "今日踩坑",
        body: [
          problem.trim() ? `问题：${problem.trim()}` : "",
          solution.trim() ? `解决：${solution.trim()}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
        tags: [...baseTags, "踩坑"],
      });
    }
    return notes;
  };

  const save = () => {
    if (pendingLesson && !lessonAck) {
      setErr("请先勾选「已回应昨日/趋势课题」");
      return;
    }
    const notes = buildNotes();
    const res = completeToday({
      instanceId: instance.id,
      notes,
      lessonAcknowledged: !pendingLesson || lessonAck,
    });
    if (!res.ok) {
      setErr(res.reason ?? "至少写一条核心收获");
      return;
    }
    setErr("");
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2200);
  };

  if (needsSetup) {
    return (
      <div className="rounded-lg border border-[var(--accent)]/30 bg-orange-50/60 px-3 py-3 text-sm">
        先在上方定好目标与职业，再开始今日学习。
      </div>
    );
  }

  if (instance.todayDone) {
    return (
      <div className="rounded-lg border border-[var(--mint)]/40 bg-[var(--mint-soft)]/40 px-3 py-3 text-sm">
        {justSaved && (
          <p className="mb-2 font-medium text-[var(--ok)]">
            已入库 · 连学 {streakShown || 1} 天
          </p>
        )}
        <p className="text-[var(--ok)]">今日已复盘</p>
        <p className="mt-1 text-xs text-[var(--ink-soft)]">
          聚焦过：{todayFocus}
        </p>
        <Link
          href="/workspace/knowledge"
          className="mt-2 inline-block text-xs text-[var(--accent-deep)]"
        >
          在知识库查看 →
        </Link>
        {aiReview && (
          <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--ink-soft)]">
            {aiReview}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 border border-[var(--line)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="eyebrow">今日作战 · {todayKey()}</p>
          <p className="mt-2 text-[15px] font-medium leading-snug">{todayFocus}</p>
          <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
            {rule.title}：{rule.gate}
          </p>
        </div>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setMode("light")}
            className={`border-b-2 px-0.5 pb-1 text-[12px] transition-colors ${
              mode === "light"
                ? "border-[var(--ink)] text-[var(--ink)]"
                : "border-transparent text-[var(--ink-soft)]"
            }`}
          >
            轻量
          </button>
          <button
            type="button"
            onClick={() => setMode("full")}
            className={`border-b-2 px-0.5 pb-1 text-[12px] transition-colors ${
              mode === "full"
                ? "border-[var(--ink)] text-[var(--ink)]"
                : "border-transparent text-[var(--ink-soft)]"
            }`}
          >
            完整
          </button>
        </div>
      </div>

      {pendingLesson && (
        <div className="space-y-2 rounded border border-[var(--warn)]/40 bg-amber-50/70 px-2.5 py-2">
          <p className="text-xs font-medium text-[var(--warn)]">
            待回应课题（保存前必确认）
          </p>
          <p className="text-sm leading-snug">{pendingLesson}</p>
          <textarea
            value={lessonNote}
            onChange={(e) => setLessonNote(e.target.value)}
            rows={2}
            placeholder="用一两句话写下你怎么回应的（建议填写）"
            className="w-full border border-[var(--line)] bg-white px-2 py-1.5 text-xs"
          />
          <label className="flex items-start gap-2 text-xs">
            <input
              type="checkbox"
              checked={lessonAck}
              onChange={(e) => setLessonAck(e.target.checked)}
              className="mt-0.5"
            />
            <span>我已回应上述课题（勾选后才能保存今日复盘）</span>
          </label>
        </div>
      )}

      {boundVault ? (
        <div className="rounded border border-[var(--mint)]/30 bg-[var(--surface)] px-2.5 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[var(--mint)]">
              今日材料 · 自建库「{boundVault.name}」
            </p>
            <Link
              href="/workspace/knowledge"
              className="text-[10px] text-[var(--accent-deep)]"
            >
              打开库 →
            </Link>
          </div>
          {vaultNote ? (
            <div className="mt-1 max-h-28 overflow-y-auto text-xs text-[var(--ink-soft)]">
              <p className="font-medium text-[var(--ink)]">{vaultNote.title}</p>
              <p className="mt-0.5">
                {renderWikiPreview(vaultNote.body).slice(0, 220)}
                {vaultNote.body.length > 220 ? "…" : ""}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-[var(--ink-soft)]">
              库已绑定，但暂无对应学习天数的笔记。可先在知识库补一条，或直接写收获。
            </p>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-[var(--ink-soft)]">
          未绑定自建库。可在「调整参数」里绑定，让每日复盘带上对应材料。
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {tagPool.slice(0, mode === "light" ? 6 : tagPool.length).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => toggleTag(t)}
            className={`px-2 py-0.5 text-[10px] ${
              tags.includes(t)
                ? "bg-[var(--mint-soft)] "
                : "bg-[var(--surface)]"
            }`}
          >
            #{t}
          </button>
        ))}
        {tags
          .filter(
            (t) =>
              !tagPool.slice(0, mode === "light" ? 6 : tagPool.length).includes(t)
          )
          .map((t) => (
            <button
              key={`custom-${t}`}
              type="button"
              onClick={() => toggleTag(t)}
              className="bg-[var(--mint-soft)] px-2 py-0.5 text-[10px]"
            >
              #{t}
            </button>
          ))}
      </div>
      <div className="flex gap-2">
        <input
          value={customTag}
          onChange={(e) => setCustomTag(e.target.value)}
          placeholder="自定义标签，回车或点添加"
          className="flex-1 border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs"
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const t = customTag.trim().replace(/^#/, "");
            if (t && !tags.includes(t)) setTags((p) => [...p, t]);
            setCustomTag("");
          }}
        />
        <button
          type="button"
          className="shrink-0 text-xs text-[var(--accent-deep)]"
          onClick={() => {
            const t = customTag.trim().replace(/^#/, "");
            if (t && !tags.includes(t)) setTags((p) => [...p, t]);
            setCustomTag("");
          }}
        >
          添加
        </button>
      </div>

      <label className="block text-xs text-[var(--ink-soft)]">
        核心收获（必填）
        <input
          value={insight}
          onChange={(e) => setInsight(e.target.value)}
          placeholder={
            vaultNote
              ? `读完「${vaultNote.title}」后，我搞懂了……`
              : "今天搞懂了……"
          }
          className="mt-1 w-full border border-[var(--line)] bg-white px-3 py-2 text-sm"
        />
      </label>

      {mode === "full" && (
        <>
          <label className="block text-xs text-[var(--ink-soft)]">
            实操 / 代码（选填）
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={4}
              spellCheck={false}
              placeholder="贴代码或操作步骤…"
              className="mt-1 w-full border border-[var(--line)] bg-[#14201c] px-3 py-2 font-mono text-xs text-[#c8e6d5]"
            />
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs text-[var(--ink-soft)]">
              踩坑
              <input
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                placeholder="卡在哪里？"
                className="mt-1 w-full border border-[var(--line)] bg-white px-2 py-1.5 text-sm"
              />
            </label>
            <label className="block text-xs text-[var(--ink-soft)]">
              解决
              <input
                value={solution}
                onChange={(e) => setSolution(e.target.value)}
                placeholder="怎么绕过去的？"
                className="mt-1 w-full border border-[var(--line)] bg-white px-2 py-1.5 text-sm"
              />
            </label>
          </div>
          <div className="space-y-2">
            <StarRow label="掌握" value={mastery} onChange={setMastery} />
            <StarRow label="专注" value={focusScore} onChange={setFocusScore} />
          </div>
        </>
      )}

      {err && <p className="text-xs text-[var(--danger)]">{err}</p>}

      <div className="flex flex-wrap gap-2">
        {mode === "full" && (
          <button
            type="button"
            disabled={aiBusy || !insight.trim()}
            onClick={async () => {
              setAiBusy(true);
              setErr("");
              const res = await callLocalAi<{ text?: string }>("daily_review", {
                goal: instance.goal,
                career: career?.name,
                focus: todayFocus,
                insight,
                tags: tags.map((t) => `#${t}`).join(" "),
                code: code.slice(0, 800),
                problem,
                solution,
                mastery,
                focusScore,
                vaultMaterial: vaultNote
                  ? `${vaultNote.title}\n${vaultNote.body.slice(0, 300)}`
                  : "",
                lesson: pendingLesson,
              });
              setAiBusy(false);
              if (!res.ok) {
                setErr(res.error ?? "AI 暂时点评不了");
                return;
              }
              setAiReview(res.text || "今天推进不错，明天继续一小步。");
            }}
            className="border border-[var(--line)] bg-white px-3 py-2 text-xs disabled:opacity-40"
          >
            {aiBusy ? "点评中…" : "AI 点评"}
          </button>
        )}
        <button
          type="button"
          disabled={!insight.trim() || (!!pendingLesson && !lessonAck)}
          onClick={save}
          className="mt-2 bg-[var(--ink)] px-4 py-2 text-xs text-[var(--sand)] disabled:opacity-40"
        >
          {mode === "light" ? "轻量打卡入库" : "保存今日进度"}
        </button>
      </div>

      {aiReview && (
        <p className="rounded bg-[var(--surface)] px-2 py-2 text-xs leading-relaxed text-[var(--ink-soft)]">
          {aiReview}
        </p>
      )}
    </div>
  );
}
