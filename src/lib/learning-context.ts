import type { AppState, KnowledgeCard, LifeInstance } from "./types";
import { getCareer } from "./data";
import { getMbtiMeta } from "./mbti";
import { todayLesson } from "./rules";
import { identityLabel } from "./identity";
import { getCompanionMemory } from "./companion-memory";
import { noteForStudyDay } from "./vault";

export const SCHEMA_VERSION = 8;

export type LearningContext = {
  instanceId: string;
  name: string;
  identity: string;
  painPoint: string;
  career: string;
  goal: string;
  milestone: string;
  mbti: string;
  mbtiAlias: string;
  studyDays: number;
  cardCount: number;
  todayDone: boolean;
  lesson: string;
  nextLesson: string;
  userTheory: number;
  userPractice: number;
  recentNotes: string;
  kbNotes: string;
  recentTags: string;
  vaultMaterial: string;
  companionMemory: string;
};

function formatCards(cards: KnowledgeCard[], limit: number) {
  if (!cards.length) return "（暂无）";
  return cards
    .slice(0, limit)
    .map((c) => {
      const body = c.body.replace(/\s+/g, " ").slice(0, 120);
      const star = c.portfolio ? "⭐" : "";
      return `- ${star}[${c.createdAt.slice(0, 10)}][${c.kind}] ${c.title}：${body}`;
    })
    .join("\n");
}

function recentForInstance(state: AppState, inst: LifeInstance, days = 14) {
  const topic = state.topics.find((t) => t.id === inst.topicId);
  const cut = Date.now() - days * 86400000;
  return (topic?.cards ?? [])
    .filter((c) => !c.archived && new Date(c.createdAt).getTime() >= cut)
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

/** 统一学习上下文：伴侣 / 复盘 / 趋势共用 */
export function buildLearningContext(
  state: Pick<
    AppState,
    "profile" | "instances" | "topics" | "activeId" | "vaults"
  >,
  instanceId?: string
): LearningContext | null {
  const id = instanceId ?? state.activeId ?? undefined;
  const inst =
    state.instances.find((i) => i.id === id) ?? state.instances[0];
  if (!inst) return null;

  const meta = getMbtiMeta(inst.mbtiCode);
  const career = getCareer(inst.careerId);
  const lesson = todayLesson(inst.goal, inst.studyDays);
  const recent = recentForInstance(state as AppState, inst);
  const tags = [
    ...new Set(recent.flatMap((c) => c.tags ?? []).slice(0, 8)),
  ].join("、");

  const vault = inst.learnFromVaultId
    ? state.vaults?.find((v) => v.id === inst.learnFromVaultId)
    : undefined;
  const vaultNote = vault ? noteForStudyDay(vault, inst.studyDays ?? 0) : null;
  const vaultMaterial = vaultNote
    ? `【今日自建库材料】${vaultNote.title}\n${vaultNote.body.slice(0, 400)}`
    : vault
      ? `已绑定自建库「${vault.name}」，暂无可用笔记`
      : "（未绑定自建库）";

  const memory =
    typeof window !== "undefined" ? getCompanionMemory(inst.id) : "";

  const vaultSnippets =
    vault?.notes
      .slice(0, 3)
      .map((n) => `- [vault] ${n.title}：${n.body.replace(/\s+/g, " ").slice(0, 80)}`)
      .join("\n") ?? "";

  return {
    instanceId: inst.id,
    name: state.profile.name || "旅人",
    identity: state.profile.identity,
    painPoint: state.profile.painPoint,
    career: career?.name ?? identityLabel(inst),
    goal: inst.goal,
    milestone: inst.milestone,
    mbti: inst.mbtiCode,
    mbtiAlias: meta.alias,
    studyDays: inst.studyDays,
    cardCount: inst.cardCount,
    todayDone: inst.todayDone,
    lesson: inst.nextLessonPrompt?.trim() || lesson.prompt,
    nextLesson: inst.nextLessonPrompt?.trim() || "",
    userTheory: inst.userTheory,
    userPractice: inst.userPractice,
    recentNotes: formatCards(recent, 6),
    kbNotes: [formatCards(recent, 8), vaultSnippets].filter(Boolean).join("\n"),
    recentTags: tags,
    vaultMaterial,
    companionMemory: memory || "（暂无跨会话记忆）",
  };
}
