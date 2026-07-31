"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp, getCareer } from "@/lib/store";
import { getMbtiMeta, compareLevel } from "@/lib/mbti";
import { getDailyRule } from "@/lib/rules";
import { TRACK_LABELS } from "@/lib/data";
import { WorkspaceFrame } from "@/components/WorkspaceFrame";
import { identityLabel } from "@/lib/identity";
import { buildCompareVerdict } from "@/lib/domain";

export default function ComparePage() {
  const { instances, topics } = useApp();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  if (!hydrated) return <p className="text-[var(--ink-soft)]">载入中…</p>;

  const level = compareLevel(instances);

  if (instances.length < 2) {
    return (
      <WorkspaceFrame
        title="身份对比"
        subtitle="先到「平行的你」再开一个身份，两条都坚持一段时间后，就能比较哪条更值得继续。"
      >
        <Link
          href="/workspace/lines"
          className="inline-block bg-[var(--ink)] px-5 py-2.5 text-sm text-[var(--sand)]"
        >
          去平行的你
        </Link>
      </WorkspaceFrame>
    );
  }

  const [a, b] = instances;
  const verdict = buildCompareVerdict(a, b);

  return (
    <WorkspaceFrame
      title="身份对比"
      subtitle="开了两个平行身份后，可以比较哪条更值得继续：看坚持天数、笔记数量和行业前景。"
    >
      <section className="mt-2 border border-[var(--line)] bg-[var(--surface)] p-6">
        <p className="eyebrow">
          本周结论
          {verdict.confidence === "low"
            ? " · 样本偏少"
            : verdict.confidence === "high"
              ? " · 差距较明显"
              : ""}
        </p>
        <p className="display mt-3 text-2xl leading-snug tracking-tight">
          {verdict.summary}
        </p>
        <p className="mt-3 text-[13px] leading-relaxed text-[var(--ink-soft)]">
          {verdict.reason}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4 text-[13px]">
          <Link href="/workspace/lines" className="btn-primary !px-4 !py-2">
            继续推进「{verdict.continueLabel}」
          </Link>
          <span className="text-[var(--ink-soft)]">
            「{verdict.pauseLabel}」建议收束为辅线
          </span>
        </div>
      </section>

      {level === "early" && (
        <p className="mt-4 text-sm text-[var(--warn)]">
          两个身份都还比较新。建议各坚持至少 7 天再认真对比；也可在「平行的你」里用演示加快天数试试。
        </p>
      )}

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] text-left text-[var(--ink-soft)]">
              <th className="py-3">维度</th>
              <th className="py-3">{identityLabel(a)}</th>
              <th className="py-3">{identityLabel(b)}</th>
            </tr>
          </thead>
          <tbody>
            <Row label="职业" a={getCareer(a.careerId)?.name ?? "-"} b={getCareer(b.careerId)?.name ?? "-"} />
            <Row
              label="赛道"
              a={getCareer(a.careerId) ? TRACK_LABELS[getCareer(a.careerId)!.track] : "-"}
              b={getCareer(b.careerId) ? TRACK_LABELS[getCareer(b.careerId)!.track] : "-"}
            />
            <Row
              label="MBTI 玩法"
              a={`${a.mbtiCode} · ${getDailyRule(a.mbtiCode).title}`}
              b={`${b.mbtiCode} · ${getDailyRule(b.mbtiCode).title}`}
            />
            <Row label="效率" a={`×${a.learningEfficiency.toFixed(2)}`} b={`×${b.learningEfficiency.toFixed(2)}`} />
            <Row label="学习天数" a={`${a.studyDays}`} b={`${b.studyDays}`} />
            <Row label="有效知识卡" a={`${a.cardCount}`} b={`${b.cardCount}`} highlight />
            <Row label="进度" a={`${a.progress.toFixed(0)}%`} b={`${b.progress.toFixed(0)}%`} />
            <Row label="社会价值" a={`${a.socialValue}`} b={`${b.socialValue}`} highlight />
            <Row
              label="知识库主题"
              a={topics.find((t) => t.id === a.topicId)?.title ?? "-"}
              b={topics.find((t) => t.id === b.topicId)?.title ?? "-"}
            />
          </tbody>
        </table>
      </div>

      {(level === "week" || level === "month") && (
        <div className="panel mt-6 p-5">
          <h2 className="display text-xl font-bold">
            {level === "month" ? "满月建议" : "七日观察"}
          </h2>
          <p className="mt-3 text-sm text-[var(--ink-soft)]">
            与上方「本周结论」一致：优先「{verdict.continueLabel}」，「{verdict.pauseLabel}」可降为辅线。真正带走的是知识库资产。
          </p>
          <div className="mt-4 flex gap-3 text-sm">
            <Link href="/workspace/knowledge" className="text-[var(--accent-deep)]">
              查看知识库资产
            </Link>
            <Link href="/workspace/lines" className="text-[var(--ink-soft)]">
              管理平行身份
            </Link>
          </div>
        </div>
      )}
    </WorkspaceFrame>
  );
}

function Row({
  label,
  a,
  b,
  highlight,
}: {
  label: string;
  a: string;
  b: string;
  highlight?: boolean;
}) {
  return (
    <tr className="border-b border-[var(--line)]">
      <td className="py-3 text-[var(--ink-soft)]">{label}</td>
      <td className={`py-3 pr-3 ${highlight ? "font-semibold text-[var(--mint)]" : ""}`}>{a}</td>
      <td className={`py-3 ${highlight ? "font-semibold text-[var(--mint)]" : ""}`}>{b}</td>
    </tr>
  );
}
