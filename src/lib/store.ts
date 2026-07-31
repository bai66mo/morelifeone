"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  AppState,
  LifeInstance,
  KnowledgeTopic,
  KnowledgeCard,
  KnowledgeKind,
  KnowledgeVault,
  VaultNote,
  MbtiCode,
  MbtiTestResult,
  UserProfile,
  EventTask,
} from "./types";
import { CAREERS, SOCIAL_EVENTS, getCareer } from "./data";
import {
  clampEfficiency,
  emptyTopic,
  getMbtiMeta,
  calcSocialValue,
} from "./mbti";
import { advanceCompanion, initialCompanion } from "./simulate";
import { createEmptyVault } from "./vault";
import { nextStreak, todayKey as dayKey } from "./streak";
import { careerNameOf } from "./identity";
import {
  recomputeInstance,
  syncEventTasks,
  applyOutdatedTags,
  companionMessageFor,
  importLegacyTopics,
} from "./domain";

function todayKey() {
  return dayKey();
}

const defaultProfile: UserProfile = {
  name: "旅人",
  identity: "转行探索者",
  painPoint: "目标太大无从下手",
  freeHours: 2,
  completed: false,
};

function recompute(inst: LifeInstance, tasks: AppState["eventTasks"]) {
  return recomputeInstance(inst, tasks, SOCIAL_EVENTS);
}

function syncTasks(
  instances: LifeInstance[],
  existing: AppState["eventTasks"]
) {
  return syncEventTasks(instances, existing, SOCIAL_EVENTS);
}

function applyOutdated(topics: KnowledgeTopic[]) {
  return applyOutdatedTags(topics, SOCIAL_EVENTS);
}

function companionMsg(
  inst: LifeInstance | undefined,
  tasks: AppState["eventTasks"]
) {
  return companionMessageFor(inst, tasks);
}

function makeA(profile: UserProfile): {
  instance: LifeInstance;
  topic: KnowledgeTopic;
} {
  const goal = "设定你的发展目标";
  const topic = emptyTopic(goal);
  topic.id = "topic-default-a";
  const mbtiCode: MbtiCode = "ISTJ";
  const instance: LifeInstance = {
    id: "inst-a",
    slot: "A",
    name: "探索者",
    goal,
    milestone: "30 天内完成第一阶段可验证成果",
    careerId: "",
    mbtiCode,
    learningEfficiency: getMbtiMeta(mbtiCode).efficiency,
    focus: 0.9,
    dailyHours: profile.freeHours || 2,
    topicId: topic.id,
    learnFromVaultId: null,
    createdAt: new Date().toISOString(),
    studyDays: 0,
    checkIns: 0,
    cardCount: 0,
    progress: 0,
    socialValue: 50,
    lastCheckIn: null,
    lastCardDate: null,
    streak: 0,
    todayDone: false,
    userTheory: 5,
    userPractice: 3,
    companion: initialCompanion(mbtiCode),
    frictionScore: 15,
  };
  instance.socialValue = calcSocialValue(
    instance.careerId || "ui-designer",
    instance.learningEfficiency,
    instance.progress,
    instance.cardCount,
    SOCIAL_EVENTS,
    0
  );
  return { instance, topic };
}

const boot = makeA(defaultProfile);
const bootTasks = syncTasks([boot.instance], []);

type Actions = {
  setProfile: (profile: Omit<UserProfile, "completed">) => void;
  setActive: (id: string) => void;
  createLineB: (input: {
    goal: string;
    milestone: string;
    careerId: string;
    mbtiCode: MbtiCode;
    dailyHours: number;
    focus: number;
    learningEfficiency?: number;
    learnFromVaultId?: string | null;
  }) => string | null;
  configureLine: (
    id: string,
    input: {
      goal?: string;
      milestone?: string;
      careerId?: string;
      mbtiCode?: MbtiCode;
      dailyHours?: number;
      focus?: number;
      learningEfficiency?: number;
      learnFromVaultId?: string | null;
    }
  ) => void;
  removeLineB: () => void;
  completeToday: (input: {
    instanceId: string;
    notes: { title?: string; body: string; kind: KnowledgeKind; tags?: string[] }[];
    /** 已确认处理昨日/趋势课题 */
    lessonAcknowledged?: boolean;
  }) => { ok: boolean; reason?: string; streak?: number; cardCount?: number };
  resolveEventTask: (
    taskId: string,
    card?: { title: string; body: string; kind: KnowledgeKind; tags: string[] }
  ) => {
    ok: boolean;
    reason?: string;
    valueGain?: number;
    outdatedCleared?: number;
    note?: string;
  };
  advanceDays: (instanceId: string, days: number) => void;
  undoAdvanceDays: (instanceId?: string) => { ok: boolean; reason?: string };
  clearDemoUndo: (instanceId?: string) => void;
  saveMbtiResult: (result: MbtiTestResult) => void;
  createVault: (name: string, description?: string) => string;
  updateVaultMeta: (vaultId: string, input: { name?: string; description?: string }) => void;
  deleteVault: (vaultId: string) => void;
  upsertVaultNote: (
    vaultId: string,
    note: Partial<VaultNote> & { id?: string; title: string; body: string }
  ) => string | null;
  deleteVaultNote: (vaultId: string, noteId: string) => void;
  addManualCard: (input: {
    instanceId: string;
    title: string;
    body: string;
    kind: KnowledgeKind;
    tags: string[];
  }) => { ok: boolean; reason?: string };
  toggleChecklistItem: (instanceId: string, itemId: string) => void;
  importBackup: (payload: {
    profile?: UserProfile;
    instances?: LifeInstance[];
    topics?: KnowledgeTopic[];
    vaults?: KnowledgeVault[];
    mbtiResult?: MbtiTestResult | null;
    eventTasks?: EventTask[];
  }) => { ok: boolean; reason?: string };
  patchCard: (
    cardId: string,
    patch: Partial<
      Pick<
        KnowledgeCard,
        | "useful"
        | "archived"
        | "title"
        | "body"
        | "tags"
        | "outdated"
        | "outdatedReason"
        | "portfolio"
      >
    >
  ) => void;
  /** 打卡卡一键收入自建库 */
  promoteCardToVault: (
    cardId: string,
    vaultId: string,
    folder?: string
  ) => { ok: boolean; noteId?: string; reason?: string };
  /** 趋势任务 → 明日复盘课题 */
  setNextLesson: (instanceId: string, prompt: string | null) => void;
  refresh: () => void;
  resetAll: () => void;
};

export const useApp = create<AppState & Actions>()(
  persist(
    (set, get) => ({
      schemaVersion: 8,
      profile: defaultProfile,
      activeId: boot.instance.id,
      instances: [boot.instance],
      topics: [boot.topic],
      vaults: [] as KnowledgeVault[],
      mbtiResult: null,
      socialEvents: SOCIAL_EVENTS,
      eventTasks: bootTasks,
      companionMessage: companionMsg(boot.instance, bootTasks),
      demoUndoStack: [],

      setProfile: (p) => {
        const profile = { ...p, completed: true };
        const first = get().instances[0];
        if (first && first.studyDays < 2) {
          get().configureLine(first.id, { dailyHours: p.freeHours });
        }
        set({ profile });
      },

      setActive: (id) => {
        const inst = get().instances.find((i) => i.id === id);
        if (!inst) return;
        set({
          activeId: id,
          companionMessage: companionMsg(inst, get().eventTasks),
        });
      },

      createLineB: (input) => {
        const state = get();
        if (state.instances.length >= 2) return null;
        const topic = emptyTopic(input.goal.trim(), input.careerId);
        const id = "inst-b";
        let inst: LifeInstance = {
          id,
          slot: "B",
          name: careerNameOf(input.careerId),
          goal: input.goal.trim(),
          milestone: input.milestone.trim() || "30 天内完成第一阶段成果",
          careerId: input.careerId,
          mbtiCode: input.mbtiCode,
          learningEfficiency: clampEfficiency(
            input.mbtiCode,
            input.learningEfficiency ?? getMbtiMeta(input.mbtiCode).efficiency
          ),
          focus: input.focus,
          dailyHours: input.dailyHours,
          topicId: topic.id,
          learnFromVaultId: input.learnFromVaultId ?? null,
          createdAt: new Date().toISOString(),
          studyDays: 0,
          checkIns: 0,
          cardCount: 0,
          progress: 0,
          socialValue: 50,
          lastCheckIn: null,
          lastCardDate: null,
          streak: 0,
          todayDone: false,
          userTheory: 5,
          userPractice: 3,
          companion: initialCompanion(input.mbtiCode),
          frictionScore: 18,
        };
        const tasks = syncTasks([...state.instances, inst], state.eventTasks);
        inst = recompute(inst, tasks);
        set({
          topics: [topic, ...state.topics],
          instances: [...state.instances, inst],
          eventTasks: tasks,
          activeId: id,
          companionMessage: companionMsg(inst, tasks),
        });
        return id;
      },

      configureLine: (id, input) => {
        const state = get();
        const inst = state.instances.find((i) => i.id === id);
        if (!inst) return;

        const mbtiCode = input.mbtiCode ?? inst.mbtiCode;
        const careerId = input.careerId ?? inst.careerId;
        const goal = input.goal?.trim() || inst.goal;
        const milestone = input.milestone?.trim() || inst.milestone;
        const dailyHours = input.dailyHours ?? inst.dailyHours;
        const focus = input.focus ?? inst.focus;
        const learningEfficiency =
          input.learningEfficiency ??
          (input.mbtiCode && input.mbtiCode !== inst.mbtiCode
            ? getMbtiMeta(input.mbtiCode).efficiency
            : inst.learningEfficiency);
        const learnFromVaultId =
          input.learnFromVaultId !== undefined
            ? input.learnFromVaultId
            : inst.learnFromVaultId ?? null;

        const topics = state.topics.map((t) =>
          t.id === inst.topicId
            ? {
                ...t,
                title: goal,
                description: `每日打卡沉淀 · 「${goal}」`,
                careerHint: careerId,
              }
            : t
        );

        let instances = state.instances.map((i) => {
          if (i.id !== id) return i;
          const next = {
            ...i,
            goal,
            milestone,
            careerId,
            mbtiCode,
            dailyHours,
            focus,
            learningEfficiency,
            learnFromVaultId,
            name: careerNameOf(careerId),
            companion:
              input.mbtiCode && input.mbtiCode !== i.mbtiCode
                ? initialCompanion(input.mbtiCode)
                : i.companion,
          };
          return next;
        });

        const keptTaskIds = new Set(
          instances.flatMap((i) => {
            if (!i.careerId) return [];
            const career = CAREERS.find((c) => c.id === i.careerId);
            return SOCIAL_EVENTS.filter(
              (e) => e.track === "all" || e.track === career?.track
            ).map((e) => `${e.id}-${i.id}`);
          })
        );
        let tasks = state.eventTasks.filter((t) => keptTaskIds.has(t.id) || t.resolved);
        tasks = syncTasks(instances, tasks);
        instances = instances.map((i) => recompute(i, tasks));

        set({
          topics,
          instances,
          eventTasks: tasks,
          companionMessage: companionMsg(
            instances.find((i) => i.id === state.activeId),
            tasks
          ),
        });
      },

      removeLineB: () => {
        const state = get();
        const kept = state.instances.filter((i) => i.slot !== "B");
        const keptIds = new Set(kept.map((i) => i.id));
        // 保留仍有卡片的主题，避免删掉平行身份时把昨天的知识一并清掉
        const topics = state.topics
          .filter(
            (t) =>
              kept.some((i) => i.topicId === t.id) ||
              t.cards.some((c) => !c.archived)
          )
          .map((t) =>
            kept.some((i) => i.topicId === t.id)
              ? t
              : {
                  ...t,
                  description: t.description.startsWith("历史沉淀")
                    ? t.description
                    : `历史沉淀 · ${t.title}`,
                }
          );
        const tasks = state.eventTasks.filter((t) =>
          keptIds.has(t.instanceId) || t.resolved
        );
        set({
          instances: kept.map((i) => recompute(i, tasks)),
          topics,
          eventTasks: tasks,
          activeId: kept[0]?.id ?? null,
          companionMessage: companionMsg(kept[0], tasks),
        });
      },

      completeToday: ({ instanceId, notes, lessonAcknowledged }) => {
        const state = get();
        const inst = state.instances.find((i) => i.id === instanceId);
        if (!inst) return { ok: false, reason: "目标不存在" };

        if (inst.nextLessonPrompt?.trim() && !lessonAcknowledged) {
          return {
            ok: false,
            reason: "请先确认并回应昨日/趋势课题，再保存今日复盘",
          };
        }

        const filled = notes
          .map((n) => ({
            ...n,
            body: n.body.trim(),
            title: (n.title ?? "").trim(),
          }))
          .filter((n) => n.body);

        if (!filled.length) {
          return { ok: false, reason: "至少写一条核心收获" };
        }

        if (
          inst.mbtiCode === "ESTP" &&
          filled.every((n) => n.kind === "concept")
        ) {
          return {
            ok: false,
            reason: "你当前的执行模式更适合先记做法或踩坑，别只填概念",
          };
        }

        const today = todayKey();
        const now = Date.now();
        const newCards: KnowledgeCard[] = filled.map((n, idx) => ({
          id: `card-${now}-${idx}`,
          title:
            n.title ||
            `${
              n.kind === "concept"
                ? "记概念"
                : n.kind === "practice"
                  ? "记做法"
                  : "记踩坑"
            } · ${inst.goal.slice(0, 12)}`,
          body: n.body,
          kind: n.kind,
          tags: (n.tags ?? []).map((t) => t.trim()).filter(Boolean),
          createdAt: new Date().toISOString(),
          outdated: false,
          instanceId,
        }));

        const topics = applyOutdated(
          state.topics.map((t) =>
            t.id === inst.topicId
              ? { ...t, cards: [...newCards, ...t.cards] }
              : t
          )
        );

        const already = inst.lastCheckIn === today;
        const streak = nextStreak(inst.lastCardDate, inst.streak ?? 0, today);
        const gain =
          (3.0 * inst.learningEfficiency * inst.focus + inst.dailyHours * 0.45) *
          (0.7 + 0.3 * Math.min(3, newCards.length));
        let friction = inst.frictionScore;
        if (inst.mbtiCode !== "ENFP") {
          friction = Math.min(90, Math.max(5, friction + (Math.random() > 0.6 ? 2 : -1)));
        }

        const career = CAREERS.find((c) => c.id === inst.careerId);
        const hasBuff = state.socialEvents.some(
          (e) =>
            e.valueImpact > 1.05 &&
            (e.track === "all" || e.track === career?.track)
        );

        let userTheory = inst.userTheory;
        let userPractice = inst.userPractice;
        for (const n of filled) {
          if (n.kind === "concept") userTheory = Math.min(100, userTheory + 2.4);
          else userTheory = Math.min(100, userTheory + 0.8);
          if (n.kind === "practice") userPractice = Math.min(100, userPractice + 2.8);
          else if (n.kind === "pitfall")
            userPractice = Math.min(100, userPractice + 1.6);
          else userPractice = Math.min(100, userPractice + 0.6);
        }

        const userProgress = Math.min(100, inst.progress + gain);
        const companion = advanceCompanion({
          companion: inst.companion,
          userProgress,
          mbti: inst.mbtiCode,
          hasBuff,
        });

        let nextInst = recompute(
          {
            ...inst,
            checkIns: inst.checkIns + 1,
            studyDays: already ? inst.studyDays : inst.studyDays + 1,
            cardCount: inst.cardCount + newCards.length,
            progress: userProgress,
            lastCheckIn: today,
            lastCardDate: today,
            streak,
            todayDone: true,
            userTheory,
            userPractice,
            companion,
            frictionScore: friction,
            nextLessonPrompt: null,
          },
          state.eventTasks
        );

        const instances = state.instances.map((i) =>
          i.id === instanceId ? nextInst : recompute(i, state.eventTasks)
        );

        set({
          topics,
          instances,
          companionMessage: companionMsg(nextInst, state.eventTasks),
        });
        return { ok: true, streak, cardCount: nextInst.cardCount };
      },

      resolveEventTask: (taskId, cardInput) => {
        const state = get();
        const task = state.eventTasks.find((t) => t.id === taskId);
        if (!task || task.resolved) {
          return { ok: false, reason: "任务不存在或已处理" };
        }
        const inst = state.instances.find((i) => i.id === task.instanceId);
        if (!inst) return { ok: false, reason: "身份不存在" };

        let topics = state.topics;
        let cardCountBump = 0;
        let outdatedCleared = 0;
        if (cardInput?.body.trim()) {
          const card: KnowledgeCard = {
            id: `card-${Date.now()}`,
            title: cardInput.title.trim(),
            body: cardInput.body.trim(),
            kind: cardInput.kind,
            tags: cardInput.tags,
            createdAt: new Date().toISOString(),
            outdated: false,
            instanceId: inst.id,
            eventId: task.eventId,
          };
          topics = applyOutdated(
            topics.map((t) =>
              t.id === inst.topicId ? { ...t, cards: [card, ...t.cards] } : t
            )
          );
          topics = topics.map((t) => ({
            ...t,
            cards: t.cards.map((c) => {
              if (c.instanceId === inst.id && c.outdated) {
                outdatedCleared += 1;
                return {
                  ...c,
                  outdated: false,
                  outdatedReason: undefined,
                  body: `${c.body}\n\n（已按最新动态更新 · ${todayKey()}）`,
                };
              }
              return c;
            }),
          }));
          cardCountBump = 1;
        }

        const valueGain = cardCountBump ? 4.5 : 1.5;
        const note = cardCountBump
          ? `社会价值 +${valueGain.toFixed(1)} · 写入 1 张应对卡${
              outdatedCleared ? ` · 清除 ${outdatedCleared} 张过时卡` : ""
            }`
          : `社会价值 +${valueGain.toFixed(1)} · 已关闭趋势任务`;

        const tasks = state.eventTasks.map((t) =>
          t.id === taskId ? { ...t, resolved: true } : t
        );
        const instances = state.instances.map((i) => {
          if (i.id !== inst.id) return recompute(i, tasks);
          return recompute(
            {
              ...i,
              cardCount: i.cardCount + cardCountBump,
              progress: Math.min(100, i.progress + valueGain),
              lastDecisionNote: note,
            },
            tasks
          );
        });

        set({
          eventTasks: tasks,
          topics,
          instances,
          companionMessage: companionMsg(
            instances.find((i) => i.id === state.activeId),
            tasks
          ),
        });
        return { ok: true, valueGain, outdatedCleared, note };
      },

      toggleChecklistItem: (instanceId, itemId) => {
        set({
          instances: get().instances.map((i) => {
            if (i.id !== instanceId) return i;
            const done = new Set(i.checklistDoneIds ?? []);
            if (done.has(itemId)) done.delete(itemId);
            else done.add(itemId);
            return { ...i, checklistDoneIds: [...done] };
          }),
        });
      },

      importBackup: (payload) => {
        if (!payload.instances?.length && !payload.topics?.length) {
          return { ok: false, reason: "备份内容为空或不完整" };
        }
        const state = get();
        const instances = (payload.instances ?? state.instances).map((i) =>
          recompute(
            {
              ...i,
              checklistDoneIds: i.checklistDoneIds ?? [],
              nextLessonPrompt: i.nextLessonPrompt ?? null,
              lastDecisionNote: i.lastDecisionNote ?? null,
            },
            payload.eventTasks ?? state.eventTasks
          )
        );
        const tasks = payload.eventTasks ?? state.eventTasks;
        set({
          profile: payload.profile ?? state.profile,
          instances,
          topics: applyOutdated(payload.topics ?? state.topics),
          vaults: payload.vaults ?? state.vaults,
          mbtiResult:
            payload.mbtiResult !== undefined
              ? payload.mbtiResult
              : state.mbtiResult,
          eventTasks: tasks,
          activeId: instances[0]?.id ?? state.activeId,
          companionMessage: companionMsg(instances[0], tasks),
        });
        return { ok: true };
      },

      advanceDays: (instanceId, days) => {
        const tasks = get().eventTasks;
        const current = get().instances.find((i) => i.id === instanceId);
        if (!current || days <= 0) return;
        const before: LifeInstance = JSON.parse(
          JSON.stringify(current)
        ) as LifeInstance;
        const instances = get().instances.map((i) => {
          if (i.id !== instanceId) return recompute(i, tasks);
          const gain = days * (1.4 * i.learningEfficiency * i.focus);
          return recompute(
            {
              ...i,
              studyDays: i.studyDays + days,
              checkIns: i.checkIns + days,
              cardCount: i.cardCount + Math.min(days, 10),
              progress: Math.min(100, i.progress + gain),
              userTheory: Math.min(100, i.userTheory + days * 0.8),
              userPractice: Math.min(100, i.userPractice + days * 1.0),
              companion: {
                ...i.companion,
                progress: Math.min(100, i.companion.progress + days * 1.5),
                theory: Math.min(100, i.companion.theory + days * 1.2),
                practice: Math.min(100, i.companion.practice + days),
              },
            },
            tasks
          );
        });
        const stateNow = get() as AppState & {
          demoUndo?: { instanceId: string; before: LifeInstance; days: number } | null;
        };
        const prevStack = stateNow.demoUndoStack?.length
          ? stateNow.demoUndoStack
          : stateNow.demoUndo
            ? [stateNow.demoUndo]
            : [];
        const stack = [...prevStack, { instanceId, before, days }].slice(-30);
        set({
          instances,
          demoUndoStack: stack,
          companionMessage: companionMsg(
            instances.find((i) => i.id === get().activeId),
            tasks
          ),
        });
      },

      undoAdvanceDays: (instanceId) => {
        const raw = get().demoUndoStack;
        const legacy = (
          get() as { demoUndo?: { instanceId: string; before: LifeInstance; days: number } | null }
        ).demoUndo;
        const stack = [...(raw ?? (legacy ? [legacy] : []))];
        if (!stack.length) return { ok: false, reason: "没有可撤回的演示" };

        let popAt = -1;
        for (let i = stack.length - 1; i >= 0; i--) {
          if (!instanceId || stack[i].instanceId === instanceId) {
            popAt = i;
            break;
          }
        }
        if (popAt < 0) {
          return { ok: false, reason: "当前身份没有可撤回的演示" };
        }

        const entry = stack[popAt];
        const nextStack = stack.filter((_, i) => i !== popAt);
        const tasks = get().eventTasks;
        const instances = get().instances.map((i) =>
          i.id === entry.instanceId
            ? recompute(entry.before, tasks)
            : recompute(i, tasks)
        );
        set({
          instances,
          demoUndoStack: nextStack,
          companionMessage: companionMsg(
            instances.find((i) => i.id === get().activeId),
            tasks
          ),
        });
        return { ok: true };
      },

      clearDemoUndo: (instanceId) => {
        const stack = get().demoUndoStack ?? [];
        set({
          demoUndoStack: instanceId
            ? stack.filter((e) => e.instanceId !== instanceId)
            : [],
        });
      },

      saveMbtiResult: (result) => {
        set({ mbtiResult: result });
        const active = get().instances.find((i) => i.id === get().activeId);
        if (active && active.studyDays < 3) {
          get().configureLine(active.id, {
            mbtiCode: result.code,
            learningEfficiency: getMbtiMeta(result.code).efficiency,
          });
        }
      },

      createVault: (name, description) => {
        const vault = createEmptyVault(name, description);
        set({ vaults: [vault, ...get().vaults] });
        return vault.id;
      },

      updateVaultMeta: (vaultId, input) => {
        set({
          vaults: get().vaults.map((v) =>
            v.id === vaultId
              ? {
                  ...v,
                  name: input.name?.trim() || v.name,
                  description:
                    input.description !== undefined
                      ? input.description.trim()
                      : v.description,
                }
              : v
          ),
        });
      },

      deleteVault: (vaultId) => {
        const instances = get().instances.map((i) =>
          i.learnFromVaultId === vaultId ? { ...i, learnFromVaultId: null } : i
        );
        set({
          vaults: get().vaults.filter((v) => v.id !== vaultId),
          instances,
        });
      },

      upsertVaultNote: (vaultId, noteInput) => {
        const state = get();
        const vault = state.vaults.find((v) => v.id === vaultId);
        if (!vault) return null;
        const now = new Date().toISOString();
        const title = noteInput.title.trim() || "未命名笔记";
        let noteId = noteInput.id;

        const vaults = state.vaults.map((v) => {
          if (v.id !== vaultId) return v;
          if (noteId) {
            return {
              ...v,
              notes: v.notes.map((n) =>
                n.id === noteId
                  ? {
                      ...n,
                      title,
                      body: noteInput.body,
                      folder: noteInput.folder ?? n.folder,
                      tags: noteInput.tags ?? n.tags,
                      sourceUrl:
                        noteInput.sourceUrl !== undefined
                          ? noteInput.sourceUrl || undefined
                          : n.sourceUrl,
                      updatedAt: now,
                    }
                  : n
              ),
            };
          }
          noteId = `note-${Date.now()}`;
          const created: VaultNote = {
            id: noteId,
            title,
            body: noteInput.body,
            folder: noteInput.folder?.trim() || "Inbox",
            tags: noteInput.tags ?? [],
            createdAt: now,
            updatedAt: now,
            sourceUrl: noteInput.sourceUrl || undefined,
          };
          return { ...v, notes: [created, ...v.notes] };
        });

        set({ vaults });
        return noteId ?? null;
      },

      deleteVaultNote: (vaultId, noteId) => {
        set({
          vaults: get().vaults.map((v) =>
            v.id === vaultId
              ? { ...v, notes: v.notes.filter((n) => n.id !== noteId) }
              : v
          ),
        });
      },

      addManualCard: ({ instanceId, title, body, kind, tags }) => {
        const state = get();
        const inst = state.instances.find((i) => i.id === instanceId);
        if (!inst) return { ok: false, reason: "路线不存在" };
        if (!body.trim()) return { ok: false, reason: "请先写一点内容" };
        const card: KnowledgeCard = {
          id: `card-manual-${Date.now()}`,
          title: title.trim() || `手动补充 · ${inst.goal.slice(0, 12)}`,
          body: body.trim(),
          kind,
          tags: tags.map((t) => t.trim()).filter(Boolean),
          createdAt: new Date().toISOString(),
          outdated: false,
          instanceId,
        };
        const topics = applyOutdated(
          state.topics.map((t) =>
            t.id === inst.topicId ? { ...t, cards: [card, ...t.cards] } : t
          )
        );
        const instances = state.instances.map((i) =>
          i.id === instanceId
            ? recompute({ ...i, cardCount: i.cardCount + 1 }, state.eventTasks)
            : i
        );
        set({ topics, instances });
        return { ok: true };
      },

      patchCard: (cardId, patch) => {
        set({
          topics: get().topics.map((t) => ({
            ...t,
            cards: t.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
          })),
        });
      },

      promoteCardToVault: (cardId, vaultId, folder = "打卡沉淀") => {
        const state = get();
        const vault = state.vaults.find((v) => v.id === vaultId);
        if (!vault) return { ok: false, reason: "自建库不存在，请先建一个库" };
        let card: KnowledgeCard | undefined;
        for (const t of state.topics) {
          card = t.cards.find((c) => c.id === cardId);
          if (card) break;
        }
        if (!card) return { ok: false, reason: "找不到这张卡" };
        const noteId = get().upsertVaultNote(vaultId, {
          title: card.title,
          body: `${card.body}\n\n---\n\n来自打卡资产 · ${card.kind}\n`,
          folder,
          tags: [...(card.tags ?? []), "打卡沉淀"],
        });
        if (!noteId) return { ok: false, reason: "写入失败" };
        return { ok: true, noteId };
      },

      setNextLesson: (instanceId, prompt) => {
        set({
          instances: get().instances.map((i) =>
            i.id === instanceId ? { ...i, nextLessonPrompt: prompt } : i
          ),
        });
      },

      refresh: () => {
        const state = get();
        const mergedTopics = importLegacyTopics(state.topics ?? []);
        // migrate older persisted shapes
        const instances = state.instances.map((raw) => {
          const i = raw as LifeInstance;
          const fixed: LifeInstance = {
            ...i,
            milestone: i.milestone || "30 天内完成第一阶段可验证成果",
            focus: i.focus ?? 0.9,
            userTheory: i.userTheory ?? 5,
            userPractice: i.userPractice ?? 3,
            frictionScore: i.frictionScore ?? 15,
            companion: i.companion ?? initialCompanion(i.mbtiCode),
            learnFromVaultId: i.learnFromVaultId ?? null,
            nextLessonPrompt: i.nextLessonPrompt ?? null,
            checklistDoneIds: i.checklistDoneIds ?? [],
            lastDecisionNote: i.lastDecisionNote ?? null,
            streak: i.streak ?? (i.lastCardDate ? Math.max(1, i.studyDays || 1) : 0),
            name:
              i.careerId
                ? careerNameOf(i.careerId)
                : i.name?.includes("副本") || i.name?.includes("平行的你 ·")
                  ? "探索者"
                  : i.name || "探索者",
          };
          return recompute(fixed, state.eventTasks);
        });
        const tasks = syncTasks(instances, state.eventTasks).map((t) => {
          const ev = SOCIAL_EVENTS.find((e) => e.id === t.eventId);
          if (!ev) return t;
          return {
            ...t,
            title: ev.title,
            detail: ev.action,
            penaltyPerDay: ev.valueImpact < 1 ? 4 : 2,
          };
        });
        set({
          schemaVersion: 8,
          eventTasks: tasks,
          topics: applyOutdated(mergedTopics),
          vaults: state.vaults ?? [],
          instances: instances.map((i) => recompute(i, tasks)),
          socialEvents: SOCIAL_EVENTS,
          demoUndoStack: (() => {
            const stack = state.demoUndoStack;
            if (stack?.length) return stack;
            const legacy = (
              state as { demoUndo?: { instanceId: string; before: LifeInstance; days: number } | null }
            ).demoUndo;
            return legacy ? [legacy] : [];
          })(),
          companionMessage: companionMsg(
            instances.find((i) => i.id === state.activeId),
            tasks
          ),
        });
      },

      resetAll: () => {
        const profile = defaultProfile;
        const b = makeA(profile);
        const tasks = syncTasks([b.instance], []);
        set({
          schemaVersion: 8,
          profile,
          activeId: b.instance.id,
          instances: [b.instance],
          topics: [b.topic],
          vaults: [],
          mbtiResult: null,
          socialEvents: SOCIAL_EVENTS,
          eventTasks: tasks,
          companionMessage: companionMsg(b.instance, tasks),
          demoUndoStack: [],
        });
      },
    }),
    { name: "morelife-one-v7" }
  )
);

/** @deprecated 请从 `@/lib/data` 或 `@/lib/selectors` 导入 */
export { getCareer };

export function getActive(state: AppState) {
  return state.instances.find((i) => i.id === state.activeId) ?? state.instances[0];
}
