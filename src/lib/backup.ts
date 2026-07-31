import type { AppState, KnowledgeCard, KnowledgeVault, LifeInstance } from "./types";
import { SCHEMA_VERSION } from "./learning-context";

export type BackupPayload = {
  schemaVersion: number;
  exportedAt: string;
  profile: AppState["profile"];
  instances: LifeInstance[];
  topics: AppState["topics"];
  vaults: KnowledgeVault[];
  mbtiResult: AppState["mbtiResult"];
  eventTasks: AppState["eventTasks"];
  companionMemories?: Record<string, string>;
};

export function buildBackup(state: AppState, companionMemories?: Record<string, string>): BackupPayload {
  return {
    schemaVersion: state.schemaVersion ?? SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    profile: state.profile,
    instances: state.instances,
    topics: state.topics,
    vaults: state.vaults,
    mbtiResult: state.mbtiResult,
    eventTasks: state.eventTasks,
    companionMemories,
  };
}

/** 导出 Markdown 包（浏览器端拼成单个 .md 下载；完整 zip 可后续加） */
export function backupToMarkdown(payload: BackupPayload): string {
  const lines: string[] = [
    `# MoreLife One 备份`,
    ``,
    `导出时间：${payload.exportedAt}`,
    `schema：${payload.schemaVersion}`,
    ``,
  ];
  for (const inst of payload.instances) {
    lines.push(`## 身份 · ${inst.name}（${inst.goal}）`, ``);
    const topic = payload.topics.find((t) => t.id === inst.topicId);
    for (const c of topic?.cards.filter((x) => !x.archived) ?? []) {
      lines.push(
        `### ${c.portfolio ? "⭐ " : ""}${c.title}`,
        ``,
        c.body,
        ``,
        `标签：${(c.tags ?? []).join(", ") || "无"}`,
        ``,
        `---`
      , ``);
    }
  }
  for (const v of payload.vaults) {
    lines.push(`## 自建库 · ${v.name}`, ``);
    for (const n of v.notes) {
      lines.push(`### ${n.title}`, ``, n.body, ``, `---`, ``);
    }
  }
  return lines.join("\n");
}

export function downloadText(filename: string, text: string, mime = "text/plain") {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function portfolioCards(cards: KnowledgeCard[]) {
  return cards.filter((c) => !c.archived && (c.portfolio || c.useful));
}

export function weekEvidence(cards: KnowledgeCard[], days = 7) {
  const cut = Date.now() - days * 86400000;
  return cards
    .filter((c) => !c.archived && new Date(c.createdAt).getTime() >= cut)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function stuckTags(cards: KnowledgeCard[], limit = 5) {
  const map = new Map<string, number>();
  for (const c of cards.filter((x) => x.kind === "pitfall" && !x.archived)) {
    for (const t of c.tags ?? []) {
      map.set(t, (map.get(t) ?? 0) + 1);
    }
    map.set(c.title.slice(0, 12), (map.get(c.title.slice(0, 12)) ?? 0) + 1);
  }
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag, n]) => ({ tag, n }));
}
