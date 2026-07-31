import type { VaultNote, KnowledgeVault } from "./types";

/** 从正文提取 [[双向链接]] */
export function extractWikiLinks(body: string): string[] {
  const re = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const title = m[1].trim();
    if (title && !out.includes(title)) out.push(title);
  }
  return out;
}

export function findNoteByTitle(notes: VaultNote[], title: string) {
  return notes.find((n) => n.title.toLowerCase() === title.toLowerCase());
}

/** 找出链向某笔记的反向链接 */
export function backlinks(vault: KnowledgeVault, noteId: string): VaultNote[] {
  const note = vault.notes.find((n) => n.id === noteId);
  if (!note) return [];
  return vault.notes.filter((n) => {
    if (n.id === noteId) return false;
    return extractWikiLinks(n.body).some(
      (t) => t.toLowerCase() === note.title.toLowerCase()
    );
  });
}

export function foldersOf(vault: KnowledgeVault): string[] {
  const set = new Set<string>();
  for (const n of vault.notes) {
    set.add(n.folder.trim() || "未分类");
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "zh"));
}

export function noteForStudyDay(vault: KnowledgeVault, dayIndex: number): VaultNote | null {
  if (!vault.notes.length) return null;
  const sorted = [...vault.notes].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.title.localeCompare(b.title, "zh")
  );
  return sorted[dayIndex % sorted.length];
}

export function renderWikiPreview(body: string): string {
  return body.replace(
    /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g,
    (_, title: string, alias?: string) => alias?.trim() || title.trim()
  );
}

export function createEmptyVault(name: string, description = ""): KnowledgeVault {
  const now = new Date().toISOString();
  return {
    id: `vault-${Date.now()}`,
    name: name.trim() || "未命名知识库",
    description: description.trim() || "可被发展路线引用的自建知识库",
    notes: [
      {
        id: `note-${Date.now()}`,
        title: "欢迎页",
        body: `# 欢迎页

在这里安静地读写。

- 用 \`[[笔记名]]\` 连接笔记
- 粘贴网页链接，可让 AI 读取并生成笔记
- 左侧是文件夹树，右侧是内容

试试：[[学习计划]]
`,
        folder: "Inbox",
        tags: ["入门"],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: `note-${Date.now() + 1}`,
        title: "学习计划",
        body: `# 学习计划

写下你近期要推进的几件事。

1. 
2. 
3. 
`,
        folder: "Inbox",
        tags: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    createdAt: now,
  };
}

/** 库内全部 [[链接]] 出现次数（不去重跨笔记可累加） */
export function countVaultLinks(vault: KnowledgeVault): number {
  return vault.notes.reduce((s, n) => s + extractWikiLinks(n.body).length, 0);
}

export function countVaultLinksUnique(vault: KnowledgeVault): number {
  const set = new Set<string>();
  for (const n of vault.notes) {
    for (const t of extractWikiLinks(n.body)) set.add(t.toLowerCase());
  }
  return set.size;
}
