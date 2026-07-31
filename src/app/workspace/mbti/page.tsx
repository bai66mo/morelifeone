"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  MBTI_QUESTIONS,
  scoreMbti,
  getMbtiMeta,
  type MbtiAnswer,
} from "@/lib/mbti";
import { useApp } from "@/lib/store";
import { WorkspaceFrame } from "@/components/WorkspaceFrame";

const WEIGHTS: { value: 1 | 2 | 3; label: string }[] = [
  { value: 1, label: "比较符合" },
  { value: 2, label: "符合" },
  { value: 3, label: "非常符合" },
];

export default function MbtiTestPage() {
  const { saveMbtiResult, mbtiResult } = useApp();
  const [answers, setAnswers] = useState<Record<string, MbtiAnswer>>({});
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<"a" | "b" | null>(null);
  const [weight, setWeight] = useState<1 | 2 | 3>(2);
  const [dir, setDir] = useState<1 | -1>(1);
  const [done, setDone] = useState(false);

  const total = MBTI_QUESTIONS.length;
  const q = MBTI_QUESTIONS[step];
  const progress = Math.round(((Object.keys(answers).length) / total) * 100);
  const finished = Object.keys(answers).length === total;
  const isLast = step >= total - 1;

  const result = useMemo(
    () => (finished ? scoreMbti(answers) : null),
    [answers, finished]
  );

  const display = done && mbtiResult ? mbtiResult : null;
  const meta = display
    ? getMbtiMeta(display.code)
    : result
      ? getMbtiMeta(result.code)
      : null;
  const lean = result?.lean;

  const commitAndNext = (side: "a" | "b", w: 1 | 2 | 3) => {
    if (!q) return;
    const nextAnswers = { ...answers, [q.id]: { side, weight: w } };
    setAnswers(nextAnswers);
    setDir(1);
    if (step < total - 1) {
      setStep((s) => s + 1);
      const nextQ = MBTI_QUESTIONS[step + 1];
      const prev = nextAnswers[nextQ.id];
      setPicked(prev?.side ?? null);
      setWeight(prev?.weight ?? 2);
    } else {
      setPicked(side);
      setWeight(w);
    }
  };

  const goPrev = () => {
    if (step <= 0) return;
    setDir(-1);
    const prevStep = step - 1;
    setStep(prevStep);
    const prev = answers[MBTI_QUESTIONS[prevStep].id];
    setPicked(prev?.side ?? null);
    setWeight(prev?.weight ?? 2);
  };

  const submit = () => {
    if (!result) return;
    saveMbtiResult({
      code: result.code,
      testedAt: new Date().toISOString(),
      scores: result.scores,
    });
    setDone(true);
  };

  const restart = () => {
    setDone(false);
    setAnswers({});
    setStep(0);
    setPicked(null);
    setWeight(2);
    setDir(1);
  };

  if (display && meta) {
    const s = display.scores;
    const pct = (x: number, y: number) =>
      x + y === 0 ? 50 : Math.round((x / (x + y)) * 100);
    const bars = [
      { left: "E", right: "I", lp: pct(s.E, s.I) },
      { left: "S", right: "N", lp: pct(s.S, s.N) },
      { left: "T", right: "F", lp: pct(s.T, s.F) },
      { left: "J", right: "P", lp: pct(s.J, s.P) },
    ];
    return (
      <WorkspaceFrame title="你的学习人格" subtitle="学习风格解析完成">
        <div className="panel p-6">
          <h2 className="display text-4xl font-bold">
            {display.code} · {meta.alias}
          </h2>
          <p className="mt-3 text-sm text-[var(--ink-soft)]">{meta.blurb}</p>
          <p className="mt-2 text-sm">更适合的学法：{meta.style}</p>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            建议学习效率 ×{meta.efficiency.toFixed(2)}（区间{" "}
            {meta.efficiencyRange[0]}–{meta.efficiencyRange[1]}）
          </p>

          <div className="mt-6 space-y-3">
            <p className="text-xs text-[var(--ink-soft)]">倾向强度（越偏，AI 陪伴风格会越鲜明）</p>
            {bars.map((b) => (
              <div key={b.left} className="text-xs">
                <div className="mb-1 flex justify-between text-[var(--ink-soft)]">
                  <span>
                    {b.left} {b.lp}%
                  </span>
                  <span>
                    {100 - b.lp}% {b.right}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-deep)]">
                  <div
                    className="h-full rounded-full bg-[var(--mint)]"
                    style={{ width: `${b.lp}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/workspace/lines"
              className="bg-[var(--accent)] px-6 py-3 text-sm font-medium text-white"
            >
              用此风格去调「平行的你」
            </Link>
            <button
              type="button"
              onClick={restart}
              className="border border-[var(--line)] px-5 py-3 text-sm"
            >
              重新测一次
            </button>
          </div>
        </div>
      </WorkspaceFrame>
    );
  }

  return (
    <WorkspaceFrame
      title="解析你的学习基因"
      subtitle="一次只问一件事。选更像你的那一侧，并告诉我有多像——这会决定 AI 以后怎么陪你学。"
    >
      {mbtiResult && (
        <p className="mb-4 text-xs text-[var(--ink-soft)]">
          上次：{mbtiResult.code} · {getMbtiMeta(mbtiResult.code).alias}
          ，可重新作答覆盖
        </p>
      )}

      {/* 进度 */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-xs text-[var(--ink-soft)]">
          <span>正在解析你的学习基因… {progress}%</span>
          <span>
            {step + 1} / {total}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-deep)]">
          <motion.div
            className="h-full rounded-full bg-[var(--mint)]"
            animate={{ width: `${Math.max(4, ((step + (picked ? 0.5 : 0)) / total) * 100)}%` }}
            transition={{ duration: 0.35 }}
          />
        </div>
      </div>

      {/* 沉浸卡片区 */}
      <div className="relative min-h-[420px]">
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl bg-[var(--mint-soft)]/25 blur-2xl"
          aria-hidden
        />
        <AnimatePresence mode="wait" custom={dir}>
          {q && (
            <motion.div
              key={q.id}
              custom={dir}
              initial={{ opacity: 0, x: dir * 48 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -48 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="relative mx-auto max-w-xl rounded-2xl border border-[var(--line)] bg-white/95 p-5 shadow-sm md:p-7"
            >
              <p className="text-xs font-medium tracking-wide text-[var(--mint)]">
                Q{step + 1}
              </p>
              <h2 className="display mt-3 text-xl font-bold leading-snug md:text-2xl">
                {q.text}
              </h2>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {(["a", "b"] as const).map((side) => {
                  const opt = q[side];
                  const active = picked === side;
                  return (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setPicked(side)}
                      className={`rounded-xl border px-4 py-5 text-left transition ${
                        active
                          ? "border-[var(--mint)] bg-[var(--mint-soft)]/80 ring-2 ring-[var(--mint)]/30"
                          : "border-[var(--line)] bg-[var(--bg)]/60 hover:bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-lg text-lg font-bold ${
                          active
                            ? "bg-[var(--mint)] text-white"
                            : "bg-white text-[var(--mint)]"
                        }`}
                      >
                        {opt.icon}
                      </span>
                      <span className="mt-3 block text-base font-semibold">
                        {opt.label}
                      </span>
                      <span className="mt-1.5 block text-xs leading-relaxed text-[var(--ink-soft)]">
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                className={`mt-6 transition ${
                  picked ? "opacity-100" : "pointer-events-none opacity-40"
                }`}
              >
                <p className="text-xs text-[var(--ink-soft)]">有多符合你？</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {WEIGHTS.map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      disabled={!picked}
                      onClick={() => setWeight(w.value)}
                      className={`px-3 py-1.5 text-xs ${
                        weight === w.value && picked
                          ? "bg-[var(--ink)] text-[var(--sand)]"
                          : "bg-[var(--bg-deep)]"
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={1}
                  disabled={!picked}
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value) as 1 | 2 | 3)}
                  className="slider mt-3"
                  aria-label="符合程度"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 底部操作 */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={goPrev}
          disabled={step === 0}
          className="border border-[var(--line)] px-4 py-2.5 text-sm disabled:opacity-30"
        >
          上一题
        </button>

        {!isLast || !finished ? (
          <button
            type="button"
            disabled={!picked}
            onClick={() => {
              if (!picked) return;
              commitAndNext(picked, weight);
            }}
            className="bg-[var(--accent)] px-6 py-2.5 text-sm font-medium text-white disabled:opacity-35"
          >
            {isLast ? "确认最后一题" : "下一题"}
          </button>
        ) : null}

        <button
          type="button"
          disabled={!finished}
          onClick={submit}
          className={`ml-auto px-6 py-3 text-sm font-medium text-white transition ${
            finished
              ? "bg-[var(--accent)] pulse-soft shadow-sm"
              : "bg-[var(--ink)]/25"
          } disabled:cursor-not-allowed`}
        >
          生成我的学习人格
        </button>
      </div>

      {finished && lean && meta && (
        <p className="mt-3 text-xs text-[var(--ink-soft)]">
          已全部答完。预览倾向：{result?.code} · {meta.alias}
          （E{lean.E}% / I{lean.I}%）
        </p>
      )}
    </WorkspaceFrame>
  );
}
