import type { EventTask, LifeInstance, SocialEvent } from "../types";
import { pendingPenalty } from "./instance";

/** 用一句话解释当前社会价值受到什么拖累/支撑 */
export function explainSocialValue(
  inst: LifeInstance,
  tasks: EventTask[],
  events: SocialEvent[]
): string {
  const pending = tasks.filter(
    (t) => t.instanceId === inst.id && !t.resolved
  );
  const penalty = pendingPenalty(inst.id, tasks);
  if (pending.length > 0) {
    const first = pending[0];
    const ev = events.find((e) => e.id === first.eventId);
    const title = ev?.title ?? first.title;
    const short =
      title.length > 18 ? `${title.slice(0, 18)}…` : title;
    return `因未处理「${short}」等 ${pending.length} 条动态，约 -${penalty} 点拖累（当前 ${inst.socialValue}）。`;
  }
  if (inst.todayDone) {
    return `今日已复盘，价值稳住在 ${inst.socialValue}。继续保持节奏即可。`;
  }
  return `当前社会价值 ${inst.socialValue}。完成今日复盘或处理趋势动态，分数会更稳。`;
}
