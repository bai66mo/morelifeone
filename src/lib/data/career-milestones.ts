/** 职业 30 天里程碑清单（按职业 id，缺省走赛道默认） */
export type MilestoneItem = {
  id: string;
  title: string;
  /** 验收标准（15–40 分钟可完成量级） */
  acceptance: string;
  week: 1 | 2 | 3 | 4;
};

const BY_TRACK: Record<string, MilestoneItem[]> = {
  ai: [
    { id: "ai-w1-env", title: "环境跑通", acceptance: "本地能调用一次模型并打印结果", week: 1 },
    { id: "ai-w1-note", title: "概念卡×3", acceptance: "用自己的话写清 3 个核心概念", week: 1 },
    { id: "ai-w2-demo", title: "最小 Demo", acceptance: "15 分钟可演示的脚本/页面", week: 2 },
    { id: "ai-w2-pitfall", title: "踩坑卡×2", acceptance: "记录并复现过的两个坑", week: 2 },
    { id: "ai-w3-eval", title: "简单评测", acceptance: "用 5 条用例对比改前改后", week: 3 },
    { id: "ai-w3-tool", title: "工具调用", acceptance: "接一个外部工具并跑通", week: 3 },
    { id: "ai-w4-ship", title: "可交付物", acceptance: "README + 演示路径可被他人复现", week: 4 },
    { id: "ai-w4-portfolio", title: "作品集条目", acceptance: "标记 1 张实操卡为作品集", week: 4 },
  ],
  design: [
    { id: "ds-w1-refs", title: "参考拆解", acceptance: "拆 3 个竞品的信息结构", week: 1 },
    { id: "ds-w1-wire", title: "线框", acceptance: "画出主流程线框", week: 1 },
    { id: "ds-w2-hi", title: "高保真一屏", acceptance: "完成关键一屏高保真", week: 2 },
    { id: "ds-w2-proto", title: "可点原型", acceptance: "主路径可点击走通", week: 2 },
    { id: "ds-w3-sys", title: "组件/规范", acceptance: "沉淀 5 个可复用组件", week: 3 },
    { id: "ds-w3-fb", title: "评审反馈", acceptance: "收集并改一轮反馈", week: 3 },
    { id: "ds-w4-case", title: "案例页", acceptance: "写出问题→方案→结果", week: 4 },
    { id: "ds-w4-portfolio", title: "作品集条目", acceptance: "标记 1 张实操卡为作品集", week: 4 },
  ],
  media: [
    { id: "md-w1-pos", title: "定位一句话", acceptance: "写清受众与差异化", week: 1 },
    { id: "md-w1-cal", title: "内容日历", acceptance: "排满未来 7 天选题", week: 1 },
    { id: "md-w2-batch", title: "批量产出", acceptance: "一次产出 3 条成片/成文", week: 2 },
    { id: "md-w2-metric", title: "指标复盘", acceptance: "记录完播/互动并归因", week: 2 },
    { id: "md-w3-series", title: "系列化", acceptance: "同一主题更新满 3 期", week: 3 },
    { id: "md-w3-hook", title: "开头公式", acceptance: "沉淀可复用开头模板", week: 3 },
    { id: "md-w4-offer", title: "变现尝试", acceptance: "完成一次转化动作", week: 4 },
    { id: "md-w4-portfolio", title: "作品集条目", acceptance: "标记 1 张实操卡为作品集", week: 4 },
  ],
  commerce: [
    { id: "cm-w1-sku", title: "选品假设", acceptance: "写清选品理由与风险", week: 1 },
    { id: "cm-w1-page", title: "详情页草案", acceptance: "完成详情页信息结构", week: 1 },
    { id: "cm-w2-list", title: "上架", acceptance: "商品可被搜到/打开", week: 2 },
    { id: "cm-w2-ad", title: "最小投放", acceptance: "跑一轮小预算并看数据", week: 2 },
    { id: "cm-w3-ops", title: "履约清单", acceptance: "客服/物流检查表齐备", week: 3 },
    { id: "cm-w3-review", title: "差评应对", acceptance: "写好 3 类差评话术", week: 3 },
    { id: "cm-w4-report", title: "周经营报告", acceptance: "用数据说明下一动作", week: 4 },
    { id: "cm-w4-portfolio", title: "作品集条目", acceptance: "标记 1 张实操卡为作品集", week: 4 },
  ],
  tech: [
    { id: "tc-w1-repo", title: "仓库就绪", acceptance: "README + 可运行入口", week: 1 },
    { id: "tc-w1-ci", title: "基础质量", acceptance: "至少一种检查可跑（lint/test）", week: 1 },
    { id: "tc-w2-feature", title: "竖切功能", acceptance: "交付一个用户可感知功能", week: 2 },
    { id: "tc-w2-obs", title: "可观测", acceptance: "关键路径有日志/指标", week: 2 },
    { id: "tc-w3-perf", title: "性能/成本", acceptance: "量一次并记下优化点", week: 3 },
    { id: "tc-w3-doc", title: "设计笔记", acceptance: "架构决策记录 1 篇", week: 3 },
    { id: "tc-w4-ship", title: "发布", acceptance: "可被他人按文档部署", week: 4 },
    { id: "tc-w4-portfolio", title: "作品集条目", acceptance: "标记 1 张实操卡为作品集", week: 4 },
  ],
};

const BY_CAREER: Record<string, MilestoneItem[]> = {
  "agent-engineer": [
    { id: "ag-w1-chain", title: "Chain 跑通", acceptance: "写一个可复现的 Chain Demo", week: 1 },
    { id: "ag-w1-memory", title: "Memory 笔记", acceptance: "概念卡说明 Memory 作用边界", week: 1 },
    { id: "ag-w2-tool", title: "Tool Calling", acceptance: "Agent 成功调用一个工具", week: 2 },
    { id: "ag-w2-fallback", title: "失败兜底", acceptance: "工具失败时有降级路径", week: 2 },
    { id: "ag-w3-eval", title: "任务评测", acceptance: "10 条任务通过率可统计", week: 3 },
    { id: "ag-w3-persist", title: "记忆持久化", acceptance: "跨会话能读到关键记忆", week: 3 },
    { id: "ag-w4-demo", title: "端到端演示", acceptance: "5 分钟讲清输入→工具→输出", week: 4 },
    { id: "ag-w4-portfolio", title: "作品集条目", acceptance: "标记 1 张实操卡为作品集", week: 4 },
  ],
  "rag-engineer": [
    { id: "rg-w1-chunk", title: "切分策略", acceptance: "文档切分并入库可检索", week: 1 },
    { id: "rg-w1-cite", title: "引用原文", acceptance: "回答能带来源片段", week: 1 },
    { id: "rg-w2-eval", title: "召回评测", acceptance: "用 10 问测 hit rate", week: 2 },
    { id: "rg-w2-noise", title: "降噪", acceptance: "处理一类脏数据并记录", week: 2 },
    { id: "rg-w3-guard", title: "拒答策略", acceptance: "无依据时明确拒答", week: 3 },
    { id: "rg-w3-ui", title: "问答界面", acceptance: "最小 Web/CLI 可问可答", week: 3 },
    { id: "rg-w4-ship", title: "可交付包", acceptance: "部署说明 + 样例库", week: 4 },
    { id: "rg-w4-portfolio", title: "作品集条目", acceptance: "标记 1 张实操卡为作品集", week: 4 },
  ],
};

export function milestonesForCareer(
  careerId: string | undefined,
  track?: string
): MilestoneItem[] {
  if (careerId && BY_CAREER[careerId]) return BY_CAREER[careerId];
  if (track && BY_TRACK[track]) return BY_TRACK[track];
  return BY_TRACK.ai;
}
