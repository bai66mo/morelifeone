"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp, getCareer } from "@/lib/store";
import { CAREER_SUGGESTED_GOAL } from "@/lib/data";
import { MBTI_META, getMbtiMeta, canOpenB } from "@/lib/mbti";
import type { MbtiCode } from "@/lib/types";
import { getDailyRule } from "@/lib/rules";
import { CareerPicker } from "@/components/CareerPicker";
import { DailyReviewPanel } from "@/components/DailyReviewPanel";
import { MilestoneChecklist } from "@/components/MilestoneChecklist";
import { IdentityTimeline } from "@/components/IdentityTimeline";
import { todayKey } from "@/lib/streak";

export default function LinesPage() {
  const router = useRouter();
  const {
    instances,
    vaults,
    activeId,
    setActive,
    createLineB,
    removeLineB,
    advanceDays,
    undoAdvanceDays,
    demoUndoStack,
    configureLine,
    mbtiResult,
    profile,
    refresh,
  } = useApp();
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pane, setPane] = useState<"review" | "params">("review");

  const [goal, setGoal] = useState("");
  const [milestone, setMilestone] = useState("30 天内完成第一阶段可验证成果");
  const [careerId, setCareerId] = useState("ai-product");
  const [mbtiCode, setMbtiCode] = useState<MbtiCode>(mbtiResult?.code ?? "ENFP");
  const [hours, setHours] = useState(profile.freeHours || 2);
  const [focus, setFocus] = useState(0.9);
  const [efficiency, setEfficiency] = useState(
    () => getMbtiMeta(mbtiResult?.code ?? "ENFP").efficiency
  );
  const [learnVaultId, setLearnVaultId] = useState<string>("");

  const [editGoal, setEditGoal] = useState("");
  const [editMilestone, setEditMilestone] = useState("");
  const [editCareer, setEditCareer] = useState("");
  const [editMbti, setEditMbti] = useState<MbtiCode>("ISTJ");
  const [editHours, setEditHours] = useState(2);
  const [editFocus, setEditFocus] = useState(0.9);
  const [editEfficiency, setEditEfficiency] = useState(1);
  const [editVaultId, setEditVaultId] = useState<string>("");

  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!hydrated || instances.length === 0) return;
    setSelectedId((prev) => {
      if (prev && instances.some((i) => i.id === prev)) return prev;
      return (
        instances.find((i) => i.id === activeId)?.id ??
        instances.find((i) => !i.todayDone)?.id ??
        instances[0].id
      );
    });
  }, [hydrated, instances, activeId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const openCreateModal = () => {
    const code = mbtiResult?.code ?? "ENFP";
    setMbtiCode(code);
    setEfficiency(getMbtiMeta(code).efficiency);
    setHours(profile.freeHours || 2);
    setFocus(0.9);
    setGoal("");
    setMilestone("30 天内完成第一阶段可验证成果");
    setCareerId("ai-product");
    setLearnVaultId("");
    setOpen(true);
  };

  const selectIdentity = (id: string) => {
    setSelectedId(id);
    setPane("review");
  };

  const startEdit = (id: string) => {
    const inst = instances.find((i) => i.id === id);
    if (!inst) return;
    setEditGoal(inst.goal);
    setEditMilestone(inst.milestone || "30 天内完成第一阶段可验证成果");
    setEditCareer(inst.careerId);
    setEditMbti(inst.mbtiCode);
    setEditHours(inst.dailyHours);
    setEditFocus(inst.focus);
    setEditEfficiency(inst.learningEfficiency);
    setEditVaultId(inst.learnFromVaultId ?? "");
    setPane("params");
  };

  if (!hydrated) return <p className="text-[var(--ink-soft)]">载入中…</p>;

  const canB = canOpenB(instances);
  const meta = getMbtiMeta(mbtiCode);
  const rule = getDailyRule(mbtiCode);
  const [effMin, effMax] = meta.efficiencyRange;
  const editMeta = getMbtiMeta(editMbti);
  const [editEffMin, editEffMax] = editMeta.efficiencyRange;

  const selected =
    instances.find((i) => i.id === selectedId) ?? instances[0] ?? null;
  const career = selected ? getCareer(selected.careerId) : undefined;
  const m = selected ? getMbtiMeta(selected.mbtiCode) : undefined;
  const careerName = career?.name ?? "探索者";
  const isPriority = selected?.id === activeId;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-[var(--line)] pb-3">
        <h1 className="display text-[1.5rem] leading-tight tracking-tight md:text-[1.75rem]">
          平行的你
        </h1>
        <p className="mt-1 text-[12px] text-[var(--ink-soft)]">
          左侧切换身份，右侧看目标与今日复盘 · {todayKey()}
        </p>
      </header>

      <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
        {/* 身份侧栏 */}
        <aside className="flex max-h-[40vh] shrink-0 flex-col gap-2 overflow-y-auto md:max-h-none md:h-full md:w-[220px]">
          <p className="eyebrow px-1">身份</p>
          {instances.map((inst) => {
            const c = getCareer(inst.careerId);
            const on = inst.id === selected?.id;
            return (
              <button
                key={inst.id}
                type="button"
                onClick={() => selectIdentity(inst.id)}
                className={`border px-3 py-3 text-left transition ${
                  on
                    ? "border-[var(--ink)] bg-[var(--surface)]"
                    : "border-[var(--line)] bg-transparent hover:bg-[var(--surface)]"
                }`}
              >
                <p className="text-[11px] text-[var(--ink-soft)]">
                  如果你是一个
                </p>
                <p
                  className={`mt-0.5 text-sm font-semibold leading-snug ${
                    on ? "text-[var(--accent-deep)]" : "text-[var(--ink)]"
                  }`}
                >
                  {c?.name ?? "未选职业"}
                </p>
                <p
                  className={`mt-2 text-[10px] ${
                    inst.todayDone
                      ? "text-[var(--mint)]"
                      : "text-amber-800"
                  }`}
                >
                  {inst.todayDone ? "今日已复盘" : "今日待复盘"}
                  {inst.id === activeId ? " · 优先" : ""}
                </p>
              </button>
            );
          })}

          {canB ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="border border-dashed border-[var(--line)] px-3 py-3 text-left text-sm text-[var(--ink-soft)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              + 开启另一身份
            </button>
          ) : (
            <p className="px-1 text-[11px] text-[var(--ink-soft)]">
              已达上限：两条平行人生
            </p>
          )}

          <Link
            href="/workspace/mbti"
            className="mt-auto px-1 pt-2 text-[11px] text-[var(--accent-deep)]"
          >
            学习风格（MBTI）→
          </Link>
        </aside>

        {/* 详情区 */}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border border-[var(--line)] bg-[var(--surface)]">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 md:p-6">
          {!selected || !m ? (
            <p className="text-sm text-[var(--ink-soft)]">还没有平行身份。</p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {isPriority && (
                      <span className="text-[11px] text-[var(--mint)]">优先跟进</span>
                    )}
                    <span
                      className={`px-2 py-0.5 text-[10px] ${
                        selected.todayDone
                          ? "bg-[var(--mint-soft)] text-[var(--mint)]"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {selected.todayDone ? "今日已复盘" : "今日未复盘"}
                    </span>
                  </div>
                  <h2 className="mt-2 text-xl leading-snug md:text-2xl">
                    <span className="font-normal text-[var(--ink-soft)]">
                      如果你是一个
                    </span>
                    <span className="ml-1 font-semibold text-[var(--accent-deep)] underline decoration-[var(--mint)] decoration-2 underline-offset-4">
                      {careerName}
                    </span>
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed">
                    <span className="text-[var(--ink-soft)]">当前目标 · </span>
                    {selected.goal}
                  </p>
                  <p className="mt-2 text-xs text-[var(--ink-soft)]">
                    {m.code} · 效率 ×{selected.learningEfficiency.toFixed(2)} · 卡{" "}
                    {selected.cardCount} · {selected.studyDays} 天 · 价值{" "}
                    {selected.socialValue}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-soft)]">
                    学习材料：
                    {selected.learnFromVaultId
                      ? vaults.find((v) => v.id === selected.learnFromVaultId)
                          ?.name ?? "自建知识库"
                      : "系统每日课题（默认）"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActive(selected.id)}
                    className={`px-3 py-1.5 text-xs ${
                      isPriority
                        ? "bg-[var(--ink)] text-[var(--sand)]"
                        : "border border-[var(--line)]"
                    }`}
                  >
                    {isPriority ? "当前优先" : "设为优先跟进"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = window.confirm(
                        "演示将把该身份天数、进度等向前推 7 天。\n可多次撤回：每点一次「撤回」撤销一层，最多保留最近 30 次。"
                      );
                      if (!ok) return;
                      advanceDays(selected.id, 7);
                    }}
                    className="border border-[var(--line)] px-3 py-1.5 text-xs"
                  >
                    演示 +7 天
                  </button>
                  {(() => {
                    const pending = (demoUndoStack ?? []).filter(
                      (e) => e.instanceId === selected.id
                    );
                    if (!pending.length) return null;
                    const last = pending[pending.length - 1];
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const res = undoAdvanceDays(selected.id);
                            if (!res.ok) window.alert(res.reason ?? "无法撤回");
                          }}
                          className="border border-[var(--warn)]/40 bg-amber-50 px-3 py-1.5 text-xs text-amber-900"
                        >
                          撤回演示（还可 {pending.length} 次 · 本次 -{last.days} 天）
                        </button>
                        {pending.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const ok = window.confirm(
                                `将连续撤回该身份全部 ${pending.length} 次演示，恢复到第一次演示之前？`
                              );
                              if (!ok) return;
                              for (let i = 0; i < pending.length; i++) {
                                undoAdvanceDays(selected.id);
                              }
                            }}
                            className="px-3 py-1.5 text-xs text-[var(--ink-soft)] underline"
                          >
                            全部撤回
                          </button>
                        )}
                      </>
                    );
                  })()}
                  {selected.slot === "B" && (
                    <button
                      type="button"
                      onClick={() => {
                        removeLineB();
                        setSelectedId(instances.find((i) => i.slot === "A")?.id ?? null);
                      }}
                      className="px-3 py-1.5 text-xs text-[var(--danger)]"
                    >
                      删除这个你
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-6 flex gap-6 border-b border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setPane("review")}
                  className={`border-b-2 pb-2.5 text-[13px] transition-colors ${
                    pane === "review"
                      ? "border-[var(--ink)] font-medium text-[var(--ink)]"
                      : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  }`}
                >
                  今日复盘
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(selected.id)}
                  className={`border-b-2 pb-2.5 text-[13px] transition-colors ${
                    pane === "params"
                      ? "border-[var(--ink)] font-medium text-[var(--ink)]"
                      : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  }`}
                >
                  调整参数
                </button>
              </div>

              <div className="mt-5">
                {pane === "review" ? (
                  <>
                    <DailyReviewPanel
                      key={selected.id}
                      instance={selected}
                      preferredMode={isPriority ? "full" : "light"}
                    />
                    <MilestoneChecklist instance={selected} />
                    <IdentityTimeline instance={selected} />
                  </>
                ) : (
                  <div>
                    <label className="block text-sm">
                      <span className="text-[var(--ink-soft)]">目标</span>
                      <input
                        value={editGoal}
                        onChange={(e) => setEditGoal(e.target.value)}
                        className="mt-1 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="mt-3 block text-sm">
                      <span className="text-[var(--ink-soft)]">阶段性目标</span>
                      <input
                        value={editMilestone}
                        onChange={(e) => setEditMilestone(e.target.value)}
                        className="mt-1 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                      />
                    </label>

                    <p className="mt-4 text-sm text-[var(--ink-soft)]">职业</p>
                    <div className="mt-2">
                      <CareerPicker
                        value={editCareer}
                        onSelect={(c) => {
                          setEditCareer(c.id);
                          const suggested = CAREER_SUGGESTED_GOAL[c.id];
                          if (
                            suggested &&
                            (!editGoal ||
                              editGoal === "设定你的发展目标" ||
                              Object.values(CAREER_SUGGESTED_GOAL).includes(
                                editGoal
                              ))
                          ) {
                            setEditGoal(suggested);
                          }
                        }}
                      />
                    </div>

                    <p className="mt-4 text-sm text-[var(--ink-soft)]">
                      学习风格（MBTI）
                    </p>
                    <div className="mt-2 grid max-h-36 grid-cols-4 gap-1 overflow-y-auto">
                      {MBTI_META.map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setEditMbti(item.code);
                            setEditEfficiency(item.efficiency);
                          }}
                          className={`p-1.5 text-xs ${
                            editMbti === item.code
                              ? "bg-[var(--mint-soft)] ring-1 ring-[var(--mint)]"
                              : "bg-[var(--bg-deep)]"
                          }`}
                        >
                          {item.code}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-[var(--ink-soft)]">
                      {editMeta.alias} · {editMeta.style}
                    </p>

                    <label className="mt-4 block text-sm">
                      学习效率 ×{editEfficiency.toFixed(2)}
                      <span className="ml-2 text-xs text-[var(--ink-soft)]">
                        建议区间 {editEffMin.toFixed(2)}–{editEffMax.toFixed(2)}
                      </span>
                      <input
                        type="range"
                        min={editEffMin}
                        max={editEffMax}
                        step={0.01}
                        value={editEfficiency}
                        onChange={(e) =>
                          setEditEfficiency(Number(e.target.value))
                        }
                        className="slider mt-2"
                      />
                    </label>

                    <label className="mt-4 block text-sm">
                      每日时长 {editHours}h
                      <input
                        type="range"
                        min={0.5}
                        max={6}
                        step={0.5}
                        value={editHours}
                        onChange={(e) => setEditHours(Number(e.target.value))}
                        className="slider mt-2"
                      />
                    </label>

                    <label className="mt-3 block text-sm">
                      专注度 ×{editFocus.toFixed(2)}
                      <input
                        type="range"
                        min={0.4}
                        max={1.2}
                        step={0.05}
                        value={editFocus}
                        onChange={(e) => setEditFocus(Number(e.target.value))}
                        className="slider mt-2"
                      />
                    </label>

                    <label className="mt-4 block text-sm">
                      <span className="text-[var(--ink-soft)]">今日学习材料来源</span>
                      <select
                        value={editVaultId}
                        onChange={(e) => setEditVaultId(e.target.value)}
                        className="mt-1 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                      >
                        <option value="">系统每日课题（默认）</option>
                        {vaults.map((v) => (
                          <option key={v.id} value={v.id}>
                            自建库：{v.name}（{v.notes.length} 篇）
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        configureLine(selected.id, {
                          goal: editGoal,
                          milestone: editMilestone,
                          careerId: editCareer,
                          mbtiCode: editMbti,
                          dailyHours: editHours,
                          focus: editFocus,
                          learningEfficiency: editEfficiency,
                          learnFromVaultId: editVaultId || null,
                        });
                        setPane("review");
                      }}
                      className="mt-4 bg-[var(--ink)] px-5 py-2.5 text-sm text-[var(--sand)]"
                    >
                      保存参数
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
          </div>
        </section>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-parallel-title"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[var(--line)] bg-[var(--sand)] p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="create-parallel-title"
                  className="display text-2xl font-bold"
                >
                  创建平行的你
                </h3>
                <p className="mt-1 text-sm text-[var(--ink-soft)]">
                  选好学习风格与效率，开启另一条平行人生。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-sm text-[var(--ink-soft)]"
                aria-label="关闭"
              >
                关闭
              </button>
            </div>

            <label className="mt-5 block text-sm">
              <span className="text-[var(--ink-soft)]">发展目标</span>
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="例如：学习 3D 建模并做出可展示作品"
                className="mt-1 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
                autoFocus
              />
            </label>
            <label className="mt-3 block text-sm">
              <span className="text-[var(--ink-soft)]">阶段性目标</span>
              <input
                value={milestone}
                onChange={(e) => setMilestone(e.target.value)}
                placeholder="例如：3 个月内完成可商用作品"
                className="mt-1 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
              />
            </label>

            <p className="mt-4 text-sm text-[var(--ink-soft)]">职业方向</p>
            <div className="mt-2">
              <CareerPicker
                value={careerId}
                onSelect={(c) => {
                  setCareerId(c.id);
                  const suggested = CAREER_SUGGESTED_GOAL[c.id];
                  if (suggested && !goal.trim()) setGoal(suggested);
                }}
              />
            </div>
            {careerId && (
              <p className="mt-2 text-sm">
                <span className="text-[var(--ink-soft)]">预览：如果你是一个</span>
                <span className="ml-1 font-semibold text-[var(--accent-deep)]">
                  {getCareer(careerId)?.name}
                </span>
              </p>
            )}

            <p className="mt-5 text-sm font-medium">学习风格</p>
            <div className="mt-2 grid max-h-36 grid-cols-4 gap-1 overflow-y-auto">
              {MBTI_META.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setMbtiCode(item.code);
                    setEfficiency(item.efficiency);
                  }}
                  className={`p-1.5 text-xs ${
                    mbtiCode === item.code
                      ? "bg-[var(--mint-soft)] ring-1 ring-[var(--mint)]"
                      : "bg-[var(--bg-deep)]"
                  }`}
                >
                  {item.code}
                </button>
              ))}
            </div>
            <div className="mt-2 bg-[var(--bg-deep)]/70 px-3 py-2 text-xs text-[var(--ink-soft)]">
              <p className="font-medium text-[var(--ink)]">
                {meta.alias} · {meta.blurb}
              </p>
              <p className="mt-1">
                {rule.title}：{rule.rule}
              </p>
            </div>

            <label className="mt-5 block text-sm">
              <span className="font-medium">学习效率</span>
              <span className="ml-2 text-[var(--ink)]">
                ×{efficiency.toFixed(2)}
              </span>
              <input
                type="range"
                min={effMin}
                max={effMax}
                step={0.01}
                value={Math.min(effMax, Math.max(effMin, efficiency))}
                onChange={(e) => setEfficiency(Number(e.target.value))}
                className="slider mt-2"
              />
            </label>

            <label className="mt-4 block text-sm">
              每日可投入时长 {hours}h
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="slider mt-2"
              />
            </label>

            <label className="mt-3 block text-sm">
              专注度 ×{focus.toFixed(2)}
              <input
                type="range"
                min={0.4}
                max={1.2}
                step={0.05}
                value={focus}
                onChange={(e) => setFocus(Number(e.target.value))}
                className="slider mt-2"
              />
            </label>

            <label className="mt-4 block text-sm">
              <span className="text-[var(--ink-soft)]">学习材料来源</span>
              <select
                value={learnVaultId}
                onChange={(e) => setLearnVaultId(e.target.value)}
                className="mt-1 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                <option value="">系统每日课题（默认）</option>
                {vaults.map((v) => (
                  <option key={v.id} value={v.id}>
                    自建库：{v.name}（{v.notes.length} 篇）
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!goal.trim() || !careerId}
                onClick={() => {
                  const id = createLineB({
                    goal,
                    milestone,
                    careerId,
                    mbtiCode,
                    dailyHours: hours,
                    focus,
                    learningEfficiency: efficiency,
                    learnFromVaultId: learnVaultId || null,
                  });
                  setOpen(false);
                  if (id) {
                    setSelectedId(id);
                    setPane("review");
                  }
                }}
                className="bg-[var(--ink)] px-5 py-2.5 text-sm text-[var(--sand)] disabled:opacity-40"
              >
                创建身份
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="border border-[var(--line)] px-4 py-2.5 text-sm"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
