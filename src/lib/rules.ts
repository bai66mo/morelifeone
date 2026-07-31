import type { MbtiCode, KnowledgeKind } from "./types";
import { getMbtiMeta } from "./mbti";

export interface DailyRule {
  code: MbtiCode;
  title: string;
  rule: string;
  preferredKind: KnowledgeKind;
  /** 打卡前必须满足的提示 */
  gate: string;
}

const RULES: Partial<Record<MbtiCode, Omit<DailyRule, "code">>> = {
  ISTJ: {
    title: "清单执行",
    rule: "必须按顺序完成：热身 → 主练 → 产卡。不可跳步。",
    preferredKind: "practice",
    gate: "先写清今日三步清单，再开始主练。",
  },
  INTJ: {
    title: "模型优先",
    rule: "先产出一张概念/模型卡，再计进度。",
    preferredKind: "concept",
    gate: "用一句话画出：输入 → 过程 → 输出。",
  },
  ENTJ: {
    title: "唯一 KPI",
    rule: "今天只允许一个可验收结果，写进实操卡。",
    preferredKind: "practice",
    gate: "写下今日唯一 KPI 再开练。",
  },
  INTP: {
    title: "原理停损",
    rule: "可研究，但必须在产卡时写下停损结论，禁止只收藏不产出。",
    preferredKind: "concept",
    gate: "设定 40 分钟研究上限，到点必须写卡。",
  },
  ENFP: {
    title: "单线点火",
    rule: "今天只能追一条学习线；想换题可以，但旧线作废不计卡。",
    preferredKind: "practice",
    gate: "选定今日唯一主题，写在卡片标题里。",
  },
  ESTP: {
    title: "先打一发",
    rule: "先最小实战，再补避坑卡；禁止纯理论打卡。",
    preferredKind: "pitfall",
    gate: "先做一个 15 分钟最小实验。",
  },
  ISFP: {
    title: "体感手记",
    rule: "卡片必须包含「我看见/摸到了什么」。",
    preferredKind: "practice",
    gate: "打开作品或素材，先感受再命名。",
  },
  INFJ: {
    title: "意义对齐",
    rule: "卡片需写清「这和我的目标有何连接」。",
    preferredKind: "concept",
    gate: "先回答：今天学的东西服务哪个目标？",
  },
};

const FALLBACK: Omit<DailyRule, "code"> = {
  title: "最小产出",
  rule: "完成专注块后，必须提炼 1 张知识卡才算通关今日。",
  preferredKind: "practice",
  gate: "准备好把今天的收获写成一张卡。",
};

export function getDailyRule(code: MbtiCode): DailyRule {
  const base = RULES[code] ?? FALLBACK;
  return { code, ...base };
}

export function shadowNudge(input: {
  mbti: MbtiCode;
  goal: string;
  hasTodayCard: boolean;
  pendingEvents: number;
  cardCount: number;
  studyDays: number;
}): string {
  const meta = getMbtiMeta(input.mbti);
  const rule = getDailyRule(input.mbti);

  if (input.pendingEvents > 0) {
    return `【${meta.code}】有 ${input.pendingEvents} 件社会事件要你反应。更新过期卡，或接受社会价值下滑——别装没看见。`;
  }
  if (input.hasTodayCard) {
    return `【${meta.code}·${meta.alias}】今日卡已入库。库里已有 ${input.cardCount} 张。明天同一时间，我还在。`;
  }
  if (input.studyDays === 0) {
    return `【${meta.code}】我们刚开线：${input.goal}。规则是「${rule.title}」——${rule.gate}`;
  }
  return `【${meta.code}·${meta.alias}】还没产今日卡。${rule.rule} 不产卡，今日不算数。`;
}

export function todayLesson(goal: string, dayIndex: number): {
  title: string;
  prompt: string;
} {
  const label =
    !goal || goal === "设定你的发展目标" ? "今日练习" : goal;
  const lessons = [
    { title: `${label} · 最小可练单元`, prompt: `围绕「${label}」，今天只推进能在 25 分钟做完的一小块。` },
    { title: `${label} · 卡点与绕法`, prompt: `围绕「${label}」，记下卡住的点，并试一种绕法。` },
    { title: `${label} · 可复述概念`, prompt: `围绕「${label}」，用自己的话讲清一个小概念。` },
    { title: `${label} · 可交付步骤`, prompt: `围绕「${label}」，写出能重复做一遍的步骤。` },
    { title: `${label} · 对照复盘`, prompt: `围绕「${label}」，对比昨天和今天，留下一条经验。` },
  ];
  return lessons[dayIndex % lessons.length];
}
