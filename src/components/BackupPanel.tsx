"use client";

import { useRef, useState } from "react";
import { useApp } from "@/lib/store";
import {
  buildBackup,
  backupToMarkdown,
  downloadText,
  type BackupPayload,
} from "@/lib/backup";
import {
  loadCompanionMemories,
  saveCompanionMemory,
} from "@/lib/companion-memory";

export function BackupPanel() {
  const state = useApp();
  const importBackup = useApp((s) => s.importBackup);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");

  const exportJson = () => {
    const memories = loadCompanionMemories();
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(memories)) map[k] = v.text;
    const payload = buildBackup(state, map);
    downloadText(
      `morelife-backup-${payload.exportedAt.slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      "application/json"
    );
    setMsg("已导出 JSON 备份");
  };

  const exportMd = () => {
    const memories = loadCompanionMemories();
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(memories)) map[k] = v.text;
    const payload = buildBackup(state, map);
    downloadText(
      `morelife-backup-${payload.exportedAt.slice(0, 10)}.md`,
      backupToMarkdown(payload),
      "text/markdown"
    );
    setMsg("已导出 Markdown");
  };

  const onImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as BackupPayload;
      const res = importBackup(payload);
      if (!res.ok) {
        setMsg(res.reason ?? "导入失败");
        return;
      }
      if (payload.companionMemories) {
        for (const [id, mem] of Object.entries(payload.companionMemories)) {
          if (mem) saveCompanionMemory(id, mem);
        }
      }
      setMsg("导入成功，页面数据已刷新");
    } catch {
      setMsg("无法解析该文件，请选择 JSON 备份");
    }
  };

  return (
    <section className="border border-[var(--line)] bg-[var(--surface)] p-4">
      <h2 className="text-sm font-medium">数据备份</h2>
      <p className="mt-1 text-xs text-[var(--ink-soft)]">
        导出包含档案、平行身份、知识卡、自建库与伴侣记忆。导入会覆盖当前本地数据。
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={exportJson}
          className="bg-[var(--ink)] px-3 py-2 text-xs text-[var(--sand)]"
        >
          导出 JSON
        </button>
        <button
          type="button"
          onClick={exportMd}
          className="border border-[var(--line)] bg-white px-3 py-2 text-xs"
        >
          导出 Markdown
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="border border-[var(--line)] bg-white px-3 py-2 text-xs"
        >
          导入 JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onImportFile(f);
            e.target.value = "";
          }}
        />
      </div>
      {msg && <p className="mt-2 text-xs text-[var(--mint)]">{msg}</p>}
    </section>
  );
}
