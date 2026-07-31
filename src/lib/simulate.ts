import type {
  Career,
  SocialEvent,
  SimulateResult,
  MbtiCode,
  CompanionPhase,
  CompanionState,
} from "./types";
import { getMbtiMeta } from "./mbti";
import { getDailyRule } from "./rules";

export function simulatePath(input: {
  dailyHours: number;
  focus: number;
  efficiency: number;
  career?: Career;
  events: SocialEvent[];
  targetMonths?: number;
}): SimulateResult {
  const effective = input.dailyHours * input.focus * input.efficiency;
  let baseHours = 150;
  if (input.career?.rising) baseHours *= 0.9;

  let months = baseHours / Math.max(effective * 30, 0.4);
  const trackEvents = input.events.filter(
    (e) => e.track === "all" || e.track === input.career?.track
  );
  const compress = trackEvents.reduce((a, e) => a * e.valueImpact, 1);
  // valueImpact >1 shortens perceived time to value; <1 lengthens
  months = months / Math.max(0.7, Math.min(1.3, compress));
  months = Math.max(1.2, Math.min(36, months));

  const weekly = input.dailyHours * 7;
  let sustainable: SimulateResult["sustainable"] = "ok";
  if (weekly >= 28 || (input.dailyHours >= 5 && input.focus >= 1.05)) {
    sustainable = "burnout";
  } else if (weekly >= 18) sustainable = "tight";

  let marketOutlook: SimulateResult["marketOutlook"] = "mid";
  const hasUp = trackEvents.some((e) => e.valueImpact > 1.05);
  const hasDown = trackEvents.some((e) => e.valueImpact < 0.95);
  if (effective < 1.2) marketOutlook = "risk";
  else if (hasDown && input.focus < 0.9) marketOutlook = "low";
  else if (hasUp && effective >= 2.2) marketOutlook = "high";
  else if (effective >= 2.8) marketOutlook = "high";
  else if (effective < 1.6) marketOutlook = "low";

  const tips: string[] = [];
  if (marketOutlook === "risk") {
    tips.push("按当前投入，达成速度偏慢，该技能的市场窗口可能被别人抢先。");
  }
  if (hasUp) tips.push("相关方向有利好信号，适当加码可能赶上需求上升期。");
  if (hasDown) tips.push("存在行业调整风险，建议边学边确认差异化壁垒。");
  if (sustainable === "burnout") {
    tips.push("节奏过满，容易坚持不下去：建议保留休息日。");
  } else if (sustainable === "tight") {
    tips.push("节奏偏紧，可用「高强度 5 天 + 轻松 2 天」循环。");
  }
  if (input.targetMonths && months > input.targetMonths * 1.3) {
    tips.push(
      `预计约 ${months.toFixed(1)} 个月，超出你设的 ${input.targetMonths} 个月里程碑，可加时长或缩小目标。`
    );
  }

  const outlookText = {
    high: "市场需求偏强",
    mid: "市场需求中等",
    low: "市场需求偏弱",
    risk: "投入过低，易错失窗口",
  }[marketOutlook];

  const sustainText = {
    ok: "节奏可持续",
    tight: "节奏偏紧",
    burnout: "有透支风险",
  }[sustainable];

  return {
    months: Number(months.toFixed(1)),
    marketOutlook,
    sustainable,
    summary: `预计约 ${months.toFixed(1)} 个月达成。${outlookText}。${sustainText}。`,
    tips,
  };
}

export function phaseFromProgress(p: number): CompanionPhase {
  if (p < 20) return "novice";
  if (p < 55) return "bottleneck";
  if (p < 85) return "insight";
  return "mastery";
}

export const PHASE_LABEL: Record<CompanionPhase, string> = {
  novice: "新手期",
  bottleneck: "瓶颈期",
  insight: "突破期",
  mastery: "熟练期",
};

export function initialCompanion(mbti: MbtiCode): CompanionState {
  const rule = getDailyRule(mbti);
  return {
    progress: 6,
    theory: 8,
    practice: 4,
    phase: "novice",
    message: `我会按「${rule.title}」的方式和你一起推进。今天先完成最小一步。`,
  };
}

export function advanceCompanion(input: {
  companion: CompanionState;
  userProgress: number;
  mbti: MbtiCode;
  hasBuff: boolean;
}): CompanionState {
  const { companion, userProgress, mbti, hasBuff } = input;
  let gain = 1.8;
  if (companion.phase === "novice") gain = 2.4;
  if (companion.phase === "bottleneck") gain = 0.85;
  if (companion.phase === "insight") gain = 3.1;
  if (companion.phase === "mastery") gain = 1.1;
  if (hasBuff) gain *= 1.12;

  const lag = companion.progress - userProgress;
  if (lag > 12) gain *= 0.7;
  else if (userProgress > companion.progress) gain *= 1.2;

  const meta = getMbtiMeta(mbti);
  const progress = Math.min(100, companion.progress + gain);
  const phase = phaseFromProgress(progress);
  const theory = Math.min(
    100,
    companion.theory + gain * (meta.efficiency >= 1 ? 1.15 : 1)
  );
  const practice = Math.min(100, companion.practice + gain * 0.9);

  let message = `【学习伴侣】进度来到 ${progress.toFixed(0)}%，当前处于${PHASE_LABEL[phase]}。`;
  if (phase === "bottleneck") {
    message = "我也卡在瓶颈了。这很正常——把卡点写成笔记，就是在突破。";
  } else if (phase === "insight") {
    message = "最近有点开窍。趁热把做法记下来，别让灵感溜走。";
  } else if (userProgress > companion.progress) {
    message = "你今天走在我前面了。保持这个节奏。";
  }

  return { progress, theory, practice, phase, message };
}

export function buildFitReport(input: {
  mbti: MbtiCode;
  friction: number;
  checkIns: number;
  painPoint: string;
}) {
  const meta = getMbtiMeta(input.mbti);
  const rule = getDailyRule(input.mbti);
  const score = Math.max(
    25,
    Math.min(98, 86 - input.friction * 0.5 + Math.min(input.checkIns, 12))
  );
  let level: "高" | "中" | "低" = "高";
  if (input.friction >= 55) level = "低";
  else if (input.friction >= 30) level = "中";

  const suggestions: string[] = [];
  if (level === "低") {
    suggestions.push(`当前「${meta.alias}」模式内耗偏高，可换更贴近你习惯的执行风格试试。`);
  } else if (level === "中") {
    suggestions.push(`「${rule.title}」部分有效：保留框架，减少每日强制项。`);
  } else {
    suggestions.push(`「${meta.alias}」与你较合拍，可再坚持 1–2 周观察稳定性。`);
  }
  if (input.painPoint.includes("坚持") && input.mbti !== "ISTJ") {
    suggestions.push("你的痛点是坚持，可短期切换更结构化的执行模式。");
  }

  return {
    score,
    level,
    summary:
      level === "低"
        ? `适配度 ${score}：当前模式可能造成内耗。`
        : level === "中"
          ? `适配度 ${score}：有帮助，也有摩擦。`
          : `适配度 ${score}：执行模式运行顺畅。`,
    suggestions,
  };
}
