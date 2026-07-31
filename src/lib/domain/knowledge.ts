import type { KnowledgeTopic, SocialEvent } from "../types";

/** 根据趋势事件的 outdatedTags 标记过时知识卡 */
export function applyOutdatedTags(
  topics: KnowledgeTopic[],
  events: SocialEvent[]
): KnowledgeTopic[] {
  return topics.map((topic) => ({
    ...topic,
    cards: topic.cards.map((card) => {
      for (const ev of events) {
        if (!ev.outdatedTags?.length) continue;
        const hit = card.tags.some((tag) =>
          ev.outdatedTags!.some(
            (ot) =>
              tag.toLowerCase().includes(ot.toLowerCase()) ||
              ot.toLowerCase().includes(tag.toLowerCase())
          )
        );
        if (hit && !card.outdated) {
          return {
            ...card,
            outdated: true,
            outdatedReason: `${ev.title}：相关知识建议更新`,
            eventId: ev.id,
          };
        }
      }
      return card;
    }),
  }));
}
