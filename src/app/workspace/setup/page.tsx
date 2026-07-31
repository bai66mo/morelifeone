"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { IDENTITY_OPTIONS, PAIN_OPTIONS } from "@/lib/types";
import { WorkspaceFrame } from "@/components/WorkspaceFrame";
import { BackupPanel } from "@/components/BackupPanel";

export default function SetupPage() {
  const router = useRouter();
  const { profile, setProfile } = useApp();
  const [hydrated, setHydrated] = useState(false);
  const [name, setName] = useState(profile.name === "旅人" ? "" : profile.name);
  const [identity, setIdentity] = useState(profile.identity || IDENTITY_OPTIONS[0]);
  const [painPoint, setPainPoint] = useState(profile.painPoint || PAIN_OPTIONS[0]);
  const [freeHours, setFreeHours] = useState(profile.freeHours || 2);

  useEffect(() => setHydrated(true), []);

  if (!hydrated) return <p className="text-[var(--ink-soft)]">载入中…</p>;

  return (
    <WorkspaceFrame
      title="先认识你自己"
      subtitle="第 1 步 · 个人基础档案 · 这些信息会用于路径推演、学习风格匹配，以及 AI 学习伴侣的沟通方式。大约 1 分钟。"
    >
      <div className="panel space-y-5 p-5">
        <label className="block text-sm">
          <span className="text-[var(--ink-soft)]">怎么称呼你</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：小林"
            className="mt-1 w-full border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
          />
        </label>

        <div>
          <p className="text-sm text-[var(--ink-soft)]">当前身份</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {IDENTITY_OPTIONS.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setIdentity(o)}
                className={`px-3 py-2 text-sm ${
                  identity === o
                    ? "bg-[var(--mint-soft)] ring-1 ring-[var(--mint)]"
                    : "bg-[var(--bg-deep)]"
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm text-[var(--ink-soft)]">核心痛点</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PAIN_OPTIONS.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setPainPoint(o)}
                className={`px-3 py-2 text-sm ${
                  painPoint === o
                    ? "bg-[var(--mint-soft)] ring-1 ring-[var(--mint)]"
                    : "bg-[var(--bg-deep)]"
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--ink-soft)]">每天大概能投入多久</span>
            <span>{freeHours} 小时</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={8}
            step={0.5}
            value={freeHours}
            onChange={(e) => setFreeHours(Number(e.target.value))}
            className="slider mt-3"
          />
        </label>

        <button
          type="button"
          onClick={() => {
            setProfile({
              name: name.trim() || "旅人",
              identity,
              painPoint,
              freeHours,
            });
            router.push("/workspace/lines");
          }}
          className="w-full bg-[var(--ink)] py-3 text-sm font-medium text-[var(--sand)]"
        >
          保存档案，去设定发展目标
        </button>
      </div>

      {profile.completed && (
        <div className="mt-6">
          <BackupPanel />
        </div>
      )}
    </WorkspaceFrame>
  );
}
