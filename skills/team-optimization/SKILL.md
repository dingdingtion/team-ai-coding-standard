---
name: team-optimization
description: 分析 OpenCode 开发过程中的 Token 消耗、上下文来源合理性与 Agent 执行效率，输出结构化 Markdown 优化报告与人工确认建议。仅由开发人员主动加载调用，用于团队规范的持续改进诊断；不属于日常 SDD 开发流程，不自动执行、不修改正式团队规范。当需要定位高消耗 Agent / Session、判断上下文是否必要、识别重复加载与重复读取，或评估优化前后 Token 变化时使用。
---

# team-optimization（团队 AI Coding 优化分析）

**来源：团队自建** ｜ 独立诊断能力，随 `@team/ai-dev-standard` 分发但**不进入公共基线**、不注册为团队 Skill、不由 `init` / `sync` 安装。

方法依据：随包 `optimization/methods/token-analysis.md`、`optimization/methods/context-audit.md`；报告模板：随包 `optimization/templates/optimization-report.md`；功能定位与加载方式见 `optimization/README.md`。

## 定位

**Optimization 是团队 AI Coding 流程的独立诊断与持续改进能力，不是新的 SDD 开发阶段。**

核心目标：**在不降低需求准确性、代码质量和流程可追溯性的前提下，降低 AI Coding 的 Token 消耗。**

本 Skill 只回答「消耗在哪里、是否必要、能否优化」，只输出分析与建议；**所有优化建议需要人工确认后才能实施**。

## 职责

1. 按指定范围采集 Token 消耗统计（真实统计与估算分列），给出 Agent / Model / Session 分布与排行。
2. 审计上下文来源及其合理性，识别重复加载、重复读取、过量回传等潜在问题。
3. 分析 Agent 执行效率（职责重叠、输入/输出规模、冗余调用、任务拆分可行性）。
4. 生成问题清单与分类优化建议，套用统一模板输出结构化 Markdown 报告。
5. 在建议实施后，按同口径复测并填写「优化验证」。

## 触发方式

| 方式 | V1.0 |
|---|---|
| 主动触发（开发人员加载并调用本 Skill） | ✅ 唯一已实现方式 |
| 定期触发（周/月） / 异常触发 / 流程变更回归分析 | ❌ 后续规划 |

**不自动参与日常 SDD 开发流程**：不写进 `AGENTS.md` 摘要、不写进 `agents-rules.md` 正文、不进入 `opencode.jsonc` 的 `skills` / `instructions` 注册、不要求日常 Agent 自动加载。加载方式见 `optimization/README.md` §3.1（宿主 Skill 加载 / 临时注册到项目配置 / 人工执行）。

## 输入

| 参数 | 必需 | 说明 |
|---|---|---|
| `scope` | 必需 | `session`（单次 Session）/ `req`（单个 REQ）/ `time-range`（时间范围）；V1.0 优先 `session` 与 `req` |
| `sessionId` | `scope=session` 时必需 | 具体会话 ID |
| `reqId` | `scope=req` 时必需 | REQ ID，用于关联会话 |
| `timeRange` | `scope=time-range` 时必需 | 起止时间 |
| `currentTask` | 建议 | 当前任务范围描述；缺失时必要性判断只能标「无法判断 / 数据缺失」 |
| `dataSource` | 可选 | 默认 `~/.local/share/opencode/opencode.db`（只读）+ 既有 Usage Lens 报告交叉核对 |

前置条件：本地会话数据不可读时标 `BLOCKED`，停止分析并说明原因，不得改用推测数据。

## 执行步骤

1. **确认范围与门禁**：读取输入，锁定会话集合；声明本次只做诊断、不改规范；确认数据源只读。
2. **采集数据**：按 `optimization/methods/token-analysis.md` §4 的 Step 1–3，先探查本地 db schema 再取逐步骤原始 token，汇总四维度分布；Usage Lens 报告仅作交叉核对。
3. **前缀与缓存分析**：按 §4 Step 4 给出首步/末步/均值前缀、增长曲线、cache 命中率、单步峰值与异常信号；**不把 Cache Read 直接认定为浪费**。
4. **估算与信号扫描**：真实统计不可用才按 §4 Step 5 估算并标注方法与偏差；按 Step 6 扫描八类信号并留「步号 + 路径/工具 + 字符数」证据。
5. **上下文审计**：按 `optimization/methods/context-audit.md` §2 对七类来源逐项给出六项必填字段；按 §3 判定必要性与三类重复（**按会话切分**，跨会话重复不计入同一前缀重复累积）；按 §4 分析 Agent 执行效率。
6. **问题清单与建议**：按 §6 给优先级（证据不足不得进 P0/P1）；按 §5 七类分类生成建议，每条含「建议修改的文件或配置 / 具体优化方向 / 预期收益 / 潜在风险」，收益标明推算或定性、不得写成承诺值。
7. **输出报告**：套用 `optimization/templates/optimization-report.md` 六段结构，填写「数据口径与可用性声明」与「人工确认门禁」；明确区分真实统计与估算、逐项标注不可用指标；列出待人工确认事项。
8. **优化验证（可选）**：仅在建议经人工确认并实施、且按同口径复测后填写优化前/后 Token 消耗与需求质量对比，给出最终结论；未实施时写「未执行（原因）」。

## 规则（实现约束）

1. 不修改现有 SDD Schema 和阶段依赖。
2. 不改变现有 Proposal、Specs、Tasks、Verify、Archive 流程，不新增阶段 / 工件 / 门禁 / `check` 项。
3. 不要求日常 Agent 自动加载 Optimization。
4. 优先复用 OpenCode 本地 Session 数据和现有 Usage Lens 分析能力。
5. 不重复开发已有的 Token 统计能力，不新增统计脚本或服务。
6. 对无法获取的指标明确标记为不可用（Reasoning Token、各阶段分布、REQ/Agent/阶段关联等），**不允许推测**。
7. 区分真实 Token 数据和估算数据，估算须注明方法与偏差。
8. 不把 Cache Read 直接认定为浪费，不因内容重复直接下浪费结论。
9. **不允许自动修改正式团队规范**。
10. **所有优化建议需要人工确认后才能实施**。

## 输出契约（分析结论）

```yaml
skill: team-optimization
scope: session | req | time-range
reqId: "<可获取则填，否则 null + 数据缺失原因>"
sessionIds: []
models: []
agents: []
timeRange: "<起止>"
dataQuality:
  measured: []        # 真实统计指标
  estimated: []       # 估算指标 + 方法 + 偏差
  unavailable: []     # 不可用指标 + 原因
totals: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: null }
byAgent: {}
byModel: {}
bySession: {}
byStage: null         # 无法准确关联时为 null，不推测
audits: []            # 见 context-audit.md §7
problems: []          # 含证据 / 影响范围 / 优先级
suggestions: []       # 含分类 / 目标文件 / 方向 / 预期收益 / 风险
reportPath: "<Markdown 报告路径>"
humanReviewItems: []  # 待人工确认事项，AI 建议与已确认决策严格区分
conclusion: PASS | FAIL | NEEDS_HUMAN_REVIEW | BLOCKED
```

## 约束边界

- 不修改 `standard/` 下任何基线、`AGENTS.md` 托管区块、OpenSpec Schema / 模板、5 个 Agent 定义、`opencode.jsonc` 团队配置项、CLI 与 `check` 项。
- 不写入 `.ai-standard/` 公共基线目录，不写入 OpenSpec 工件目录；报告放项目自有的评审/度量位置。
- 不代替 `doc-sync`、`git-workflow-guard`、独立 Review Agent 或 CI 门禁。
- 不因「cache 占比高」或「内容重复」单独给出浪费结论；必要性一律结合当前任务判断。
- 结论口径沿用 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`，前置数据缺失用 `BLOCKED`。

## 协作

```text
[日常 SDD 链路，不受影响]
requirement-fetch → grill-me → 人工确认 → team-change-classify → 实施 → doc-sync → git-workflow-guard

[独立诊断链路，人工主动触发]
team-optimization → 分析报告 + 建议 → 人工确认 → （由人工决定是否修订规范）→ 同口径复测
```

两条链路互不调用、互不注入；Optimization 的结论不作为 SDD 阶段的准入或门禁条件。
