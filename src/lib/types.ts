export type AttrKey = "logic" | "sense" | "grit" | "create" | "comms";

export type MbtiCode =
  | "ISTJ"
  | "INTJ"
  | "ENTJ"
  | "INFJ"
  | "ENFP"
  | "ISFP"
  | "ESTP"
  | "INTP"
  | "ISFJ"
  | "ESFJ"
  | "ISTP"
  | "ESTJ"
  | "ENFJ"
  | "INFP"
  | "ESFP"
  | "ENTP";

export type KnowledgeKind = "concept" | "practice" | "pitfall";
export type InstanceSlot = "A" | "B";
export type CompanionPhase = "novice" | "bottleneck" | "insight" | "mastery";

export interface Career {
  id: string;
  name: string;
  tagline: string;
  track: "ai" | "media" | "commerce" | "design" | "tech";
  attrs: Record<AttrKey, number>;
  rising: boolean;
  /** 搜索别名（如 agent、智能体） */
  aliases?: string[];
}

export interface UserProfile {
  name: string;
  identity: string;
  painPoint: string;
  freeHours: number;
  completed: boolean;
}

export interface KnowledgeCard {
  id: string;
  title: string;
  body: string;
  kind: KnowledgeKind;
  tags: string[];
  createdAt: string;
  outdated: boolean;
  outdatedReason?: string;
  instanceId?: string;
  eventId?: string;
  /** 用户标记「有用」 */
  useful?: boolean;
  archived?: boolean;
  /** 可放进作品集 */
  portfolio?: boolean;
}

export interface KnowledgeTopic {
  id: string;
  title: string;
  description: string;
  careerHint?: string;
  cards: KnowledgeCard[];
  createdAt: string;
}

/** Obsidian 风格自建知识库中的笔记 */
export interface VaultNote {
  id: string;
  title: string;
  body: string;
  folder: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  /** 网页导入来源 URL（有值则显示为链接型笔记） */
  sourceUrl?: string;
}

/** 用户自建知识库（可被其他发展路线引用学习） */
export interface KnowledgeVault {
  id: string;
  name: string;
  description: string;
  notes: VaultNote[];
  createdAt: string;
}

export interface SocialEvent {
  id: string;
  title: string;
  summary: string;
  /** 原文可展开摘要 / 要点 */
  body: string;
  track: Career["track"] | "all";
  valueImpact: number;
  type: "policy" | "market" | "tech" | "risk";
  date: string;
  /** 原文链接（可点击打开） */
  sourceUrl: string;
  /** 来源媒体 / 机构 */
  sourceName: string;
  outdatedTags?: string[];
  action: string;
}

export interface EventTask {
  id: string;
  eventId: string;
  instanceId: string;
  title: string;
  detail: string;
  createdAt: string;
  resolved: boolean;
  penaltyPerDay: number;
}

export interface CompanionState {
  progress: number;
  theory: number;
  practice: number;
  phase: CompanionPhase;
  message: string;
}

export interface LifeInstance {
  id: string;
  slot: InstanceSlot;
  name: string;
  goal: string;
  /** 阶段性目标（中期可验证结果） */
  milestone: string;
  careerId: string;
  mbtiCode: MbtiCode;
  learningEfficiency: number;
  /** 专注度 0.4-1.2 */
  focus: number;
  dailyHours: number;
  topicId: string;
  /** 若设置，今日学习材料来自此自建知识库 */
  learnFromVaultId: string | null;
  createdAt: string;
  studyDays: number;
  checkIns: number;
  cardCount: number;
  progress: number;
  /** 市场价值指数 0-100 */
  socialValue: number;
  lastCheckIn: string | null;
  lastCardDate: string | null;
  /** 连续产卡天数 */
  streak: number;
  todayDone: boolean;
  userTheory: number;
  userPractice: number;
  companion: CompanionState;
  /** 模式适配摩擦 0-100 */
  frictionScore: number;
  /** 明日复盘课题（可由趋势任务写入） */
  nextLessonPrompt?: string | null;
  /** 30 天里程碑已勾选 id */
  checklistDoneIds?: string[];
  /** 最近一次处理趋势带来的价值变化说明 */
  lastDecisionNote?: string | null;
}

export interface MbtiTestResult {
  code: MbtiCode;
  testedAt: string;
  scores: {
    E: number;
    I: number;
    S: number;
    N: number;
    T: number;
    F: number;
    J: number;
    P: number;
  };
}

export interface SimulateResult {
  months: number;
  marketOutlook: "high" | "mid" | "low" | "risk";
  sustainable: "ok" | "tight" | "burnout";
  summary: string;
  tips: string[];
}

export interface AppState {
  /** 持久化结构版本，便于迁移与 changelog */
  schemaVersion: number;
  profile: UserProfile;
  activeId: string | null;
  instances: LifeInstance[];
  /** 每日打卡形成的学习知识库（按路线） */
  topics: KnowledgeTopic[];
  /** 用户自建的 Obsidian 风格知识库 */
  vaults: KnowledgeVault[];
  mbtiResult: MbtiTestResult | null;
  socialEvents: SocialEvent[];
  eventTasks: EventTask[];
  companionMessage: string;
  /** 演示加速撤回栈（后进先出，可多次撤回） */
  demoUndoStack: { instanceId: string; before: LifeInstance; days: number }[];
}

export const IDENTITY_OPTIONS = [
  "在校学生",
  "职场新人",
  "转行探索者",
  "自由职业者",
  "创业者",
];

export const PAIN_OPTIONS = [
  "不知道该学什么",
  "坚持不下去",
  "投入时间却没结果",
  "害怕被时代淘汰",
  "目标太大无从下手",
];
