"use client";

import { useApp, getActive } from "./store";
import { getCareer } from "./data";
import type { KnowledgeCard, LifeInstance } from "./types";

export { getCareer, getActive };

/** 当前激活的平行身份 */
export function useActiveInstance(): LifeInstance | undefined {
  return useApp((s) => getActive(s));
}

export function useProfile() {
  return useApp((s) => s.profile);
}

export function useInstances() {
  return useApp((s) => s.instances);
}

export function useTopics() {
  return useApp((s) => s.topics);
}

export function useVaults() {
  return useApp((s) => s.vaults);
}

export function useEventTasks() {
  return useApp((s) => s.eventTasks);
}

export function useSocialEvents() {
  return useApp((s) => s.socialEvents);
}

export function usePendingReviewCount() {
  return useApp(
    (s) => s.instances.filter((i) => !i.todayDone).length
  );
}

export function usePendingEventCount() {
  return useApp((s) => {
    const activeId = s.activeId ?? s.instances[0]?.id;
    if (!activeId) return 0;
    return s.eventTasks.filter((t) => !t.resolved && t.instanceId === activeId)
      .length;
  });
}

/** 某身份关联主题下的未归档卡片 */
export function useCardsForInstance(instanceId: string | undefined): KnowledgeCard[] {
  return useApp((s) => {
    if (!instanceId) return [];
    const inst = s.instances.find((i) => i.id === instanceId);
    if (!inst) return [];
    const topic = s.topics.find((t) => t.id === inst.topicId);
    return (topic?.cards ?? []).filter((c) => !c.archived);
  });
}

export function useCareerOf(careerId: string | undefined | null) {
  return getCareer(careerId);
}
