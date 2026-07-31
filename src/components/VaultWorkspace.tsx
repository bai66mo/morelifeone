"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import {
  ChevronRight,
  FileText,
  Folder,
  Link2,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import {
  backlinks,
  extractWikiLinks,
  findNoteByTitle,
  foldersOf,
} from "@/lib/vault";
import type { KnowledgeVault, VaultNote } from "@/lib/types";

const URL_RE = /^https?:\/\/[^\s]+$/i;
const AI_FOLDER = "AI 收集";

function isUrl(text: string) {
  return URL_RE.test(text.trim());
}

function NoteBody({
  body,
  notes,
  onOpenTitle,
}: {
  body: string;
  notes: VaultNote[];
  onOpenTitle: (title: string) => void;
}) {
  const parts = body.split(/(\[\[[^\]]+\]\]|https?:\/\/[^\s)]+)/g);
  return (
    <div className="whitespace-pre-wrap text-[15px] leading-[1.85] text-[#1a1a1a]">
      {parts.map((part, i) => {
        const wiki = part.match(
          /^\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]$/
        );
        if (wiki) {
          const title = wiki[1].trim();
          const alias = wiki[2]?.trim();
          const exists = !!findNoteByTitle(notes, title);
          return (
            <button
              key={i}
              type="button"
              onClick={() => onOpenTitle(title)}
              className={`underline decoration-dotted underline-offset-4 ${
                exists ? "text-[#2f6fed]" : "text-[#b54708]"
              }`}
            >
              {alias || title}
            </button>
          );
        }
        if (/^https?:\/\//i.test(part)) {
          return (
            <a
              key={i}
              href={part}
              target="_blank"
              rel="noreferrer"
              className="break-all text-[#2f6fed] underline underline-offset-2"
            >
              {part}
            </a>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </div>
  );
}

type TreeNode =
  | { type: "folder"; name: string; notes: VaultNote[] }
  | { type: "note"; note: VaultNote };

export function VaultWorkspace() {
  const {
    vaults,
    createVault,
    updateVaultMeta,
    deleteVault,
    upsertVaultNote,
    deleteVaultNote,
  } = useApp();

  const [vaultId, setVaultId] = useState<string | null>(null);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [editing, setEditing] = useState(true);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftFolder, setDraftFolder] = useState("Inbox");
  const [newVaultName, setNewVaultName] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    Inbox: true,
    [AI_FOLDER]: true,
  });
  const [plusOpen, setPlusOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [pasteUrl, setPasteUrl] = useState<string | null>(null);
  const [pasteTextOpen, setPasteTextOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteTitle, setPasteTitle] = useState("");
  const [importing, setImporting] = useState(false);
  const [importErr, setImportErr] = useState("");
  const [pendingNoteId, setPendingNoteId] = useState<string | null>(null);
  const [cmd, setCmd] = useState("");
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const plusRef = useRef<HTMLDivElement>(null);

  const vault: KnowledgeVault | undefined =
    vaults.find((v) => v.id === vaultId) ?? vaults[0];

  useEffect(() => {
    if (!vault) {
      setVaultId(null);
      setNoteId(null);
      return;
    }
    if (vaultId !== vault.id) setVaultId(vault.id);
    if (!noteId || !vault.notes.some((n) => n.id === noteId)) {
      setNoteId(vault.notes[0]?.id ?? null);
    }
  }, [vault, vaultId, noteId]);

  const note = vault?.notes.find((n) => n.id === noteId);

  useEffect(() => {
    if (!note) {
      setDraftTitle("");
      setDraftBody("");
      setDraftFolder("Inbox");
      return;
    }
    setDraftTitle(note.title);
    setDraftBody(note.body);
    setDraftFolder(note.folder || "Inbox");
    setEditing(true);
  }, [note?.id]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!plusRef.current?.contains(e.target as Node)) setPlusOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (!pasteUrl || importOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        void runImport(pasteUrl);
      }
      if (e.key === "Escape") setPasteUrl(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasteUrl, importOpen]);

  const folders = useMemo(() => (vault ? foldersOf(vault) : []), [vault]);

  const tree = useMemo(() => {
    if (!vault) return [] as TreeNode[];
    const byFolder = new Map<string, VaultNote[]>();
    for (const n of vault.notes) {
      const f = n.folder.trim() || "未分类";
      const list = byFolder.get(f) ?? [];
      list.push(n);
      byFolder.set(f, list);
    }
    const names = [...byFolder.keys()].sort((a, b) => {
      if (a === "Inbox") return -1;
      if (b === "Inbox") return 1;
      if (a === AI_FOLDER) return -1;
      if (b === AI_FOLDER) return 1;
      return a.localeCompare(b, "zh");
    });
    return names.map((name) => ({
      type: "folder" as const,
      name,
      notes: (byFolder.get(name) ?? []).sort((a, b) =>
        a.title.localeCompare(b.title, "zh")
      ),
    }));
  }, [vault]);

  const crumbs = useMemo(() => {
    if (!vault) return [] as string[];
    const parts = [vault.name];
    if (note?.folder) parts.push(note.folder);
    if (note?.title) parts.push(note.title);
    return parts;
  }, [vault, note]);

  const scheduleSave = useCallback(
    (next: { title: string; body: string; folder: string }) => {
      if (!vault || !note) return;
      // 导入进行中禁止自动保存覆盖进度文案
      if (pendingNoteId && note.id === pendingNoteId) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        upsertVaultNote(vault.id, {
          id: note.id,
          title: next.title,
          body: next.body,
          folder: next.folder,
          sourceUrl: note.sourceUrl,
        });
      }, 450);
    },
    [vault, note, upsertVaultNote, pendingNoteId]
  );

  const openByTitle = (title: string) => {
    if (!vault) return;
    const found = findNoteByTitle(vault.notes, title);
    if (found) {
      setNoteId(found.id);
      return;
    }
    const id = upsertVaultNote(vault.id, {
      title,
      body: `# ${title}\n\n`,
      folder: note?.folder || "Inbox",
    });
    if (id) setNoteId(id);
  };

  const createBlankNote = (folder = "Inbox") => {
    if (!vault) return;
    const id = upsertVaultNote(vault.id, {
      title: "未命名",
      body: "",
      folder,
    });
    if (id) {
      setExpanded((e) => ({ ...e, [folder]: true }));
      setNoteId(id);
    }
  };

  const updateImportProgress = (
    id: string,
    title: string,
    body: string,
    sourceUrl: string
  ) => {
    if (!vault) return;
    upsertVaultNote(vault.id, {
      id,
      title,
      body,
      folder: AI_FOLDER,
      sourceUrl,
      tags: ["AI生成", "网页"],
    });
    setDraftTitle(title);
    setDraftBody(body);
  };

  const runOrganizePaste = async () => {
    if (!vault || importing) return;
    const text = pasteText.trim();
    if (text.length < 40) {
      setImportErr("正文太短，请多粘贴一些内容");
      return;
    }
    setImportErr("");
    setImporting(true);
    setPasteTextOpen(false);
    const titleHint = pasteTitle.trim() || "粘贴整理笔记";
    const placeholderId = upsertVaultNote(vault.id, {
      title: "正在整理正文…",
      body: "本地模型整理中…",
      folder: AI_FOLDER,
      tags: ["AI生成", "粘贴"],
    });
    if (placeholderId) {
      setPendingNoteId(placeholderId);
      setExpanded((e) => ({ ...e, [AI_FOLDER]: true }));
      setNoteId(placeholderId);
    }
    try {
      const { callLocalAi } = await import("@/lib/ai-client");
      const res = await callLocalAi<{ text?: string }>("organize_paste", {
        title: titleHint,
        text: text.slice(0, 12000),
      });
      if (!placeholderId) return;
      if (!res.ok || !res.text) {
        updateImportProgress(
          placeholderId,
          "整理失败",
          `# 整理失败\n\n${res.error || "未知错误"}\n`,
          ""
        );
        setImportErr(res.error || "整理失败");
        return;
      }
      const md = res.text.trim();
      const noteTitle =
        md.match(/^#\s+(.+)$/m)?.[1]?.trim() || titleHint;
      updateImportProgress(placeholderId, noteTitle, `${md}\n`, "");
      setPasteText("");
      setPasteTitle("");
    } catch (e) {
      if (placeholderId) {
        updateImportProgress(
          placeholderId,
          "整理失败",
          `# 整理失败\n\n${e instanceof Error ? e.message : "错误"}\n`,
          ""
        );
      }
    } finally {
      setImporting(false);
      setPendingNoteId(null);
    }
  };

  const runImport = async (rawUrl: string) => {
    if (!vault || importing) return;
    const url = rawUrl.trim();
    if (!isUrl(url)) {
      setImportErr("请输入有效的 http(s) 链接");
      return;
    }
    setImportErr("");
    setImporting(true);
    setPasteUrl(null);
    setImportOpen(false);
    setPlusOpen(false);

    const placeholderId = upsertVaultNote(vault.id, {
      title: "正在抓取网页…",
      body: `# 真实抓取进行中

**目标链接**
${url}

## 进度
1. ⏳ 服务器正在请求该网址的 HTML…
2. ⬚ 提取正文
3. ⬚ 本地 Ollama 总结

> 不是假文案：会真正 \`fetch\` 网页，再把正文送给本地模型。
> 百度文库 / 需登录的页面会直接失败并说明原因。
`,
      folder: AI_FOLDER,
      sourceUrl: url,
      tags: ["AI生成", "网页"],
    });
    if (placeholderId) {
      setPendingNoteId(placeholderId);
      setExpanded((e) => ({ ...e, [AI_FOLDER]: true }));
      setNoteId(placeholderId);
      setDraftTitle("正在抓取网页…");
      setDraftBody(
        `# 真实抓取进行中\n\n**目标链接**\n${url}\n\n## 进度\n1. ⏳ 服务器正在请求该网址的 HTML…\n`
      );
    }

    const ac = new AbortController();
    const kill = setTimeout(() => ac.abort(), 100000);

    try {
      const res = await fetch("/api/scrape-and-summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
        signal: ac.signal,
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        title?: string;
        markdown?: string;
        sourceUrl?: string;
        scrapedChars?: number;
        pageTitle?: string;
        stage?: string;
        model?: string;
      };

      if (!placeholderId) return;

      if (!data.ok) {
        const failBody = `# 导入失败（真实请求已执行）

**原因**
${data.error || "未知错误"}

**阶段**：${data.stage || "unknown"}
${
  data.scrapedChars != null
    ? `\n**已提取字数**：${data.scrapedChars}${
        data.pageTitle ? ` · 页标题「${data.pageTitle}」` : ""
      }\n`
    : ""
}

**原文**
${url}

---
可改用：公开技术文档、博客、GitHub README；或直接把正文粘贴进新笔记。
`;
        updateImportProgress(placeholderId, "导入失败", failBody, url);
        setImportErr(data.error || "导入失败");
        return;
      }

      updateImportProgress(
        placeholderId,
        data.title || "网页笔记",
        data.markdown || "",
        data.sourceUrl || url
      );
      setNoteId(placeholderId);
    } catch (e) {
      if (placeholderId) {
        const msg =
          e instanceof Error && e.name === "AbortError"
            ? "请求超过 100 秒仍未完成（抓取或本地模型过慢）。请确认 Ollama 在跑，并换更短的公开网页重试。"
            : e instanceof Error
              ? e.message
              : "网络错误";
        updateImportProgress(
          placeholderId,
          "导入失败",
          `# 导入失败\n\n${msg}\n\n原文：${url}\n`,
          url
        );
      }
      setImportErr(
        e instanceof Error
          ? e.name === "AbortError"
            ? "超时未完成"
            : e.message
          : "导入失败"
      );
    } finally {
      clearTimeout(kill);
      setImporting(false);
      setPendingNoteId(null);
      setImportUrl("");
    }
  };

  const onPasteCapture = (e: ClipboardEvent) => {
    // 导入框 / 命令框里允许直接粘贴 URL，不要抢走
    if (importOpen || importing) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest("[data-allow-url-paste]")) return;

    const text = e.clipboardData.getData("text").trim();
    if (!isUrl(text)) return;
    e.preventDefault();
    setImportOpen(false);
    setPasteUrl(text);
    setImportErr("");
  };

  const onCmdKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const v = cmd.trim();
    const m = v.match(/^\/import\s+(.+)$/i);
    if (m) {
      e.preventDefault();
      setCmd("");
      void runImport(m[1]);
    }
  };

  if (!vaults.length) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center bg-[#fafafa]">
        <div className="w-full max-w-md px-6">
          <p className="text-sm text-[#6b6b6b]">还没有自建库</p>
          <h2 className="mt-1 text-xl font-medium tracking-tight text-[#1a1a1a]">
            创建你的知识库
          </h2>
          <div className="mt-5 flex gap-2">
            <input
              value={newVaultName}
              onChange={(e) => setNewVaultName(e.target.value)}
              placeholder="库名称"
              className="flex-1 border border-[#e5e5e5] bg-white px-3 py-2 text-sm outline-none focus:border-[#cfcfcf]"
            />
            <button
              type="button"
              onClick={() => {
                const id = createVault(newVaultName || "我的知识库");
                setVaultId(id);
                setNewVaultName("");
              }}
              className="bg-[#1a1a1a] px-4 py-2 text-sm text-white"
            >
              创建
            </button>
          </div>
        </div>
      </div>
    );
  }

  const backs = vault && note ? backlinks(vault, note.id) : [];
  const links = note ? extractWikiLinks(note.body) : [];

  return (
    <div
      className="flex h-full min-h-0 overflow-hidden border border-[#e8e8e8] bg-white"
      onPaste={onPasteCapture}
    >
      {/* 左侧文件树 */}
      <aside className="flex w-[250px] shrink-0 flex-col border-r border-[#e8e8e8] bg-[#f7f7f5]">
        <div className="flex items-center gap-1 border-b border-[#ebebeb] px-2 py-2">
          <select
            value={vault?.id}
            onChange={(e) => {
              setVaultId(e.target.value);
              setNoteId(null);
            }}
            className="min-w-0 flex-1 truncate border-0 bg-transparent py-1 pl-1 text-sm text-[#37352f] outline-none"
            title="切换知识库"
          >
            {vaults.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <div className="relative" ref={plusRef}>
            <button
              type="button"
              onClick={() => setPlusOpen((o) => !o)}
              className="flex h-7 w-7 items-center justify-center text-[#6b6b6b] hover:bg-[#ececec]"
              title="新建"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
            </button>
            {plusOpen && (
              <div className="absolute right-0 z-30 mt-1 w-40 border border-[#e5e5e5] bg-white py-1 text-sm shadow-sm">
                <button
                  type="button"
                  className="block w-full px-3 py-1.5 text-left text-[#37352f] hover:bg-[#f0f0f0]"
                  onClick={() => {
                    createBlankNote(note?.folder || "Inbox");
                    setPlusOpen(false);
                  }}
                >
                  新建笔记
                </button>
                <button
                  type="button"
                  className="block w-full px-3 py-1.5 text-left text-[#37352f] hover:bg-[#f0f0f0]"
                  onClick={() => {
                    setPasteUrl(null);
                    setImportErr("");
                    setImportUrl("");
                    setImportOpen(true);
                    setPlusOpen(false);
                  }}
                >
                  导入网页
                </button>
                <button
                  type="button"
                  className="block w-full px-3 py-1.5 text-left text-[#37352f] hover:bg-[#f0f0f0]"
                  onClick={() => {
                    setPasteUrl(null);
                    setImportOpen(false);
                    setPasteTextOpen(true);
                    setPlusOpen(false);
                  }}
                >
                  粘贴正文整理
                </button>
                <button
                  type="button"
                  className="block w-full px-3 py-1.5 text-left text-[#37352f] hover:bg-[#f0f0f0]"
                  onClick={() => {
                    const name = prompt("文件夹名称", "新文件夹");
                    if (!name?.trim() || !vault) return;
                    createBlankNote(name.trim());
                    setPlusOpen(false);
                  }}
                >
                  新建文件夹
                </button>
                <div className="my-1 border-t border-[#eee]" />
                <button
                  type="button"
                  className="block w-full px-3 py-1.5 text-left text-[#37352f] hover:bg-[#f0f0f0]"
                  onClick={() => {
                    const id = createVault(`知识库 ${vaults.length + 1}`);
                    setVaultId(id);
                    setPlusOpen(false);
                  }}
                >
                  新建知识库
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="px-2 pt-2">
          <input
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            onKeyDown={onCmdKey}
            placeholder="搜索或 /import URL"
            className="w-full border border-transparent bg-[#efefed] px-2 py-1.5 text-xs text-[#37352f] outline-none placeholder:text-[#9b9b9b] focus:border-[#ddd] focus:bg-white"
          />
        </div>

        <nav className="mt-2 min-h-0 flex-1 overflow-y-auto px-1 pb-3 text-[13px]">
          <button
            type="button"
            onClick={() => setNoteId(vault?.notes[0]?.id ?? null)}
            className="mb-1 flex w-full items-center gap-1.5 px-2 py-1 text-left text-[#37352f] hover:bg-[#ececec]"
          >
            <Folder className="h-3.5 w-3.5 shrink-0 text-[#787774]" strokeWidth={1.5} />
            <span className="truncate">全部笔记</span>
          </button>

          {tree.map((node) => {
            if (node.type !== "folder") return null;
            const open = expanded[node.name] !== false;
            const q = cmd.trim().toLowerCase();
            const notes = q.startsWith("/import")
              ? node.notes
              : node.notes.filter(
                  (n) =>
                    !q ||
                    n.title.toLowerCase().includes(q) ||
                    n.body.toLowerCase().includes(q)
                );
            if (q && !q.startsWith("/import") && notes.length === 0) return null;
            return (
              <div key={node.name} className="mt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setExpanded((e) => ({
                      ...e,
                      [node.name]: !open,
                    }))
                  }
                  className="flex w-full items-center gap-1 px-2 py-1 text-left text-[#37352f] hover:bg-[#ececec]"
                >
                  <ChevronRight
                    className={`h-3.5 w-3.5 shrink-0 text-[#9b9b9b] transition ${
                      open ? "rotate-90" : ""
                    }`}
                    strokeWidth={1.5}
                  />
                  <Folder
                    className="h-3.5 w-3.5 shrink-0 text-[#787774]"
                    strokeWidth={1.5}
                  />
                  <span className="truncate">{node.name}</span>
                </button>
                {open &&
                  notes.map((n) => {
                    const selected = n.id === noteId;
                    const spinning = pendingNoteId === n.id && importing;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setNoteId(n.id)}
                        className={`relative flex w-full items-center gap-1.5 py-1 pl-7 pr-2 text-left ${
                          selected
                            ? "bg-[#e8e8e6] before:absolute before:inset-y-0 before:left-0 before:w-[2px] before:bg-[#37352f]"
                            : "text-[#37352f] hover:bg-[#ececec]"
                        }`}
                      >
                        {spinning ? (
                          <Loader2
                            className="h-3.5 w-3.5 shrink-0 animate-spin text-[#787774]"
                            strokeWidth={1.5}
                          />
                        ) : n.sourceUrl ? (
                          <Link2
                            className="h-3.5 w-3.5 shrink-0 text-[#787774]"
                            strokeWidth={1.5}
                          />
                        ) : (
                          <FileText
                            className="h-3.5 w-3.5 shrink-0 text-[#787774]"
                            strokeWidth={1.5}
                          />
                        )}
                        <span className="truncate">{n.title}</span>
                      </button>
                    );
                  })}
              </div>
            );
          })}
        </nav>

        {vault && (
          <div className="border-t border-[#ebebeb] px-2 py-2">
            <button
              type="button"
              onClick={() => {
                const name = prompt("重命名知识库", vault.name);
                if (name?.trim())
                  updateVaultMeta(vault.id, { name: name.trim() });
              }}
              className="block w-full px-2 py-1 text-left text-[11px] text-[#9b9b9b] hover:text-[#37352f]"
            >
              重命名库
            </button>
            <button
              type="button"
              onClick={() => {
                if (!confirm(`删除知识库「${vault.name}」？`)) return;
                deleteVault(vault.id);
              }}
              className="block w-full px-2 py-1 text-left text-[11px] text-[#9b9b9b] hover:text-[#b42318]"
            >
              删除库
            </button>
          </div>
        )}
      </aside>

      {/* 右侧沉浸区 */}
      <section className="relative flex min-w-0 flex-1 flex-col bg-white">
        <header className="flex shrink-0 items-center gap-2 border-b border-[#efefef] px-4 py-2">
          <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-[13px] text-[#6b6b6b]">
            {crumbs.map((c, i) => (
              <span key={`${c}-${i}`} className="flex min-w-0 items-center gap-1">
                {i > 0 && <span className="text-[#c0c0c0]">›</span>}
                <span
                  className={`truncate ${
                    i === crumbs.length - 1 ? "text-[#37352f]" : ""
                  }`}
                >
                  {c}
                </span>
              </span>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => createBlankNote(note?.folder || "Inbox")}
            className="flex h-8 w-8 items-center justify-center text-[#37352f] hover:bg-[#f0f0f0]"
            title="新建笔记"
          >
            <Plus className="h-5 w-5" strokeWidth={1.75} />
          </button>
          {note && (
            <button
              type="button"
              onClick={() => {
                if (!vault || !confirm("删除这篇笔记？")) return;
                deleteVaultNote(vault.id, note.id);
              }}
              className="px-2 py-1 text-[12px] text-[#9b9b9b] hover:text-[#b42318]"
            >
              删除
            </button>
          )}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {note ? (
            <div className="mx-auto max-w-[720px] px-8 py-10 md:px-12">
              <input
                value={draftTitle}
                readOnly={pendingNoteId === note.id && importing}
                onChange={(e) => {
                  if (pendingNoteId === note.id && importing) return;
                  const title = e.target.value;
                  setDraftTitle(title);
                  scheduleSave({
                    title,
                    body: draftBody,
                    folder: draftFolder,
                  });
                }}
                className="w-full border-0 bg-transparent text-[32px] font-semibold leading-tight tracking-tight text-[#1a1a1a] outline-none placeholder:text-[#c0c0c0] read-only:opacity-80"
                placeholder="无标题"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[#9b9b9b]">
                <span>文件夹</span>
                <input
                  list="vault-folders"
                  value={draftFolder}
                  disabled={pendingNoteId === note.id && importing}
                  onChange={(e) => {
                    const folder = e.target.value;
                    setDraftFolder(folder);
                    scheduleSave({
                      title: draftTitle,
                      body: draftBody,
                      folder,
                    });
                    setExpanded((ex) => ({ ...ex, [folder]: true }));
                  }}
                  className="border-b border-transparent bg-transparent px-0 py-0.5 outline-none hover:border-[#ddd] focus:border-[#bbb] disabled:opacity-60"
                />
                <datalist id="vault-folders">
                  {folders.map((f) => (
                    <option key={f} value={f} />
                  ))}
                  <option value={AI_FOLDER} />
                </datalist>
                {note.sourceUrl && (
                  <a
                    href={note.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#6b6b6b] hover:text-[#2f6fed]"
                  >
                    <Link2 className="h-3 w-3" strokeWidth={1.5} />
                    来源
                  </a>
                )}
                {pendingNoteId === note.id && importing && (
                  <span className="inline-flex items-center gap-1 text-[#b54708]">
                    <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.5} />
                    正在真实抓取/总结，请稍候…
                  </span>
                )}
              </div>

              {editing ? (
                <textarea
                  value={draftBody}
                  readOnly={pendingNoteId === note.id && importing}
                  onChange={(e) => {
                    if (pendingNoteId === note.id && importing) return;
                    const body = e.target.value;
                    setDraftBody(body);
                    scheduleSave({
                      title: draftTitle,
                      body,
                      folder: draftFolder,
                    });
                  }}
                  rows={22}
                  className="mt-8 w-full resize-none border-0 bg-transparent text-[15px] leading-[1.85] text-[#1a1a1a] outline-none placeholder:text-[#c0c0c0] read-only:cursor-wait"
                  placeholder="开始书写… 支持 Markdown 与 [[双向链接]]。粘贴链接可导入网页。"
                />
              ) : (
                <div className="mt-8">
                  <NoteBody
                    body={note.body}
                    notes={vault?.notes ?? []}
                    onOpenTitle={openByTitle}
                  />
                </div>
              )}

              {(links.length > 0 || backs.length > 0) && (
                <div className="mt-12 border-t border-[#efefef] pt-6 text-[12px] text-[#6b6b6b]">
                  {links.length > 0 && (
                    <p className="mb-2">
                      链接{" "}
                      {links.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => openByTitle(t)}
                          className="mr-2 text-[#2f6fed] hover:underline"
                        >
                          [[{t}]]
                        </button>
                      ))}
                    </p>
                  )}
                  {backs.length > 0 && (
                    <p>
                      被引用{" "}
                      {backs.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => setNoteId(n.id)}
                          className="mr-2 text-[#2f6fed] hover:underline"
                        >
                          ← {n.title}
                        </button>
                      ))}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[#9b9b9b]">
              选择或新建一篇笔记
            </div>
          )}
        </div>

        {/* 智能粘贴气泡（与导入面板互斥） */}
        {pasteUrl && !importOpen && (
          <div className="absolute bottom-4 right-4 z-30 w-[min(100%-2rem,360px)] border border-[#e5e5e5] bg-white p-3 shadow-md">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] leading-snug text-[#37352f]">
                检测到链接，是否让 AI 读取并生成笔记？
              </p>
              <button
                type="button"
                onClick={() => setPasteUrl(null)}
                className="text-[#9b9b9b] hover:text-[#37352f]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <p className="mt-1 truncate text-[11px] text-[#9b9b9b]">{pasteUrl}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => void runImport(pasteUrl)}
                className="bg-[#1a1a1a] px-3 py-1.5 text-[12px] text-white disabled:opacity-50"
              >
                是
              </button>
              <button
                type="button"
                onClick={() => setPasteUrl(null)}
                className="px-3 py-1.5 text-[12px] text-[#6b6b6b] hover:bg-[#f0f0f0]"
              >
                忽略
              </button>
            </div>
          </div>
        )}

        {/* 导入网页轻量面板 */}
        {importOpen && (
          <div className="absolute bottom-4 left-1/2 z-40 w-[min(100%-2rem,420px)] -translate-x-1/2 border border-[#e5e5e5] bg-white p-3 shadow-md">
            <p className="text-[13px] text-[#37352f]">导入网页</p>
            <p className="mt-1 text-[11px] leading-snug text-[#9b9b9b]">
              仅支持公开可抓取页面（博客、官方文档、GitHub README）。百度文库 / 知乎
              / 需登录页请改用「粘贴正文」。
            </p>
            <input
              autoFocus
              data-allow-url-paste
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void runImport(importUrl);
                if (e.key === "Escape") setImportOpen(false);
              }}
              placeholder="https://…"
              className="mt-2 w-full border border-[#e5e5e5] px-2 py-1.5 text-sm outline-none focus:border-[#cfcfcf]"
            />
            {importErr && (
              <p className="mt-1 text-[11px] text-[#b42318]">{importErr}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={importing}
                onClick={() => void runImport(importUrl)}
                className="bg-[#1a1a1a] px-3 py-1.5 text-[12px] text-white disabled:opacity-50"
              >
                {importing ? "处理中…" : "开始抓取"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  setPasteTextOpen(true);
                }}
                className="px-3 py-1.5 text-[12px] text-[#37352f] hover:bg-[#f0f0f0]"
              >
                改粘贴正文
              </button>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  setImportErr("");
                }}
                className="px-3 py-1.5 text-[12px] text-[#6b6b6b]"
              >
                取消
              </button>
            </div>
          </div>
        )}

        {pasteTextOpen && (
          <div className="absolute bottom-4 left-1/2 z-40 w-[min(100%-2rem,480px)] -translate-x-1/2 border border-[#e5e5e5] bg-white p-3 shadow-md">
            <p className="text-[13px] text-[#37352f]">粘贴正文让 AI 整理</p>
            <p className="mt-1 text-[11px] text-[#9b9b9b]">
              适用于文库/付费墙：把可读正文粘进来即可。
            </p>
            <input
              value={pasteTitle}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="笔记标题（可选）"
              className="mt-2 w-full border border-[#e5e5e5] px-2 py-1.5 text-sm outline-none"
            />
            <textarea
              data-allow-url-paste
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={6}
              placeholder="粘贴文章正文…"
              className="mt-2 w-full border border-[#e5e5e5] px-2 py-1.5 text-sm outline-none"
            />
            {importErr && (
              <p className="mt-1 text-[11px] text-[#b42318]">{importErr}</p>
            )}
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                disabled={importing || pasteText.trim().length < 40}
                onClick={() => void runOrganizePaste()}
                className="bg-[#1a1a1a] px-3 py-1.5 text-[12px] text-white disabled:opacity-50"
              >
                {importing ? "整理中…" : "生成笔记"}
              </button>
              <button
                type="button"
                onClick={() => setPasteTextOpen(false)}
                className="px-3 py-1.5 text-[12px] text-[#6b6b6b]"
              >
                取消
              </button>
            </div>
          </div>
        )}

        {importErr && !importOpen && (
          <p className="absolute bottom-3 left-4 text-[11px] text-[#b42318]">
            {importErr}
          </p>
        )}
      </section>
    </div>
  );
}
