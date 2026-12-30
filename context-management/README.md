# Context Management V1.0

> 随 `@team/ai-dev-standard` 分发于 `context-management/`；**独立模块，不是新的 SDD 阶段**。
> 配套版本 `@team/ai-dev-standard@2.13.0`。OpenCode 运行时侧按 **V2 插件 API（本机 2.6.7）** 实现，仅 **opt-in** 启用；**REQ ID / Confluence URL 与版本 / Change ID 均为流程产物，运行时从权威工件自动解析，无需在 `opencode.jsonc` 手配**。

## 1. 解决什么问题

自动化 SDD 流程里多个阶段持续累积历史上下文，Input Token 与 Cache Token 随前缀增长 × 步数的乘积放大。之前 `agents-rules.md` §7（工具结果纪律，长度侧）与 §8（会话与上下文交接纪律，输入侧）只给出行为规范，靠 `instructions` 注入、没有运行时执行器；`optimization/` 的 `context-audit.md` 已指出「阶段换会话 + 交接产物复用」是杠杆最大的方向，但只出建议。

本模块把它工程化：**在阶段完成事件上做确定性交接，默认开新会话，只注入必要的最小集**；同时保证压缩/摘要不改已确认业务规则，且不触动现有 OpenSpec Schema、阶段依赖与自动化流程。

## 2. 目录

```
context-management/
├── README.md                        本说明
├── templates/stage-handoff.md        统一 Stage Context Handoff 模板 V1.0
├── methods/
│   ├── stage-completion.md          阶段完成检查机制（复合判定 / 判定表 / 幂等键）
│   ├── new-session-policy.md        默认主策略
│   └── compaction-policy.md        兜底策略
├── cli/                             纯 Node CJS，无新依赖
│   ├── trace.js                     追溯锚现场解析（openspec list + proposal.md，零配置）
│   ├── stage-status.js              权威事实判定 + eventKey + 工件指纹
│   ├── handoff.js                   模板渲染 / 解析 / 双哈希校验 / 最小集 / 确定性摘要
│   ├── persist.js                   阶段产物持久化与追溯索引
│   ├── session.js                   策略决策与执行计划
│   └── index.js                     编程式入口 runStageCompletion()
└── plugin/                          OpenCode V2 opt-in 插件
    ├── package.json
    └── index.js
```

## 3. 启用方式（opt-in，零需求配置）

插件**不注册进 `opencode.jsonc` 的团队配置项、不由 `init` / `sync` 安装**。需要时由项目在 `opencode.jsonc` 的 `plugins` 中加入本地插件目录，**不需要填写任何 REQ / Change / Confluence 信息**：

```jsonc
{
  "plugins": [
    "./node_modules/@team/ai-dev-standard/context-management/plugin"
  ]
}
```

改完后执行 `opencode service restart` 使后台服务重新加载插件。每次阶段完成事件现场解析追溯锚（`cli/trace.js`）：

| 字段 | 权威来源 | 说明 |
|---|---|---|
| `changeId` | `openspec list --json` 的活跃 Change | 0 个（或 CLI 尚不可用）→ 若 `requirement` 结论产物 `PASS` 且追溯字段齐全，则 `changeId = null`（尚未创建 Change，Handoff 第 1 节显式说明）；否则 `BLOCKED` 静默等待（流程尚未进入 Proposal 或已归档）。多个 → 按各 `proposal.md` 必填 `REQ ID` 唯一匹配，否则要求显式消歧；**不按 mtime 猜目录、不回溯归档** |
| `reqId` / `confluenceUrl` / `confluenceVersion` | 有活跃 Change 时取对应 `proposal.md`「追溯与需求信息」必填行；`requirement` 阶段取 `.ai-standard/local/context/evidence/requirement.json|md` | 与 `requirement-fetch` 从 Confluence MCP 获取的结果同源；每项出处带来源文件路径 + sha256，`proposal.md` 优先 |

`options` 仅用于**例外覆盖与多 Change 消歧**（如 `defaultStrategy`、`deterministicCompaction`、`projectRoot`、`changeId`、`reqId`、`confluenceVersion`），不作为常规必需输入；不调 Confluence MCP、不调模型、不读聊天记录或会话摘要。

未启用时**零影响**：不注册 hook、不订阅事件、不写文件、不改任何运行时配置。插件**自包含、无需 npm install**：可解析到 `@opencode/plugin` 时走官方 `Plugin.define`，否则用等价实现（已核对 SDK 2.5.0 的 `define` 为 identity，OpenCode 只消费 default export 的 `{ id, setup }`）；团队规范包本身不新增运行时依赖。

## 4. 阶段完成事件如何触发交接与 Session 管理

```
ctx.event.subscribe(session.execution.succeeded / session.idle / session.tool.success / filesystem.changed)
  → cli/trace.js：openspec list --json + proposal.md 必填行；requirement 阶段取结论产物（追溯锚现场解析，零配置）
  → cli/stage-status.js：openspec status --json + 依赖 + 工件产物；requirement / verification / review 取结论产物（决定性判据）
  → 未 PASS 或 eventKey 已处理：不动作
  → buildHandoff + validateHandoff（模板第 0–6 节、ruleAnchorHash / handoffHash）
  → persistStage：.ai-standard/local/context/<req>/<change>/<stage>/ + index.json
  → decideStrategy：默认 new-session；仅平台已触发压缩或阶段内长会话需继续时 compaction 兜底
  → new-session：ctx.session.create（无 parentID）+ instructions.entry.put 注入最小集 + 可选下一阶段指令
    compaction：ctx.session.hook("compaction") 的 event.result 提供确定性摘要，跳过模型压缩
  → session 交接映射写回 stage-record.json 与 ctx.storage
```

幂等键 `eventKey = sha256(reqId + change + stage + artifactFingerprint).slice(0,24)`，由 `ctx.storage` 去重；工件指纹变化时允许再次交接。详见 `methods/stage-completion.md`。

## 5. 关键口径

- **追溯关系**：REQ ID、Confluence URL 与版本、决策记录章节、OpenSpec Change、Schema、L1/L2、阶段、工件路径 + sha256、Commit/MR/CI 全在 Handoff 第 1 节；第 6 节双哈希保证不被改写。
- **业务规则不变性**：第 2 节是 IMMUTABLE 只读引用区（规则 ID / 出处 / 版本 / 精确指针 / 人工确认），压缩与摘要不得改写、归纳、合并、删除；`compaction` 走 `event.result` 的确定性摘要跳过模型压缩，并在 `session.compaction.ended` 后做规则锚一致性校验，失败即 `BLOCKED`。
- **New Session 不继承历史**：不设 `parentID`、不 `fork`、不 import/export transcript；只经 `instructions.entry.put` 注入第 0–5 节最小集，新会话先读交接产物再按 §8.1 回权威来源核验。
- **结论口径**：`PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`，前置缺失 `BLOCKED`。来源不明不靠推测补齐。
- **产物落点**：可追溯产物写 `.ai-standard/local/context/`（项目级 overlay，可纳入 Git，不进基线哈希）；运行时快照在 `${TMPDIR}/ai-dev-standard/context/`，按 §7.1 不进 Git；权威工件只读引用。

## 6. CLI 用法（可人工复现，不依赖插件）

```sh
npx ai-dev-standard context trace --project . --json                     # 现场解析追溯锚（零配置，可先自查）
npx ai-dev-standard context status --project . --stage requirement --json # 需求与评审阶段完成检查（读结论产物）
npx ai-dev-standard context status --project . --stage specs --json       # 阶段完成检查（自动解析 Change）
npx ai-dev-standard context handoff --project . --stage requirement       # requirement 阶段交接（Change 尚未创建）
npx ai-dev-standard context handoff --project . --stage specs             # 生成并持久化 Handoff
npx ai-dev-standard context validate --file .ai-standard/local/context/.../handoff.md
npx ai-dev-standard context plan --file <handoff.md> [--strategy compaction]
```

`--change` / `--req` / `--confluence-url` / `--confluence-version` / `--evidence` 均为可选显式覆盖；无活跃 Change 且无 `PASS` 的 `requirement` 结论产物，或 `proposal.md` 追溯行缺失时判 `BLOCKED`（不得编造）；`plan` 只输出执行计划 JSON，不直接操作 OpenCode Session。

## 7. 边界（需求 9 / 10）

- **不改**：`schema.yaml`（4 artifact / `requires` / `apply`）、`openspec/config.yaml`、5 个 Agent 定义、5 个团队 Skill、`AGENTS.md` 摘要、`agents-rules.md` §7/§8 正文、`opencode.jsonc` 团队项、`check` 16 项、Git Hook 与交付门禁。
- **不进**：`standard/`、`INSTALLED.json` 基线哈希清单、`init` / `sync` 安装清单、第 6 个团队 Skill、`core/skill-guidance` 固定前缀。
- **不新增**：SDD 阶段、工件、门禁、`check` 项、`experimental/automation` 依赖。
- 插件不拦截 `prompt` admission、不改写主循环 `messages`、不改权限/模型/工具集；判定不 PASS 时完全不动作。

与 2.9.0 `optimization/` 的关系：`optimization/` 只做**独立诊断与建议**（需人工确认），本模块是**可选运行时能力**（需显式启用）；两者互不调用，都不改变 SDD 流程。

## 8. 验收口径

`npm test` 全绿；`npm run pack:check` 文件数只因本模块新增而变化；临时工程 `init` + `check` 仍 **16 PASS / 0 FAIL**，基线 29 文件 + 10 外部文件不变，业务项目目录不出现 `context-management/`，`opencode.jsonc` 无本模块注册项。
