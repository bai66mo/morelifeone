/**
 * Store 入口：当前仍为单一 persist（morelife-one-v7）。
 * 逻辑切片约定（便于后续拆分，减少无关重渲染）：
 * - profile / mbti
 * - instances + demoUndo
 * - knowledge (topics/cards)
 * - vaults
 * - events (socialEvents/eventTasks)
 *
 * UI 请优先用 `@/lib/selectors`，不要整棵订阅 useApp()。
 */
export { useApp, getActive, getCareer } from "../store";
