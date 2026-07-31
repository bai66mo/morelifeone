/**
 * AI 层：类型 + 动作调度（与 HTTP / UI 解耦）
 */
export type { AiAction, AiPayload, AiResult } from "./types";
export { runAiAction } from "./dispatch";
