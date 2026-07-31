import type { EventTask, LifeInstance } from "../types";
import { todayKey } from "../streak";

/** 侧栏/伴侣短讯：与具体 UI 解耦的文案规则 */
export function companionMessageFor(
  inst: LifeInstance | undefined,
  tasks: EventTask[]
): string {
  if (!inst) return "先填好档案，再定一个想学的目标。我在这儿陪你一点点往前推。";
  const pending = tasks.filter(
    (t) => t.instanceId === inst.id && !t.resolved
  ).length;
  if (pending > 0) {
    return `有 ${pending} 条行业消息跟你学的东西有关，抽空看一眼比假装没看见划算。`;
  }
  if (inst.lastCardDate === todayKey()) {
    return `今天记过了。已经连学 ${inst.streak || 1} 天，笔记一共 ${inst.cardCount} 条。明天见。`;
  }
  return inst.companion.message;
}
