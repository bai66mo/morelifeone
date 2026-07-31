import type { EventTask, LifeInstance, SocialEvent } from "../types";
import { CAREERS } from "../data/careers";
import { calcSocialValue, clampEfficiency } from "../mbti";
import { todayKey } from "../streak";

export function pendingPenalty(instanceId: string, tasks: EventTask[]) {
  return tasks
    .filter((t) => t.instanceId === instanceId && !t.resolved)
    .reduce((s, t) => s + t.penaltyPerDay, 0);
}

/** 按打卡/任务重算效率、今日状态与社会价值 */
export function recomputeInstance(
  inst: LifeInstance,
  tasks: EventTask[],
  events: SocialEvent[]
): LifeInstance {
  const today = todayKey();
  return {
    ...inst,
    learningEfficiency: clampEfficiency(inst.mbtiCode, inst.learningEfficiency),
    todayDone: inst.lastCardDate === today,
    socialValue: calcSocialValue(
      inst.careerId,
      inst.learningEfficiency * inst.focus,
      inst.progress,
      inst.cardCount,
      events,
      pendingPenalty(inst.id, tasks)
    ),
  };
}

/** 按职业赛道为各身份同步趋势任务（幂等） */
export function syncEventTasks(
  instances: LifeInstance[],
  existing: EventTask[],
  events: SocialEvent[]
): EventTask[] {
  const next = [...existing];
  for (const inst of instances) {
    if (!inst.careerId) continue;
    const career = CAREERS.find((c) => c.id === inst.careerId);
    for (const ev of events) {
      if (!(ev.track === "all" || ev.track === career?.track)) continue;
      const id = `${ev.id}-${inst.id}`;
      if (next.some((t) => t.id === id)) continue;
      next.push({
        id,
        eventId: ev.id,
        instanceId: inst.id,
        title: ev.title,
        detail: ev.action,
        createdAt: new Date().toISOString(),
        resolved: false,
        penaltyPerDay: ev.valueImpact < 1 ? 4 : 2,
      });
    }
  }
  return next;
}
