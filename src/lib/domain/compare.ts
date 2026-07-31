import type { LifeInstance } from "../types";
import { getCareer } from "../data";
import { identityLabel } from "../identity";

export type CompareVerdict = {
  continueId: string;
  continueLabel: string;
  pauseId: string;
  pauseLabel: string;
  summary: string;
  reason: string;
  confidence: "low" | "mid" | "high";
};

function score(inst: LifeInstance) {
  const careerBoost = getCareer(inst.careerId)?.rising ? 8 : 0;
  return (
    inst.studyDays * 2 +
    inst.cardCount * 3 +
    inst.progress * 0.4 +
    inst.socialValue * 0.35 +
    inst.streak * 4 +
    careerBoost -
    inst.frictionScore * 0.15
  );
}

/** 两条平行身份的周结论：哪条更值得继续 */
export function buildCompareVerdict(
  a: LifeInstance,
  b: LifeInstance
): CompareVerdict {
  const sa = score(a);
  const sb = score(b);
  const early = a.studyDays < 7 || b.studyDays < 7;
  const continueInst = sa >= sb ? a : b;
  const pauseInst = sa >= sb ? b : a;
  const gap = Math.abs(sa - sb);

  const confidence = early ? "low" : gap > 25 ? "high" : "mid";
  const continueLabel = identityLabel(continueInst);
  const pauseLabel = identityLabel(pauseInst);

  const reasonParts = [
    `${continueLabel}：坚持 ${continueInst.studyDays} 天 · ${continueInst.cardCount} 卡 · 价值 ${continueInst.socialValue}`,
    `${pauseLabel}：坚持 ${pauseInst.studyDays} 天 · ${pauseInst.cardCount} 卡 · 价值 ${pauseInst.socialValue}`,
  ];

  const summary = early
    ? `样本还偏少。暂时更看好「${continueLabel}」，但建议两条都再跑满 7 天再定。`
    : gap < 8
      ? `两条线接近。可继续双开，把精力倾斜到「${continueLabel}」即可。`
      : `更适合继续「${continueLabel}」；「${pauseLabel}」建议收束为辅线或暂停加码。`;

  return {
    continueId: continueInst.id,
    continueLabel,
    pauseId: pauseInst.id,
    pauseLabel,
    summary,
    reason: reasonParts.join("；"),
    confidence,
  };
}
