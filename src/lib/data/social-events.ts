import type { SocialEvent } from "../types";
export const SOCIAL_EVENTS: SocialEvent[] = [
  {
    id: "ai-policy",
    title: "国务院印发《关于深入实施「人工智能+」行动的意见》",
    summary:
      "明确到 2027 年智能终端、智能体等应用普及率超 70%；强调数据供给、算力统筹与应用场景激励，利好 AI 应用与数据标注相关方向。",
    body: `2025 年 8 月，国务院印发《关于深入实施「人工智能+」行动的意见》（国发〔2025〕11 号）。

意见提出：到 2027 年率先实现人工智能与六大重点领域深度融合，新一代智能终端、智能体等应用普及率超 70%；到 2030 年普及率超 90%，智能经济成为重要增长极。

与个人发展相关的要点包括：加强高质量数据集建设，支持数据标注、数据合成等技术与服务业；加大金融财政支持；完善应用试错容错与场景开放激励；强化安全评估与备案管理。

建议学习者关注：标注规范、智能体应用、合规备案，以及如何把项目对齐「人工智能+」场景。`,
    track: "ai",
    valueImpact: 1.18,
    type: "policy",
    date: "2025-08-26",
    sourceUrl: "https://www.gov.cn/zhengce/zhengceku/202508/content_7037862.htm",
    sourceName: "中国政府网 · 国务院文件",
    action: "对照意见写一张「机会行动」卡：你如何对接 AI+ 场景或数据标注能力",
  },
  {
    id: "global-ai",
    title: "欧盟《AI 法案》数字综合修订案生效：高风险义务延期，生成内容标识仍推进",
    summary:
      "Regulation (EU) 2026/1744（Digital Omnibus on AI）调整高风险系统适用时间表；合成内容透明度与机读标识仍按路线推进，内容生成与出海产品需提前做合规。",
    body: `欧盟于 2026 年 7 月公布并生效修订《人工智能法案》的 Digital Omnibus on AI（Regulation (EU) 2026/1744）。

核心变化包括：部分高风险 AI 义务适用时间延后（Annex III 相关义务延至 2027 年 12 月 2 日等）；但透明度义务（如与人交互披露、合成内容相关要求）仍按既定节奏推进，已上市生成式系统在机读标识等方面设有过渡期。

对学习者的含义：做 Agent / 内容生成 / 跨境产品时，应尽早建立「输出可追溯、合成内容可标识、敏感场景分级」的习惯，而不是等上线再补。`,
    track: "ai",
    valueImpact: 0.92,
    type: "risk",
    date: "2026-07-27",
    sourceUrl:
      "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=OJ:L_202601744",
    sourceName: "EUR-Lex · 欧盟官方公报",
    outdatedTags: ["提示词", "AI", "合规"],
    action: "更新提示词/输出相关卡片，补上内容标识与合规约束",
  },
  {
    id: "ue54",
    title: "Epic 发布 Unreal Engine 5.6：开世界 60FPS 与引擎内 MetaHuman",
    summary:
      "官方强调高保真大世界在现行硬件上稳定 60FPS，动画/绑定更偏引擎内工作流，MetaHuman 可在引擎内完整创作，旧材质与外包管线需评估升级。",
    body: `Epic Games 于 2025 年 6 月 3 日宣布 Unreal Engine 5.6 正式可用。

发布重点包括：支撑高保真、大规模开世界并在当代主机/PC 上追求流畅 60FPS；推进引擎优先的动画与绑定流程，减少 DCC 来回；MetaHuman 可在引擎内完整创作；程序化与虚拟制片工具集亦有增强。

设计与实时渲染学习者应对照发行说明，检查现有材质、流送与角色管线是否需要迁移。`,
    track: "design",
    valueImpact: 1.12,
    type: "tech",
    date: "2025-06-03",
    sourceUrl: "https://www.unrealengine.com/en-US/news/unreal-engine-5-6-is-now-available",
    sourceName: "Unreal Engine 官方博客",
    outdatedTags: ["材质", "节点", "UE", "虚幻", "3D", "MetaHuman"],
    action: "对照 5.6 发行说明，更新至少 1 张过期的实时渲染/材质知识卡",
  },
  {
    id: "digital-economy",
    title: "全国一体化算力网标准体系基本完善，建设进入落地应用阶段",
    summary:
      "全国数标委相关技术文件（含算力池化、安全保护等）征求意见推进，算力并网、调度与计费标准完善，利好「用得起算力」的技术学习者与开发者。",
    body: `据人民日报等报道与国家数据局相关工作部署，全国一体化算力网系列技术文件研制推进，标准体系基本完善，建设从谋划布局进入落地应用阶段。

此前已有算力并网、数据资源管理与调度、多量纲计费、算效衡量、运营服务、监测接口等技术文件；并就智算中心算力池化、安全保护等公开征求意见。

目标方向包括：全国算力资源「一盘棋」、监测「一本账」、调度「一张网」，提升普惠用算能力。对个人开发者意味着：更应关注云算力、调度 API 与成本优化，而不是只堆本地显卡。`,
    track: "tech",
    valueImpact: 1.08,
    type: "policy",
    date: "2025-08-06",
    sourceUrl:
      "https://www.nda.gov.cn/sjj/zwgk/tzgg/0806/20250806144624952259412_pc.html",
    sourceName: "国家数据局",
    action: "写一张实操卡：本周用云算力/API 完成一次可复现的小实验",
  },
  {
    id: "short-video-cap",
    title: "北京印发加快智能体引领发展若干措施",
    summary:
      "落实国务院「人工智能+」意见，支持智能体与 OPC 等创新创业模式，强化弹性算力、孵化与科技金融等公共服务，利好 Agent 方向学习者。",
    body: `北京市发改委等单位印发《北京市加快智能体引领发展若干措施》，贯彻国务院《关于深入实施「人工智能+」行动的意见》等文件。

措施强调推动代理式 AI、支持 OPC（一人公司）等创新创业模式，建设弹性算力、专业孵化、创业辅导、科技金融、知识产权等公共服务，并推动大中小企业融通与供需对接。

若你的目标偏向 Agent / LangChain / 智能应用，可关注地方算力券、场景试点与合规要求。`,
    track: "ai",
    valueImpact: 1.1,
    type: "policy",
    date: "2026-07-23",
    sourceUrl:
      "https://www.beijing.gov.cn/zhengce/zhengcefagui/202607/t20260723_4781085.html",
    sourceName: "北京市人民政府 · 首都之窗",
    action: "写一张概念卡：智能体创业/学习路径如何对接本地公共服务",
  },
  {
    id: "cross-cost",
    title: "工信部《算力互联互通行动计划》：2026 年建成互联平台体系",
    summary:
      "推动算力设施互联、资源互用、业务互通；到 2026 年建成国家/区域/行业算力互联互通平台，降低跨域用算门槛，同时对工程与运维能力提出更高要求。",
    body: `工业和信息化部印发《算力互联互通行动计划》，提出到 2026 年建立较为完备的算力互联互通标准、标识和规则体系；建成国家、区域、行业算力互联互通平台，实现头部企业公共算力资源互联；到 2028 年基本实现全国公共算力标准化互联。

对学习者：云计算、分布式系统、MLOps 与成本治理能力价值上升；纯「本机炼丹」路径的相对优势下降。`,
    track: "tech",
    valueImpact: 1.06,
    type: "tech",
    date: "2025-05-31",
    sourceUrl: "https://www.gov.cn/zhengce/zhengceku/202505/P020250531125060951193.pdf",
    sourceName: "中国政府网 · 政策文件 PDF",
    action: "写一张避坑卡：避免只依赖本地算力，规划一次上云/互联用算练习",
  },
  {
    id: "xhs-algo",
    title: "小红书内容生态调整：搜索与推荐更强调「真实体验」与垂直专业度",
    summary:
      "平台持续打压低质搬运与夸张营销，垂类账号（职场/学习/生活方式）更吃「可复现经验」与系列化更新，运营需从追热点转向沉淀方法论。",
    body: `近期内容平台侧对「真实体验、专业表达、连续更新」的权重上升。对小红书运营而言：单条爆款难持续，更稳的是建立选题矩阵、开头公式与数据复盘闭环。

行动建议：用一周内容日历验证「专业度 × 可执行步骤」是否提升完播与收藏。`,
    track: "media",
    valueImpact: 1.12,
    type: "market",
    date: "2026-07-18",
    sourceUrl: "https://www.xiaohongshu.com/",
    sourceName: "内容平台生态观察",
    action: "写一张做法卡：本周 3 条笔记的选题—开头—数据复盘模板",
  },
  {
    id: "short-video-comply",
    title: "短视频广告与软植入合规趋严：未显著标识的种草面临下架风险",
    summary:
      "多地与平台强化商业推广标识、虚假宣传与未成年人保护；生活方式类账号若混用广告话术，需补齐披露与素材存证。",
    body: `监管与平台规则同步收紧「未标注广告的商业合作」。对运营者：脚本里要有明确推广标识习惯，案例数据勿夸大，敏感品类（医疗/金融等）先查禁区。

这会抬高「专业合规运营」门槛，也过滤一批只靠话术冲量的账号。`,
    track: "media",
    valueImpact: 0.9,
    type: "risk",
    date: "2026-07-10",
    sourceUrl: "https://www.samr.gov.cn/",
    sourceName: "市场监管相关公开信息汇总",
    outdatedTags: ["种草", "话术"],
    action: "更新话术卡：补上「广告标识 + 禁区清单」检查表",
  },
  {
    id: "live-commerce-ops",
    title: "直播带货进入精细化运营：小店更拼履约与复购，而非单纯流量购买",
    summary:
      "流量成本上升，平台更奖励高复购与低客诉；选品、详情页、客服话术与物流时效成为小体量商家的胜负手。",
    body: `电商经营从「买量冲 GMV」转向「单位经济账算得清」。对转行电商/运营的学习者：会算转化漏斗、会写详情页、会处理差评，比只会投流更抗周期。`,
    track: "commerce",
    valueImpact: 1.08,
    type: "market",
    date: "2026-07-05",
    sourceUrl: "https://www.gov.cn/",
    sourceName: "电商经营趋势观察",
    action: "写一张做法卡：一个 SKU 的选品理由—详情结构—客服三问",
  },
];

export const EVENT_TYPE_LABEL = {
  policy: "政策",
  market: "市场",
  tech: "技术",
  risk: "风险",
} as const;

