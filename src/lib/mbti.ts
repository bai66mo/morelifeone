import type { MbtiCode, Career, SocialEvent, KnowledgeTopic } from "./types";
import { CAREERS, getCareer } from "./data";

export interface MbtiMeta {
  code: MbtiCode;
  alias: string;
  /** 该人格推荐学习效率（中心值） */
  efficiency: number;
  /** 允许微调的区间 */
  efficiencyRange: [number, number];
  blurb: string;
  style: string;
}

export const MBTI_META: MbtiMeta[] = [
  { code: "ISTJ", alias: "自律执行者", efficiency: 1.05, efficiencyRange: [0.95, 1.15], blurb: "清单驱动、稳定输出", style: "严格计划、先做再优化" },
  { code: "ISFJ", alias: "稳健守护者", efficiency: 0.98, efficiencyRange: [0.88, 1.08], blurb: "踏实细致、怕出错", style: "小步确认、注重质量" },
  { code: "ISTP", alias: "实操工匠", efficiency: 0.95, efficiencyRange: [0.85, 1.1], blurb: "动手试错、厌恶空谈", style: "边做边学" },
  { code: "ISFP", alias: "感官手艺人", efficiency: 0.9, efficiencyRange: [0.78, 1.05], blurb: "体感与审美优先", style: "少理论、多练习" },
  { code: "INTJ", alias: "战略建筑师", efficiency: 1.08, efficiencyRange: [0.95, 1.2], blurb: "系统拆解、长线规划", style: "先建模型再执行" },
  { code: "INTP", alias: "原理拆解者", efficiency: 0.92, efficiencyRange: [0.75, 1.1], blurb: "深挖原理、易过度研究", style: "搞清为什么再推进" },
  { code: "INFJ", alias: "意义向导", efficiency: 0.96, efficiencyRange: [0.85, 1.1], blurb: "意义感驱动", style: "对齐目的再行动" },
  { code: "INFP", alias: "价值探索者", efficiency: 0.88, efficiencyRange: [0.7, 1.05], blurb: "理想驱动、节奏弹性", style: "兴趣点燃后再结构化" },
  { code: "ESTJ", alias: "结果指挥官", efficiency: 1.1, efficiencyRange: [1.0, 1.2], blurb: "目标与交付导向", style: "KPI 驱动" },
  { code: "ESFJ", alias: "协作组织者", efficiency: 0.97, efficiencyRange: [0.88, 1.1], blurb: "外部反馈增强动力", style: "对账进度、寻求确认" },
  { code: "ESTP", alias: "实战突击手", efficiency: 1.0, efficiencyRange: [0.88, 1.15], blurb: "立刻下场验证", style: "最小实战优先" },
  { code: "ESFP", alias: "现场感知者", efficiency: 0.9, efficiencyRange: [0.75, 1.05], blurb: "现场感与互动", style: "玩中学、要即时反馈" },
  { code: "ENTJ", alias: "执行统帅", efficiency: 1.12, efficiencyRange: [1.0, 1.2], blurb: "强推进、结果闭环", style: "今日唯一 KPI" },
  { code: "ENTP", alias: "可能性猎人", efficiency: 0.93, efficiencyRange: [0.75, 1.12], blurb: "点子多、需防分心", style: "限今日一条线" },
  { code: "ENFJ", alias: "成长教练", efficiency: 1.0, efficiencyRange: [0.9, 1.12], blurb: "带动与意义并行", style: "目标+情绪双轨" },
  { code: "ENFP", alias: "灵感点火器", efficiency: 0.86, efficiencyRange: [0.7, 1.05], blurb: "热情高、易跳线", style: "先点燃，再收束" },
];

export function getMbtiMeta(code: MbtiCode) {
  return MBTI_META.find((m) => m.code === code) ?? MBTI_META[0];
}

export function clampEfficiency(code: MbtiCode, value: number) {
  const meta = getMbtiMeta(code);
  return Math.min(meta.efficiencyRange[1], Math.max(meta.efficiencyRange[0], value));
}

export function careerById(id: string): Career | undefined {
  return getCareer(id);
}

export function calcSocialValue(
  careerId: string,
  efficiency: number,
  progress: number,
  cardCount: number,
  events: SocialEvent[],
  unresolvedPenalty = 0
) {
  const career = careerId ? careerById(careerId) : undefined;
  let base = 35 + efficiency * 22 + progress * 0.2 + Math.min(25, cardCount * 1.8);
  if (career?.rising) base += 8;

  const impacts = events.filter(
    (e) => e.track === "all" || (career && e.track === career.track)
  );
  for (const e of impacts) {
    base *= e.valueImpact;
  }
  base -= unresolvedPenalty;
  return Math.max(5, Math.min(100, Math.round(base)));
}

export function weekReady(studyDays: number) {
  return studyDays >= 7;
}

export function monthReady(studyDays: number) {
  return studyDays >= 30;
}

export function canOpenB(instances: unknown[]) {
  return instances.length < 2;
}

export function compareLevel(instances: { studyDays: number }[]) {
  if (instances.length < 2) return "none" as const;
  const days = instances.map((i) => i.studyDays);
  if (days.every((d) => d >= 30)) return "month" as const;
  if (days.every((d) => d >= 7)) return "week" as const;
  return "early" as const;
}

/** 开局不预置知识卡——库靠打卡沉淀 */
export function emptyTopic(goal: string, careerId?: string): KnowledgeTopic {
  return {
    id: `topic-${Date.now()}`,
    title: goal,
    description: `围绕「${goal}」边学边沉淀的知识库`,
    careerHint: careerId,
    createdAt: new Date().toISOString(),
    cards: [],
  };
}

/** 学习场景化 MBTI 题库 */
export type MbtiDim = "E" | "I" | "S" | "N" | "T" | "F" | "J" | "P";

export type MbtiQuestion = {
  id: string;
  text: string;
  a: { label: string; hint: string; icon: string; dim: MbtiDim };
  b: { label: string; hint: string; icon: string; dim: MbtiDim };
};

export const MBTI_QUESTIONS: MbtiQuestion[] = [
  {
    id: "q1",
    text: "当你面对一个全新的复杂概念（比如 AI 绘画）时，你的第一反应是？",
    a: {
      label: "找人聊清楚",
      hint: "找社群、找大佬讨论，在交流中理清思路",
      icon: "聊",
      dim: "E",
    },
    b: {
      label: "先自己啃透",
      hint: "自己查文档、看教程，消化后再交流",
      icon: "思",
      dim: "I",
    },
  },
  {
    id: "q2",
    text: "开始学一项新技能时，你更想先抓住什么？",
    a: {
      label: "能上手的步骤",
      hint: "具体操作、案例、马上能跟着做的清单",
      icon: "步",
      dim: "S",
    },
    b: {
      label: "背后的模式",
      hint: "原理、框架、以后能迁移的可能性",
      icon: "模",
      dim: "N",
    },
  },
  {
    id: "q3",
    text: "学习计划执行到一半，突然遇到很难攻克的技术瓶颈，你会？",
    a: {
      label: "拆解死磕",
      hint: "分析原因，调整计划，咬牙推进到解决",
      icon: "析",
      dim: "T",
    },
    b: {
      label: "先缓一缓",
      hint: "情绪下来再说；也许换个节奏更有效",
      icon: "缓",
      dim: "F",
    },
  },
  {
    id: "q4",
    text: "周末原本计划学习，但朋友突然约饭，你会？",
    a: {
      label: "守住计划",
      hint: "拒绝或改期，今天的学习安排不能乱",
      icon: "计",
      dim: "J",
    },
    b: {
      label: "先去聚会",
      hint: "去吧，灵感有时就在饭桌上冒出来",
      icon: "聚",
      dim: "P",
    },
  },
  {
    id: "q5",
    text: "学完一课后，你更习惯怎么巩固？",
    a: {
      label: "讲给别人听",
      hint: "分享、答疑、在互动里检验自己懂了没有",
      icon: "讲",
      dim: "E",
    },
    b: {
      label: "安静复盘",
      hint: "自己整理笔记、画结构，想明白再开口",
      icon: "整",
      dim: "I",
    },
  },
  {
    id: "q6",
    text: "记学习笔记时，你更常写下什么？",
    a: {
      label: "事实与操作",
      hint: "参数、步骤、容易踩坑的细节",
      icon: "细",
      dim: "S",
    },
    b: {
      label: "灵感与联系",
      hint: "联想、类比、和别的知识怎么串起来",
      icon: "联",
      dim: "N",
    },
  },
  {
    id: "q7",
    text: "怎么判断「今天学得值」？",
    a: {
      label: "看硬指标",
      hint: "做完了几题、跑通了什么、有没有可交付结果",
      icon: "标",
      dim: "T",
    },
    b: {
      label: "看内心感觉",
      hint: "有没有成就感、是否更有方向、意义感",
      icon: "感",
      dim: "F",
    },
  },
  {
    id: "q8",
    text: "面对一个学习截止日期，你通常？",
    a: {
      label: "提前做完",
      hint: "拆日程、提前收尾，留出缓冲再放松",
      icon: "前",
      dim: "J",
    },
    b: {
      label: "临近冲刺",
      hint: "在压力下爆发力更强，最后关头推进",
      icon: "冲",
      dim: "P",
    },
  },
];

export type MbtiAnswer = {
  side: "a" | "b";
  /** 1 比较符合 · 2 符合 · 3 非常符合 */
  weight: 1 | 2 | 3;
};

export function scoreMbti(
  answers: Record<string, MbtiAnswer | "a" | "b">
): { code: MbtiCode; scores: MbtiTestResultScores; lean: Record<string, number> } {
  const scores = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
  for (const q of MBTI_QUESTIONS) {
    const raw = answers[q.id];
    if (!raw) continue;
    const side = typeof raw === "string" ? raw : raw.side;
    const weight = typeof raw === "string" ? 2 : raw.weight;
    const dim = side === "a" ? q.a.dim : q.b.dim;
    scores[dim] += weight;
  }
  const code = `${scores.E >= scores.I ? "E" : "I"}${
    scores.S >= scores.N ? "S" : "N"
  }${scores.T >= scores.F ? "T" : "F"}${scores.J >= scores.P ? "J" : "P"}` as MbtiCode;

  const leanPct = (x: number, y: number) =>
    x + y === 0 ? 50 : Math.round((x / (x + y)) * 100);

  const lean = {
    E: leanPct(scores.E, scores.I),
    I: leanPct(scores.I, scores.E),
    S: leanPct(scores.S, scores.N),
    N: leanPct(scores.N, scores.S),
    T: leanPct(scores.T, scores.F),
    F: leanPct(scores.F, scores.T),
    J: leanPct(scores.J, scores.P),
    P: leanPct(scores.P, scores.J),
  };

  return { code, scores, lean };
}

type MbtiTestResultScores = {
  E: number;
  I: number;
  S: number;
  N: number;
  T: number;
  F: number;
  J: number;
  P: number;
};

export { CAREERS };
