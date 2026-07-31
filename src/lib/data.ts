/**
 * 静态种子数据入口（兼容旧 import `@/lib/data`）。
 * 实现已拆到 `./data/*`，降低单文件变更爆炸半径。
 */
export { ATTR_LABELS, TRACK_LABELS } from "./data/labels";
export { CAREERS, getCareer } from "./data/careers";
export { CAREER_SUGGESTED_GOAL } from "./data/career-goals";
export { SOCIAL_EVENTS, EVENT_TYPE_LABEL } from "./data/social-events";
export { milestonesForCareer } from "./data/career-milestones";
export type { MilestoneItem } from "./data/career-milestones";
export { tagsForCareer } from "./data/career-tags";
