# Optimization · 团队 AI Coding 优化分析

> **最终定位**：Optimization 是团队 AI Coding 流程的**独立诊断与持续改进能力**，不是新的 SDD 开发阶段。

## 1. 功能定位

本目录提供一套用于分析 OpenCode 开发过程中 **Token 消耗、上下文使用情况与 Agent 执行效率** 的方法、模板与 Skill，用于回答「消耗在哪里、是否必要、能否优化」。

核心目标：**在不降低需求准确性、代码质量和流程可追溯性的前提下，降低 AI Coding 的 Token 消耗。**

它属于团队规范的**持续改进机制**，不属于日常 SDD 强制执行流程：

- 不参与 `requirement-fetch → grill-me → 人工确认 → team-change-classify → 实施 → doc-sync → git-workflow-guard` 链路；
- 不修改 OpenSpec Schema、工件与阶段依赖；
- 不改变 Proposal / Specs / Tasks / Verify / Archive 流程；
- 不新增门禁、不新增 `check` 项、不修改 `AGENTS.md` 托管区块与 `agents-rules.md` 正文；
- **只提供分析和修改建议，不允许未经人工确认直接修改正式团队规范。**

## 2. 与公共基线的关系（重要）

本能力**随 npm 包分发，但不进入公共基线**：

| 项 | 状态 |
|---|---|
| 分发方式 | `package.json` 的 `files` 白名单包含 `optimization/` 与 `skills/`，随 `@team/ai-dev-standard` 一起发布 |
| 是否落在 `standard/` | **否**；因此不进入 `INSTALLED.json` 基线哈希清单 |
| 是否由 `init` / `sync` 安装到业务项目 | **否**；业务项目 `.ai-standard/` 内不出现本目录 |
| 是否注册为团队 Skill | **否**；`aiDevStandard.skills` 仍为 5 个，`opencode.jsonc` 的 `skills` 不由 CLI 写入本目录 |
| 对每请求固定前缀的影响 | **零**；不进 `instructions`，不进 `.ai-standard/skills/`，不增加 `core/skill-guidance` 目录项 |
| 对 `check` 16 PASS 的影响 | **零**；`check` 项与基线文件数均不变 |

这样设计的理由：团队 Skill 目录会被 OpenCode 扫描并注入 `core/skill-guidance`，成为**每请求常驻前缀**。把一个「按需诊断」能力注册为常驻 Skill，会给每一次日常开发请求增加固定开销，与本功能「降低 Token 消耗」的目标相反。因此 Optimization 走「独立分发、按需加载」路径。

## 3. 触发方式

| 方式 | V1.0 | 说明 |
|---|---|---|
| 主动触发 | ✅ | 开发人员主动加载并调用 `team-optimization` Skill |
| 定期触发（按周/月） | ❌ | 后续规划 |
| 异常触发（识别异常消耗） | ❌ | 后续规划 |
| 流程变更触发（Agent / Skill / OpenSpec 变更后回归分析） | ❌ | 后续规划 |

**V1.0 只实现主动触发**，不自动参与任何日常 SDD 开发流程。

### 3.1 如何主动启动

`skills/team-optimization/SKILL.md` 不在 OpenCode 自动发现的 `.ai-standard/skills/` 内，需由人按需加载。三种方式任选：

1. **宿主 Skill 加载（推荐，零固定前缀影响）**：在 WorkBuddy 或其他支持自定义 Skill 的宿主中，把随包的 `skills/team-optimization/` 作为 Skill 源加载，然后主动调用 `team-optimization`。Skill 只在该次诊断会话中生效，不进入日常开发会话的常驻前缀。
2. **临时注册到项目配置**：在项目 `opencode.jsonc` 的 `skills` 数组临时追加包内 `skills/` 目录路径，用完移除。项目配置允许追加自有条目，但**不得删除团队条目**；该临时配置不由 `init` / `sync` 写入、不纳入基线哈希。注意此方式会让 `core/skill-guidance` 多出目录项，诊断结束后建议移除。
3. **人工执行**：直接按 `skills/team-optimization/SKILL.md` 的步骤执行，用 `templates/optimization-report.md` 产出报告。适合一次性评审或 CI 之外的离线分析。

## 4. 分析范围

| 范围 | V1.0 优先级 | 说明 |
|---|---|---|
| 单次 Session | 优先 | 分析一次具体开发会话 |
| 单个 REQ | 优先 | 分析一个完整需求开发过程（通常由 main / requirement / spec / coder / review 多个 Session 组成） |
| 时间范围 | 次优先 | 分析指定时间段内的 Token 消耗 |

**数据缺失口径**：如果现有数据无法准确关联 REQ、Agent 和 SDD 阶段，必须明确标记「数据缺失 / 不可用」，**不允许推测**。阶段消耗分布、Reasoning Token 等仅在数据可用时给出，否则标 `N/A`。

## 5. 目录职责

```text
optimization/
├── README.md                       本说明：功能定位、触发方式、使用说明
├── methods/
│   ├── token-analysis.md           Token 消耗分析方法（数据源、指标、口径、异常信号）
│   └── context-audit.md            上下文合理性审计方法（七类来源、必要性判断、归因模型）
└── templates/
    └── optimization-report.md      统一分析报告模板（六段结构 + 数据口径声明）

skills/
└── team-optimization/
    └── SKILL.md                    执行分析的具体步骤、规则与输出契约
```

## 6. 使用流程

```text
主动加载 team-optimization Skill
  → 确定分析范围（Session / REQ / 时间范围）
  → 按 methods/token-analysis.md 采集真实统计与估算数据
  → 按 methods/context-audit.md 做上下文来源与必要性审计
  → 按 methods 的归因模型生成问题清单与优化建议
  → 套用 templates/optimization-report.md 输出 Markdown 报告
  → 人工评审建议，确认后方可修改正式团队规范
  → （可选）优化后按同口径复测，填写报告「优化验证」段
```

**建议落盘位置**：报告属于诊断产物，不进入 `.ai-standard/` 公共基线，也不进入 OpenSpec 工件目录。建议放在项目自己的评审/度量目录（如 `.ai-standard/local/optimization/` 或团队知识库），由人工管理。

## 7. 数据口径与红线

- **区分真实统计数据和估算数据**：逐步骤原始 token 为真实统计；「工具输出字符 / 4 × 剩余步数折算重读」等为估算，必须标注估算方法与偏差范围。
- **Cache Read 不直接等于无效消耗**：长会话中 97%+ cache 命中是 prompt caching 逐字前缀匹配的稳态现象，需结合上下文内容与前缀增长曲线判断。
- **不能仅凭内容重复认定为浪费**：重复必须按会话切分（跨会话重复不构成同一前缀的重复累积），并结合当前任务判断是否为文件变更后的必要重读。
- **对无法获取的指标明确标记为不可用**：不使用推测值补齐。
- **复用优先**：优先复用 OpenCode 本地 Session 数据与现有 Usage Lens 分析能力，不重复开发已有的 Token 统计能力。
- **所有优化建议需要人工确认后才能实施**：AI 只输出建议、证据、预期收益与潜在风险。

## 8. 结论口径

沿用团队统一结论口径：`PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`；前置数据缺失时用 `BLOCKED`。

## 9. 后续规划（非 V1.0）

- 多 Session、跨 REQ 的消耗趋势分析。
- Agent / Skill / SDD 阶段成本对比。
- 自动识别异常 Token 消耗。
- 优化前后效果对比。
- 团队 AI Coding 效率分析仪表盘。
