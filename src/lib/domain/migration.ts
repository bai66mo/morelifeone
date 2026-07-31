import type { KnowledgeTopic } from "../types";

const LEGACY_STORAGE_KEYS = [
  "morelife-one-v6",
  "morelife-one-v5",
  "morelife-one-v4",
  "morelife-one",
];

/** 从旧版 localStorage 合并带卡片的主题，避免升级后「昨天知识」消失 */
export function importLegacyTopics(
  current: KnowledgeTopic[]
): KnowledgeTopic[] {
  if (typeof window === "undefined") return current;
  const byId = new Map(
    current.map((t) => [t.id, { ...t, cards: [...t.cards] }])
  );
  const cardIds = new Set(current.flatMap((t) => t.cards.map((c) => c.id)));

  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        state?: { topics?: KnowledgeTopic[] };
      };
      const topics = parsed?.state?.topics;
      if (!topics?.length) continue;
      for (const t of topics) {
        if (!t?.id) continue;
        const existing = byId.get(t.id);
        const incoming = (t.cards ?? []).filter(
          (c) => c?.id && !cardIds.has(c.id)
        );
        if (!existing) {
          if ((t.cards ?? []).length === 0) continue;
          byId.set(t.id, {
            ...t,
            cards: [...(t.cards ?? [])],
            description: t.description?.includes("历史")
              ? t.description
              : `历史沉淀 · ${t.title}`,
          });
          for (const c of t.cards ?? []) cardIds.add(c.id);
          continue;
        }
        if (incoming.length) {
          for (const c of incoming) cardIds.add(c.id);
          byId.set(t.id, {
            ...existing,
            cards: [...incoming, ...existing.cards],
          });
        }
      }
    } catch {
      /* ignore corrupt legacy */
    }
  }
  return Array.from(byId.values());
}
