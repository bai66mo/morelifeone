import { getCareer } from "./data";
import type { LifeInstance } from "./types";

/** 与「平行的你」一致：用职业名标识身份，不再用副本 A/B */
export function careerNameOf(careerId: string | undefined | null) {
  if (!careerId) return "探索者";
  return getCareer(careerId)?.name ?? "探索者";
}

/** 完整句式：如果你是一个 + 职业 */
export function identityPhrase(careerId: string | undefined | null) {
  return `如果你是一个${careerNameOf(careerId)}`;
}

/** 短标签：仅职业名 */
export function identityLabel(inst: Pick<LifeInstance, "careerId">) {
  return careerNameOf(inst.careerId);
}

/** 列表/筛选用：职业 · 目标截断 */
export function identityRouteLabel(
  inst: Pick<LifeInstance, "careerId" | "goal">,
  maxGoal = 10
) {
  const career = careerNameOf(inst.careerId);
  const goal =
    !inst.goal || inst.goal === "设定你的发展目标"
      ? ""
      : inst.goal.length > maxGoal
        ? `${inst.goal.slice(0, maxGoal)}…`
        : inst.goal;
  return goal ? `${career} · ${goal}` : career;
}
