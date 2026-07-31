/**
 * 领域层：纯函数，不依赖 Zustand。
 * store 只负责持久化与编排调用。
 */
export {
  recomputeInstance,
  syncEventTasks,
  pendingPenalty,
} from "./instance";
export { applyOutdatedTags } from "./knowledge";
export { companionMessageFor } from "./companion";
export { importLegacyTopics } from "./migration";
export { explainSocialValue } from "./social-value";
export { buildCompareVerdict } from "./compare";
export type { CompareVerdict } from "./compare";
