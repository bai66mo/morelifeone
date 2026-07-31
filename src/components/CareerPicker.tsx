"use client";

import { useMemo, useState } from "react";
import { CAREERS, CAREER_SUGGESTED_GOAL, TRACK_LABELS } from "@/lib/data";
import type { Career } from "@/lib/types";

type TrackFilter = "all" | Career["track"];

const FILTERS: { id: TrackFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "design", label: "设计" },
  { id: "ai", label: "AI" },
  { id: "media", label: "内容" },
  { id: "commerce", label: "电商" },
  { id: "tech", label: "技术" },
];

function normalize(s: string) {
  return s.toLowerCase().replace(/[\s/_·\-]+/g, "");
}

function matchesCareer(c: Career, raw: string) {
  const q = normalize(raw);
  if (!q) return true;
  const hay = normalize(
    [c.name, c.tagline, TRACK_LABELS[c.track], ...(c.aliases ?? [])].join(" ")
  );
  if (hay.includes(q)) return true;
  // 允许分词：用户搜「agent应用」也能命中含 agent 与 应用 的条目
  const parts = raw
    .toLowerCase()
    .split(/[\s/_·\-]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  if (parts.length <= 1) return false;
  return parts.every((p) => hay.includes(normalize(p)));
}

export function CareerPicker({
  value,
  onSelect,
}: {
  value?: string;
  onSelect: (career: Career) => void;
}) {
  const [track, setTrack] = useState<TrackFilter>("all");
  const [q, setQ] = useState("");

  const list = useMemo(() => {
    return CAREERS.filter((c) => {
      if (track !== "all" && c.track !== track) return false;
      return matchesCareer(c, q);
    });
  }, [track, q]);

  return (
    <div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="搜索职业，如：Agent、前端、小红书…"
        className="w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm outline-none"
      />
      <div className="mt-3 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setTrack(f.id)}
            className={`px-2.5 py-1 text-xs ${
              track === f.id
                ? "bg-[var(--ink)] text-[var(--sand)]"
                : "bg-[var(--bg-deep)] text-[var(--ink-soft)]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-[var(--ink-soft)]">
        共 {list.length} 个职业
        {track !== "all" ? ` · ${TRACK_LABELS[track]}` : ""}
        {!q.trim() ? ` · 库内 ${CAREERS.length}` : ""}
      </p>
      <div className="mt-3 grid max-h-[420px] gap-2 overflow-y-auto sm:grid-cols-2">
        {list.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onSelect(c)}
            className={`p-3 text-left text-sm ${
              value === c.id
                ? "bg-[var(--mint-soft)] ring-1 ring-[var(--mint)]"
                : "bg-[var(--bg-deep)] hover:bg-white"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="font-medium">{c.name}</span>
              {c.rising && (
                <span className="shrink-0 text-[10px] text-[var(--mint)]">上升</span>
              )}
            </div>
            <span className="mt-1 block text-xs text-[var(--ink-soft)]">
              {TRACK_LABELS[c.track]} · {c.tagline}
            </span>
            {CAREER_SUGGESTED_GOAL[c.id] && (
              <span className="mt-1 block text-xs text-[var(--mint)]">
                建议：{CAREER_SUGGESTED_GOAL[c.id]}
              </span>
            )}
          </button>
        ))}
        {list.length === 0 && (
          <p className="sm:col-span-2 text-sm text-[var(--ink-soft)]">
            没有匹配职业，换个关键词试试（如 Agent、RAG、小红书）。
          </p>
        )}
      </div>
    </div>
  );
}
