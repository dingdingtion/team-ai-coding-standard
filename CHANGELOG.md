# Changelog

## 2.13.0

补齐**分支创建、审批、文档同步、MR 合并与归档**的流程节点，不新增研发阶段、OpenSpec 工件或 `check` 项。

- **分支**：明确「一个需求一个分支」；需求经人工确认与变更分级后，基于**当前分支**创建独立需求分支，再准备 L2 工件与实施，不要求从 `main` 创建；工作区存在未提交变更时暂停，不得擅自切换、暂存或清理。MR 合入创建时的目标分支，AI 不得绕过 MR 直接执行 `git merge`。
- **审批与文档同步**：统一顺序为「开发前 `doc-sync`（L2）→ 实施 → 开发中 `doc-sync`（L2）→ 验证 → 独立 Review → 交付前 `doc-sync` → Git 门禁」；Review 或 CI 要求修改代码后，重跑受影响的验证、Review 与交付前检查，不沿用旧结论。必要的 Confluence 同步在合并审批前完成人工审核与正式合并（L1 按需）。
- **合并与归档**：Commit/Push/MR → CI → 合并审批 → MR 合并 → 交付归档；L2 的 OpenSpec Archive 移到 MR 合并后执行，Archive 不代替 MR 合并或 Confluence 人工合并。
- **同步范围**：完整正文、`AGENTS.md` 摘要、Main/Spec Agent 定义、Git 与质量规则、`doc-sync` 标准与 Skill、`git-workflow-guard` Skill、标准总览与培训说明；追溯链补「MR 合并」。
- **版本同步与测试**：`package.json`、`standard/openspec/openspec-version`、示例配置、README/示例 README 安装命令、Context Management 说明与三篇 `docs/` 配套版本统一升到 2.13.0；既有 2.11.0 编排化用例新增分支/审批/合并节点断言；`npm test` 26/26 通过、`npm run pack:check` 仍 79 文件、新装项目仍 16 PASS。

## 2.12.0

补齐 **Context Management 对 `requirement`（需求与评审）阶段的判定表覆盖**，让 2.11.0 拆出的内容型子 Agent 在阶段收口时同样有确定性交接与会话管理；不新增 SDD 阶段 / 工件 / 门禁 / `check` 项。

- **问题**：2.11.0 的判定表只覆盖 `proposal → specs → design → tasks → apply` 与 `verification` / `review`，且明确不覆盖子 Agent 会话内部；`requirement` 阶段早于 `openspec new change`，既无 OpenSpec artifact，也无 Change ID 与 `proposal.md`，导致 `stageStatus` 不认识该阶段、`resolveTrace` 因「无活跃 Change / openspec CLI 不可用」静默 `BLOCKED`，人工确认关口后的会话收口没有运行时判据。
- **结论产物判据（非 OpenSpec 阶段统一口径）**：`EVIDENCE_STAGES` 扩为 `requirement` / `verification` / `review`；`requirement` 的判据为 `.ai-standard/local/context/evidence/requirement.json|md`（或 `--evidence` 指定文件）中 `conclusion: PASS`，且含 `reqId` / `confluenceUrl` / `confluenceVersion`（与 `requirement-fetch` 及人工确认的评审结论同源）。产物由 **Main** 按 §8.4 / §8.2 在人工确认关口收录落盘，**不得由子 Agent 自行写入或把未确认结论标为 PASS**；评审结论未确认时写 `NEEDS_HUMAN_REVIEW` / `BLOCKED`，不触发换会话。`spec` Agent 的分级与工件产出落在 `proposal.md` 与 OpenSpec artifact，由既有 artifact 判据覆盖，不单列阶段。
- **追溯锚扩展（不破坏既有口径）**：`cli/trace.js` 在 `openspec list --json` 返回 0 个活跃 Change 或 CLI 尚不可用时，先从 `requirement` 结论产物解析追溯锚（出处带文件路径 + sha256），此时 `changeId = null`、`changeStatus = not-created-before-proposal`；无证据或字段缺失时仍返回原有 `BLOCKED`（无活跃 Change 静默等待、不猜测、不回溯归档）。有活跃 Change 时 `proposal.md` 优先。`cli/handoff.js` 对 `changeId` 渲染显式说明「尚未创建 Change，进入 Proposal 阶段时由 openspec new change 创建」，仅允许 `requirement` 阶段；下一阶段入口指向「人工确认评审结论后派单 spec Agent」。
- **幂等键修复**：证据型阶段 `artifactFingerprint` 改为 `sha256(evidence 文件全文)`（此前为 `null`，`eventKey` 恒用 `no-fingerprint`，结论产物更新会被 `ctx.storage` 去重吞掉）；证据更新即允许再次交接。
- **覆盖范围与 CLI**：`stage-completion.md` §2 判定表 / §4 覆盖范围同步（L1 简化口径为 `requirement` / `verification` / `review`）；`context status|trace|handoff` 的 `--stage` / `--evidence` / `--trace` 支持 `requirement`，`context-management/README.md` 追溯锚表与流程图同步。插件代码无需改动，经 `stagesForLevel()` 与 `resolveTrace()` 自动生效。
- **版本同步与测试**：四处版本与三篇 `docs/` 配套版本升到 2.12.0；`README.md` 测试数 25 → 26；新增 1 个用例覆盖 `requirement` 判定 / 追溯锚 / Handoff 端到端、L1/L2 阶段列表、证据指纹与未确认口径，同步 `stagesForLevel('L1')` 既有断言；`npm test` 26/26 通过、`npm run pack:check` 仍 79 文件、新装项目仍 16 PASS。

## 2.11.0

把 Main Agent 的**内容型职能**按阶段拆成两个子 Agent，Main 退为**纯编排器**（只保留整个流程的运转）；不改变流程顺序、工件、门禁与 `check` 项。

- **问题**：2.7.0 usage-lens 实测（REQ-20261224-001）显示 31.57M tokens / 210 步 / 平均 ~150k 每步，`main` 单会话 136 步占 67.4%，`read` 增量 240.92k 产生 8.03M 重读成本；每 1 token 早期插入约在余下 33 步被反复重读。固定开销 13.06k/请求里团队规范仅 3.16k（总量 2.1%），**精简规范正文没有杠杆**；按 `optimization/methods/context-audit.md` 的杠杆排序，「阶段换会话 / 交接产物复用」是第一杠杆。根因是 `main` 作为唯一 primary 会话，把「流程运转」与「内容生产」混在同一会话，步数与前缀不可控。
- **新增**（2 个外部基线文件，落在 `standard/opencode/agents/`，由 `init` / `sync` 安装到项目 `.opencode/agents/`）：
  - `requirement.md`（**Requirement Agent · 需求与评审**）：`mode: subagent`，`subagent` 全 deny；调用 `requirement-fetch` 获取 Confluence 正式需求、调用 `grill-me` 完成评审并产出需求评审报告与需求决策记录（已确认决策 / 待确认事项 / 需求范围调整 / 评审结论），按 `grill-me` §6 沉淀到 Confluence「需求评审与决策记录」5.1–5.4；逐轮问题由 Main 转呈用户、答复作为增量派单回传同一子会话，**人工确认关口与 Confluence 人工审核合并归 Main**（子 Agent 后台会话不直接与用户交互、不自行代表人工确认）；L1 轻量确认记录例外按 `02-decision-and-review.md` §6 执行。
  - `spec.md`（**Spec Agent · 工件与分级**）：`mode: subagent`，`subagent` 全 deny；调用 `team-change-classify` 判 L1/L2，L2 按 `team-spec-driven` 生成并校验 `Proposal → Specs → Design（按需）→ Tasks` 工件（`check-schema.sh` / `openspec validate --strict`），Proposal 必填追溯信息对齐 `templates/proposal.md`，执行 `doc-sync` 三检查点（L1 仅交付前一次轻量检查）。
- **回传契约（收益能否兑现的关键）**：两个新 Agent 按 §8.4 以**单次完整文本**作为最后一条回复，只回传**结论最小集 + 出处指针（路径 + sha256）+ `PASS`/`FAIL`/`NEEDS_HUMAN_REVIEW`/`BLOCKED` 口径**；不回传 Confluence 正文、评审问答、工件全文与文档差异全文，长报告由 Main 收录后按 §7.1 落盘切片读取。派单输入白名单（§8.4）扩为 REQ ID、Confluence URL 与版本、已人工确认的决策指针、实现范围与 Design 契约片段、权威工件路径与阶段结论；不带聊天记录整段、上一会话完整输出与未确认决策。空回传仍按 §8.4 标 `BLOCKED`、续接原会话补一次输出请求，Main 不代下结论。
- **Main 编排化**：`standard/opencode/agents/main.md` 的 `subagent` 白名单由 `coder` / `review` 扩为 `requirement` / `spec` / `coder` / `review`；调度顺序改为派单式（`REQ ID → requirement → 人工确认 → spec → coder（按范围，≤3 并行）→ 验证 → review → git-workflow-guard → Commit/MR → CI → 交付归档`）。Main 只保留流程顺序与跳步控制、派单范围与跨范围契约收口、人工确认关口、结论口径与交付门禁判定、回传收录与落盘、§8.2 会话收口触发；**不亲自读 Confluence 正文、不做评审/分级、不写 OpenSpec 工件、不整理文档差异、不写实现代码、不替 `review` 下结论**。
- **规范与文档同步**：`standard/agents-rules.md` §3 步骤标注执行主体、§4 分工表改为 5 行并补内容型子 Agent 说明、§8.4 派单白名单与回传契约覆盖 4 个子 Agent；`standard/AGENTS.md` 摘要「Agent 分工」行、`standard/README.md` / `standard/INDEX.md`、README §4.1 表格与目录树/边界/测试数、示例工程 README 与 config、`docs/team-training-6.1-agent-roles.md`（§6.1 建议修订稿升级为五角色、对照表增 2.11.0 列、FAQ 与检查清单同步；2.1.0 的 4→3 对照保留为历史事实）、三篇 `docs/` 配套版本与检查清单、`context-management/README.md` 与 Optimization 方法文档中的 Agent 举例同步。
- **口径边界**：**不新增 SDD 阶段 / 工件 / 门禁 / `check` 项**，仍是 16 PASS / 0 FAIL；不改 OpenSpec `schema.yaml` / `config.yaml` / 4 份模板 / 5 个团队 Skill / `opencode.jsonc` 团队项（`default_agent: main`、`skills`、`instructions`、`tool_output`、Confluence MCP）/ Git Hook / 交付门禁 8 条 / L1 快速通道与流程回退口径；Main 不写实现、`review` 只读隔离、实现与审查分离、Confluence 唯一权威均不变。新增的是**Agent 层按阶段拆分**，不是新增研发阶段。基线 29 文件（`.ai-standard/` 内）不变，外部基线 8 → 10 文件，npm 包 77 → 79 文件。
- **CLI**：`lib/commands/check.js` 的「OpenCode Agents」项名单由硬编码改为 `opencode.agentNames()` 动态生成（main 优先、其余字母序），避免角色结构变化后文案漂移；`agentNames()` / `agentFiles()` / `installAgents()` / `sync` 的 `opencode.agents` 同步仍由 `standard/opencode/agents/` 自动派生，无需改代码。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 与两处安装命令升到 2.11.0；README 版本图 / 目录树 / §4.1 / §9 边界 / §10 测试数、三篇 `docs/` 配套版本与检查清单同步到 2.11.0 / 79 文件 / 25 用例；历史版本陈述保留为事实。
- **测试**：新增 1 个用例（5 个 Agent 定义落盘、`externalFiles` 10 项、基线 29 文件、Main 白名单 4 个、两个新 Agent 的 subagent/deny/输入白名单/回传契约/人工确认口径、正文与摘要同步、check 16 PASS 且名单动态、Skill 仍 5 个、`opencode.jsonc` 团队项不变、包 79 文件），并同步既有断言（init 落盘文件列表、`externalFiles` 8→10、`opencode.agents` 名单、四处包文件数 77→79、测试数 24→25）；`npm test` 25/25 通过；`npm run pack:check` 79 文件。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.11.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 按 `externalAdded` 补装 `requirement.md` / `spec.md`、同步 `ai-standard.config.json` 的 `version` 与 `opencode.agents`、更新 `AGENTS.md` 托管区块；**无新增 `.ai-standard/` 内落盘基线文件**。Context Management V1.0 的判定表仍只覆盖 `proposal → specs → design → tasks → apply` 与 `verification` / `review`，且明确不覆盖子 Agent 会话内部；`requirement` 阶段的自动换会话若需运行时支持，须另按非 OpenSpec 阶段的结论产物判据扩展，本次不改插件、不新增阶段。token 收益**不承诺幅度**，须下一轮同口径用量数据对照 `read` 重读 8.03M / 每步前缀 ~150k / main 占比 67.4% 三个基线指标验证。

## 2.10.1

修复 **Context Management V1.0 追溯锚手配问题**：REQ ID、Confluence URL/版本、OpenSpec Change 都是研发流程产物，不是 OpenCode 启动配置；2.10.0 要求在 `opencode.jsonc` 的 `plugins[].options` 手配这些字段，与 §0 / §8.1「权威来源是 Confluence 与 OpenSpec 工件」及 `main.md` 的流程时序（Change 在 Proposal 阶段才由 `openspec new change` 创建）冲突，导致每换一个 REQ 都要改配置并重启服务。

- **新增**：`context-management/cli/trace.js` 的 `resolveTrace()`，在每次阶段完成事件现场解析追溯锚——`changeId` 来自 `openspec list --json` 的活跃 Change（0 个 → `BLOCKED` 静默等待，不猜测、不回溯归档；多个 → 按各 `proposal.md` 必填 `**REQ ID**` 行唯一匹配，否则要求显式消歧），`reqId` / `confluenceUrl` / `confluenceVersion` 来自对应 `proposal.md`「追溯与需求信息」必填行（与 `requirement-fetch` 从 Confluence MCP 获取的结果同源），每项出处带 `proposal.md` 路径 + sha256。**废弃 `plugin/index.js` 中按 mtime 猜目录的 `detectChange()`**。
- **接入**：`plugin/index.js` 的 `activeContext()`（含 `compaction` hook 与 `session.compaction.ended` 分支）与 `cli/index.js` 的 `runStageCompletion()` 共用 `resolveTrace()`；`options` 仅作显式覆盖与多 Change 消歧，不再作为常规必需输入；不调 Confluence MCP、不调模型、不读聊天记录或会话摘要。
- **CLI**：新增 `ai-dev-standard context trace`（零配置自查追溯锚）；`context status` / `context handoff` 支持自动解析 Change 与追溯锚，`--change` / `--req` / `--confluence-url` / `--confluence-version` 改为可选显式覆盖。
- **启用方式**：`opencode.jsonc` 只需 `"plugins": ["./node_modules/@team/ai-dev-standard/context-management/plugin"]`，改后 `opencode service restart`。已按 2.10.0 手配的项目可删除 `options` 中的四项需求字段（策略项如 `defaultStrategy`、`deterministicCompaction` 可保留）。
- **边界与版本**：不改 OpenSpec Schema / 阶段依赖 / 3 Agent / 5 Skill / `AGENTS.md` / `check` 16 项 / 基线 29 + 外部 8；包 76 → 77 文件；四处版本与三篇 `docs/` 配套版本、测试数 23 → 24 同步；`npm test` 24/24，`npm run pack:check` 77 文件。

## 2.10.0

新增 **Context Management V1.0**：把 2.9.0 Optimization 诊断出的「阶段换会话 + 交接产物复用」杠杆工程化为**独立、可选、旁挂式**运行时能力；默认 New Session 为主、Compaction 兜底。**不是新的 SDD 阶段**，不修改 OpenSpec Schema 与阶段依赖、不影响现有自动化 AI Coding 流程。

- **问题**：自动化 SDD 多阶段持续累积历史上下文，Input / Cache Token 按「前缀增长 × 步数」放大。既有 §7（长度侧）与 §8（输入侧、8.2 会话收口触发）只是 `instructions` 注入的行为规范，没有运行时执行器；`optimization/` 只出分析与建议，需人工确认。需要在阶段完成事件上做确定性交接并管理 Session，同时保证压缩/摘要不改已确认业务规则。
- **实施前检查**：本机 OpenCode CLI **v2.6.7**（V2 API，214 operations / 628 schemas）、`@opencode/plugin` 2.5.0 V2 写法（`Plugin.define` / `ctx.event.subscribe` / `ctx.session.hook` / `ctx.session.compact|create|instructions.entry.put`）；OpenSpec CLI 全局 2.3.0（包锁定 2.4.1）的 `status --json` 提供 artifact 状态与依赖，`lifecycle` 只解析 6 个内置 hook 的 agent instructions、**不执行命令**，故不能作为阶段完成事件源；现有自动化流程由 `opencode.jsonc` + `main.md` + 5 Skill + `team-spec-driven` Schema + `check` 门禁组成。
- **新增模块**（13 个随包文件）：`context-management/README.md`（定位、opt-in 启用、CLI、边界）；`templates/stage-handoff.md`（统一 Stage Context Handoff 模板 V1.0，7 节）；`methods/stage-completion.md`（复合判定 / 判定表 / eventKey 幂等键 / L1 简化覆盖）、`methods/new-session-policy.md`、`methods/compaction-policy.md`；`cli/stage-status.js` / `handoff.js` / `persist.js` / `session.js` / `index.js`（纯 Node CJS、无新依赖）；`plugin/package.json` + `plugin/index.js`（OpenCode V2 opt-in 插件）；`lib/commands/context.js`（`ai-dev-standard context status|handoff|validate|plan` 人工复现入口）。
- **阶段完成事件与 Session 管理**：插件订阅 `session.execution.succeeded` / `session.idle` / `session.tool.success` / `filesystem.changed` / `session.compaction.*` 作为**运行时候选信号**，由 `openspec status --json` 的 `artifacts[].status` / `requires` / `artifactPaths` 与门禁结论产物作为**决定性判据**；`PASS` 且 `eventKey = sha256(reqId+change+stage+artifactFingerprint)` 未处理时，确定性生成 Handoff → 持久化 → 策略分流 → 执行 `ctx.session.*`，结果写 `ctx.storage` 去重。判定不通过则完全不动作。
- **两种策略**：默认 `new-session`（`ctx.session.create` 不设 `parentID`、不 fork、不 import transcript，`instructions.entry.put({key:"team/stage-handoff"})` 只注入第 0–5 节最小集，再按需 `prompt` 下一阶段入口）；`compaction` 仅在平台已触发压缩或阶段内长会话需继续时兜底，通过 `ctx.session.hook("compaction")` 的 `event.result = { summary }` 提供**确定性摘要跳过模型压缩**，`session.compaction.ended` 后逐条核对规则锚，不一致标 `BLOCKED` 并回退独立 New Session。
- **规则不变性（需求 8）**：Handoff 第 2 节为 IMMUTABLE 只读引用区（规则 ID / 出处 / 版本 / 精确指针 / 人工确认），不写规则正文的改写或归纳；`ruleAnchorHash` + `handoffHash` 双哈希，摘要只允许涉及状态与待办且保留来源标记与结论口径。第 1 节固定承载 REQ ID、Confluence URL 与版本、决策记录章节、OpenSpec Change、Schema、L1/L2、工件路径 + sha256、Commit / MR / CI（需求 7）。
- **阶段产物持久化（需求 4）**：可追溯产物落 `.ai-standard/local/context/<req>/<change>/<stage>/`（`handoff.md` + `stage-record.json` + `index.json`，项目级 overlay、可纳入 Git、不进基线哈希）；运行时快照在 `${TMPDIR}/ai-dev-standard/context/`，按 §7.1 不进 Git；权威工件只读引用，不改动。
- **口径边界（需求 9 / 10）**：不改 `schema.yaml`（4 artifact / `requires` / `apply`）、`openspec/config.yaml`、3 个 Agent、5 个 Skill、`AGENTS.md` 摘要、`agents-rules.md` §7/§8 正文、`opencode.jsonc` 团队项、`check` 16 项、Git Hook 与交付门禁；不进 `standard/` / `INSTALLED.json` / `init` / `sync` 安装清单、不注册第 6 个团队 Skill、不增加 `core/skill-guidance` 固定前缀；不新增阶段 / 工件 / 门禁 / `check` 项，不用 `experimental/automation` 作主路径。插件不拦截 `prompt` admission、不改写主循环 `messages`、不改权限 / 模型 / 工具集。基线 29 文件 + 8 外部文件不变，新装项目仍 **16 PASS / 0 FAIL**；npm 包 **63 → 76 文件**。
- **版本同步**：`package.json` version 与 `files`（新增 `context-management/`）、`standard/openspec/openspec-version`、`examples/business-project/ai-standard.config.json`、两处安装命令升到 2.10.0；README 版本图 / 目录树 / 随包说明 / §8.1 files 清单 / §9 边界 / §10 测试数，三篇 `docs/` 配套版本与检查清单同步到 2.10.0 / 76 文件 / 23 用例；历史版本陈述保留为事实。
- **测试**：新增 1 个用例（13 个随包文件齐全、插件 V2 API 口径、`files` 白名单仍 5 个团队 Skill、包 76 文件、init 不落盘、基线 29 文件、`opencode.jsonc` 无本模块注册、`check` 仍 16 PASS、CLI 核心阶段检查 / Handoff 双哈希 / 规则不变性 / 策略计划可用），并同步 3 处既有包文件数断言 63 → 76；`npm test` 23/23 通过；`npm run pack:check` 76 文件。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.10.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 只同步 `standard/openspec/openspec-version` 的版本号与 `AGENTS.md` 托管区块（版本号驱动），**无新增落盘基线文件**；`context-management/` 只出现在 `node_modules/@team/ai-dev-standard/context-management/`，不出现在业务项目目录。插件需在 `opencode.jsonc` 的 `plugins` 中显式配置 `./node_modules/@team/ai-dev-standard/context-management/plugin` 并给出 `reqId` / `changeId` 等选项才生效（见 `context-management/README.md`）；未启用时流程与 2.9.0 完全一致。

## 2.9.0

新增 **Optimization 独立诊断能力**：把此前零散的 usage-lens 用量诊断沉淀为随包分发、按需加载的分析方法、报告模板与 `team-optimization` Skill；**不是新的 SDD 开发阶段**，不改动公共基线、流程与门禁。

- **问题**：2026-12-24 至 12-25 的用量诊断一直以人工方式下钻 `opencode.db` 与 usage-lens 报告，口径（真实统计 / 估算、按会话切分重复、cache 不等于浪费、杠杆排序）只留在线下分析里，无法复用与交接；而把诊断能力注册为常驻团队 Skill 会让 `core/skill-guidance` 多出目录项，给每一次日常请求增加固定前缀，与「降低 Token 消耗」的目标相反。需要一个**独立、按需加载、有统一口径和报告模板**的持续改进机制。
- **新增能力**（5 个随包文件）：`optimization/README.md`（功能定位、触发方式、使用说明、与基线的关系）；`optimization/methods/token-analysis.md`（数据源三层、真实统计 vs 估算、前缀乘积模型与缓存判定、八类异常信号、中间产物契约）；`optimization/methods/context-audit.md`（七类上下文来源逐项六字段审计、必要性四档、三类重复不得混算、Agent 执行效率、七类建议分类与优先级、输出契约）；`optimization/templates/optimization-report.md`（六段结构 + 数据口径与可用性声明 + 人工确认门禁）；`skills/team-optimization/SKILL.md`（输入、8 步执行流程、10 条实现约束、输出契约、与 SDD 链路互不调用）。
- **分发形态与口径边界**：`package.json` 的 `files` 新增 `optimization/` 与 `skills/`，随 npm 包分发但**不落在 `standard/` 内** —— 不进入 `INSTALLED.json` 基线哈希清单、不由 `init` / `sync` 安装到业务项目、不注册为第 6 个团队 Skill（`aiDevStandard.skills` 仍 5 个）、不写进 `opencode.jsonc` 的 `skills` / `instructions`、不进 `AGENTS.md` 摘要与 `agents-rules.md` 正文。因此对每请求固定前缀（`core/skill-guidance` 目录项）**零影响**。不新增阶段 / 工件 / 门禁 / `check` 项，新装项目仍是 **16 PASS / 0 FAIL**；基线 29 文件 + 8 个外部文件不变，`opencode.jsonc` 配置项不变；npm 包 **58 → 63 文件**。
- **方法口径**：V1.0 只实现主动触发；优先支持单次 Session 与单个 REQ。优先复用 OpenCode 本地 Session 数据（`~/.local/share/opencode/opencode.db` 只读）与既有 Usage Lens 报告，不重复开发 Token 统计能力、不新增统计脚本。对无法获取的指标（Reasoning Token、各阶段分布、REQ/Agent/阶段关联）明确标记 `N/A` / 数据缺失，**不允许推测**；真实统计与估算分列，估算须注明方法与偏差；**不把 Cache Read 直接认定为浪费**，重复按会话切分且不能仅凭重复认定浪费；所有优化建议需人工确认后才能实施，不允许自动修改正式团队规范。
- **触发方式**：开发人员通过宿主 Skill 加载、临时注册到项目配置或人工执行三种方式主动启动 `team-optimization`；定期触发、异常触发与流程变更回归分析留待后续版本。报告属诊断产物，不写入 `.ai-standard/` 与 OpenSpec 工件目录，建议放项目自有评审/度量位置。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 与两处安装命令升到 2.9.0；README 版本图 / 目录树 / 发布同步清单 / §9 边界 / §10 测试数、三篇 `docs/` 配套版本与检查清单同步到 2.9.0 / 63 文件 / 22 用例；历史版本陈述保留为事实。
- **测试**：新增 1 个用例（Optimization 随包分发且文件齐全、不进 `standard/` 与基线哈希、`skills` 数组仍 5 个、`check` 仍 16 PASS、方法与模板口径完整），并把两处包文件数断言 58 → 63；`npm test` 22/22 通过；`npm run pack:check` 63 文件。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.9.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 只同步 `standard/openspec/openspec-version` 的版本号与 `AGENTS.md` 托管区块（版本号驱动），**无新增落盘基线文件**；Optimization 内容只出现在 `node_modules/@team/ai-dev-standard/optimization/` 与 `.../skills/`，不出现在业务项目目录；项目自定义内容与区块外内容不受影响。

## 2.8.0

把 §7 从「命令输出纪律」扩为「工具结果纪律」，覆盖实测中最大的上下文增量来源；§8.2 补会话收口触发，`check` 的 `tool_output` 项从存在性加严到值有效；不新增阶段、工件、门禁与 `check` 项。

- **问题**：2026-12-24 的 usage-lens 实测（REQ-20261224-001，2.7.0）显示 31.57M tokens / 210 步 / 97.6% cache re-read，平均约 150k 每步，main 单会话 136 步占 67.4%。按「增量 → 重读成本」估算，`read` 240.92k ≈ 8.03M 为第一大头（是 `shell` 3.46M 的 2.3 倍），`execute` 2.34M、`skill` 1.31M、`webfetch`/`websearch` 0.91M 合计约 4.6M 完全在 §7 射程外；§7.2 对文件读取只有半句「读大文件前先确认行数并分段」。固定开销 13.06k/请求里团队规范仅 3.16k（24%，总量 2.1%），成本杠杆不在正文长度而在覆盖面与会话长度。`check` 的「OpenCode 工具输出上限」只看字段存在，项目放宽上限也判 PASS；`check` 全为静态校验，16 PASS 与运行时上下文治理不重叠。
- **规范正文**：`standard/agents-rules.md` §7 改名「工具结果纪律（强制）」，7.1 适用范围扩到命令输出、文件读取、外部检索、Skill 结果与执行结果，补非命令类等价写法（分段读取、同一区间不重复读、结果较大时落盘切片、一次检索多次切片），7.2 补禁止项，7.4 补明 `tool_output` 不保护文件读取与外部检索结果；§1 红线与 `standard/AGENTS.md` 摘要两行同步。§8.2 末尾新增**会话收口触发**：上下文压缩、中断恢复、跨阶段交接或前缀明显膨胀时按最小集写交接产物并开新会话，新会话先读交接产物再逐项核验，事件型触发不设固定阈值；8.1–8.5 小节结构不变。`standard/opencode/agents/main.md` 补一句「回查优先读交接产物，不逐源重扫」。
- **校验加固**：`lib/opencode.js` 增 `parseToolOutput` / `validToolOutput` 与 `configStatus().toolOutputValues` / `toolOutputValid`；`lib/commands/check.js` 的「OpenCode 工具输出上限」项加严为「正整数且不超过团队默认 1200 / 40960」，项目可自定义得更严、不得把安全网关掉，被放宽或填坏即 FAIL 并提示手动改回（`sync` 不覆盖项目自定义值）。不新增 `check` 项，仍 **16 PASS / 0 FAIL**。
- **口径边界**：不新增研发阶段 / 工件 / 门禁；基线 29 文件 + 8 个外部文件不变，`opencode.jsonc` 配置项不变，npm 包仍 58 文件；不动 §3 流程、§4 权限、§5 交付门禁、2.7.0 L1 快速通道口径与 2.6.0 回传契约。§7 / §8 仍共用 `instructions` 注入链路，`check` 不逐条检测模型行为；正文每请求注入，本次约增 0.4k，收益目标由下一轮同口径用量数据验证，非承诺值。
- **随包文档**：`docs/team-shell-output-discipline.md` 换用本次实测数据、补「怎么读下一轮数据」人工检查清单与三个基线指标（`read` 重读 8.03M / 每步前缀 ~150k / main 占比 67.4%）；`docs/team-context-handoff-discipline.md` 补会话收口触发与「病灶会转移」的诚实口径；三篇 `docs/` 配套版本与测试数同步；均不进基线 prompt、不安装到业务项目，不新增随包文件。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 与两处安装命令升到 2.8.0；README 版本图 / 目录树 / 项目级适配表 / §9 边界 / §10 测试数、基线 `standard/README.md`、CLI 输出文案术语同步。
- **测试**：新增 2 个用例（§7 扩面与 §8.2 收口触发随基线生效、摘要与 main 定义同步、包仍 58 文件、check 仍 16 PASS；`tool_output` 放宽 / 非法值判 FAIL、更严值 PASS 且 `sync` 不覆盖、删配置可补齐），并同步 4 处既有断言（§7 标题与红线措辞），`npm test` 21/21 通过；`npm run pack:check` 58 文件。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.8.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 更新 `.ai-standard/agents-rules.md`、`.ai-standard/README.md`、`.opencode/agents/main.md` 与 `AGENTS.md` 托管区块摘要；无新增落盘基线文件，项目自定义内容与区块外内容不受影响；项目若曾放宽 `tool_output`，`check` 会 FAIL 且 `sync` 不覆盖，需手动改回。

## 2.7.0

给 L1 补一套统一的「快速通道」减免口径，消除各 Skill / 标准对 L1 反向要求完整工件、三检查点 doc-sync、完整追溯链与人工文档合并的冲突；**不改流程顺序、不动红线、不新增阶段/工件/门禁/`check` 项**。

- **问题**：L1 名义上只减掉 OpenSpec 五件套，后续关口与 L2 几乎相同，且口径互相打架——`04-doc-sync.md` 与 `doc-sync` Skill 把「六大维度 + 三个检查点」定为全局强制，L1 无工件时维度 2/3 空跑；`git-workflow-guard` 与 `04-git-and-traceability.md` 把含 `OpenSpec Change` / `Archive` 的追溯链列为「记录完整」条件，L1 天然不满足却无例外；`team-change-classify` 输出契约只有 L2 形态样例（`openspec.required: true` + 六件 artifacts），容易反向引导；`05-quality-gates.md` §1 第 6 条与 `04-doc-sync.md` §5 让 L1 也必须走一次「新增章节、人工审核、人工合并」；L1→L2 升级只有「范围扩大必须重新评估」，缺具体动作。
- **规范正文**：`standard/common/rules/03-change-classification.md` 新增 **§6 L1 快速通道**，6 个小节统一收口：§6.1 评审阶段深度（逐维信号识别与人工确认不省，只减报告/决策记录/多轮交互，改轻量确认记录）；§6.2 doc-sync 仅 `pre-delivery` 一次轻量检查、无工件维度标 `N/A`；§6.3 追溯链拆 L1 / L2 两条；§6.4 独立 Review 与 CI 必须保留 + L1 轻量审查清单 + 命中 L2 信号即 `FAIL` 重新分级；§6.5 Confluence 人工同步按需、门禁口径；§6.6 L1→L2 升级四步；§6.7 禁止事项（不补工件、不自审/抽样跳过 Review、不把分级前移、不新增 L0/L3）。`02-decision-and-review.md` 新增 §6 评审阶段深度表；`04-git-and-traceability.md` §2、`05-quality-gates.md` §1 与 §4、`04-doc-sync.md` §2.6/§3/§5/§7、`03-independent-review.md` §2/§5 同步 L1 口径。
- **Skill 与 Agent 口径**：`team-change-classify` 输出契约补 `fastTrack` / `waivers` 与 **L1 输出样例**（`openspec.artifacts` 恒空）；`doc-sync` 加检查点/维度/追溯链/同步例外表；`git-workflow-guard` 检查项按 `level` 分支并加「L1 口径」节；`grill-me` §5/§6 补轻量确认记录例外（不动 §1.5 结束条件、§4 人工确认、§8 协作顺序）；`agents-rules.md` §3.4/§3.7/§5.6、`main.md` 第 6/7 条与快速通道段、`review.md` 检查项与输出段、`AGENTS.md` 摘要、`INDEX.md` / `skills/INDEX.md` / `standard/README.md` 同步。
- **口径边界**：分级仍在 `requirement-fetch → grill-me → 人工确认` 之后；REQ ID、独立 Review、CI 红线不变，CI 与 Review 仍可并行且须全部通过。不新增阶段/工件/门禁/`check` 项，新装项目仍是 **16 PASS / 0 FAIL**；基线 29 文件 + 8 个外部文件不变，`opencode.jsonc` 配置不变，npm 包仍是 58 文件。L1 减免的是工件、检查深度与不必要的人工文档动作，不是环节顺序。
- **随包文档**：三篇 `docs/` 配套版本与测试数同步到 2.7.0；`README.md` §6 补 L1 快速通道说明，§10 测试数同步；均不新增随包文件。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 与两处安装命令升到 2.7.0。
- **测试**：新增 1 个用例（§6 快速通道 / 分级顺序不变 / doc-sync 与追溯链 L1 例外 / L1 输出契约 / Review 与 CI 保留 / 门禁按需 / check 仍 16 PASS），`npm test` 19/19 通过；`npm run pack:check` 58 文件。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.7.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 会更新本次涉及的基线正文、Skill、Agent 定义与 `AGENTS.md` 托管区块摘要；无新增落盘基线文件，项目自定义内容与区块外内容不受影响。

## 2.6.0

补齐「子会话结论怎么回传」的契约，消除「review 会话已结束但回传内容为空」的编排断点；不新增阶段、工件、门禁与 `check` 项。

- **问题**：独立 Review 阶段出现子会话结束却拿不到审查报告。规范此前只规定报告**内容**（`review.md` 输出段 / `03-independent-review.md` §5），没规定报告**落在哪、怎么回传、怎么算收到**：`review` 的 `edit` / `shell` 权限全 deny，唯一出口只有最终回复，与 §8.2「交接产物写入可追溯位置」存在冲突；`tool_output` 兜底上限（1200 行 / 40960 字节）若作用于子会话回传会截断长报告；派单输入白名单较窄时 review 按 §8.1 早停只输出状态标记；采集侧以最终结论字段判定「已收到报告」，缺字段即判空。
- **规范正文**：`standard/agents-rules.md` §8.4 由「派单输入白名单」扩为**派单与子会话回传契约**，新增三条：回传契约（结论以单次完整文本作为子会话最后一条回复输出，不拆分片、不写入思考或工具调用、不以收尾语代替报告，review 结论置于末尾）、落点收口（review 不自行落盘，由 Main 收录并写入 8.2 可追溯位置，需要时按 7.1 切片读取）、空回传处理（空 / 缺最终结论 / 只有状态标记按 §6 标 `BLOCKED`，续接原会话追加一次仅要求输出的请求，仍为空则按 §5 回退独立 Review 阶段，Main 不得代下结论）。§7.4 补一条边界：`tool_output` 只作用于单次工具结果，不适用于子会话结论回传。`standard/AGENTS.md` 托管区块补一行摘要兜底。
- **Agent 与标准口径**：`standard/opencode/agents/review.md` 输出段明确「唯一出口是会话最后一条回复」、核实不到权威工件时仍输出完整报告框架并标注 `BLOCKED` / `NEEDS_HUMAN_REVIEW`、不得只吐状态标记；`standard/common/standards/03-independent-review.md` §5 同步结论置于末尾与回传契约引用，不新增报告字段。
- **口径边界**：不新增 `check` 项——仍与 §7 / §8 共用同一条 `instructions` 注入链路，新装项目仍是 **16 PASS / 0 FAIL**；基线 29 文件 + 8 个外部文件不变，`opencode.jsonc` 配置不变，npm 包仍是 58 文件。回传契约约束的是「结论以什么形式出现在哪里」，不改变 §3 流程、§5 交付门禁与 §6 输出要求；采集侧的通道与判定逻辑属业务系统编排器，不在本包内。
- **随包文档**：`docs/team-shell-output-discipline.md` 补 `tool_output` 作用对象边界与检查清单项；`docs/team-context-handoff-discipline.md` 宣贯清单补「验收子会话回传」项。两篇均不进基线 prompt、不安装到业务项目。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 与两处安装命令升到 2.6.0；README 版本图、培训文档配套版本与测试数同步。
- **测试**：新增 1 个用例（§8.4 回传契约 / §7.4 边界 / review 输出口径 / 03 标准引用 / 摘要兜底 / check 仍 16 PASS），`npm test` 18/18 通过；`npm run pack:check` 58 文件。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.6.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 会更新 `.ai-standard/agents-rules.md`、`.ai-standard/common/standards/03-independent-review.md`、`.opencode/agents/review.md` 与 `AGENTS.md` 托管区块摘要；无新增落盘基线文件，项目自定义内容与区块外内容不受影响。

## 2.5.0

把「会话与上下文交接纪律」单独成节 §8，与 2.4.0 的 §7 并列：§7 管上下文的**长度侧累积**，§8 管**输入侧污染**，两者互补、不得互相替代。

- **问题**：2.4.0 的 §7 + `tool_output` 只解决「输出怎么进上下文、进多少」，治不了「什么有资格进上下文」。会话启动、上下文压缩续接、任务中断恢复、Agent 派单时，聊天记录、历史推测、过期结论、未确认决策、AI 建议被当成正式依据带进来，污染输入侧；落盘切片与平台输出上限只削长度、不净化来源，且没有等价的平台开关能自动拦截。
- **规范正文**：`standard/agents-rules.md` 新增 §8（强制），5 小节：8.1 上下文只从权威来源重建（Confluence / OpenSpec 工件 / Git-MR-CI 状态 / 代码现状 / 基线，聊天记录与推测仅作线索，逐项标注出处，无法核实标 `NEEDS_HUMAN_REVIEW` / `BLOCKED`）；8.2 交接最小集与落点（REQ ID、阶段与分级、已确认决策、未确认事项、工作区状态等写入可追溯位置，不得只留在聊天记录里，不新增阶段 / 工件 / 门禁）；8.3 禁止跨会话继承污染（不继承被推翻结论与试错方案，压缩摘要不得把推测改成事实，不得整段灌入无关历史）；8.4 Agent 派单输入白名单（范围 + Design 契约片段 + REQ ID + 权威工件路径，子会话结论由 Main 回权威来源核对后收口）；8.5 生效方式（由 `instructions` 注入，`check` 只校验注入链路）。§1 红线补一条指针，`standard/AGENTS.md` 摘要与 §7 摘要行并列补一行兜底。
- **口径边界**：不新增 `check` 项——§8 与 §7 共用同一条 `instructions` 注入链路，`check` 只校验链路与兜底配置存在，不逐条检测模型是否把聊天记录当权威来源；新装项目仍是 **16 PASS / 0 FAIL**。基线 29 文件 + 8 个外部文件不变，`sync` 随版本升级同步正文与托管区块摘要；项目级适配仍不得削弱 8.1 的权威来源准入。
- **随包文档**：新增 `docs/team-context-handoff-discipline.md`（两侧对照、三类污染入口、三层落点、为什么必须单独成节、诚实口径与宣贯清单），与 `docs/team-shell-output-discipline.md` 互为姊妹篇，均不进基线 prompt、不安装到业务项目；后者补齐 §1 结论与检查清单的 §8 分工说明。npm 包 57 → 58 文件。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 与两处安装命令升到 2.5.0；README（版本图 / 目录树 / 安装命令 / §9 边界 / §10）、基线 `README.md` 职责划分、培训文档配套版本与文件数 / 测试数同步。
- **测试**：新增 1 个用例（§8 正文与摘要兜底、随包文档与包文件数、check 仍 16 PASS），`npm test` 17/17 通过；`npm run pack:check` 58 文件。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.5.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 会更新 `.ai-standard/agents-rules.md`、`.ai-standard/README.md` 与 `AGENTS.md` 托管区块摘要；无新增落盘基线文件，`opencode.jsonc` 配置不变，项目自定义内容与区块外内容不受影响。

## 2.4.0

把「命令输出纪律」写进完整规范正文，并用 `opencode.jsonc` 的 `tool_output` 补上平台兜底上限；三层共识中「把规矩写进规范而不是靠自觉」这一层由既有 `instructions` 注入机制承接。

- **问题**：AI 用命令行「看世界」必然产生大量 shell 输出，不是故障；但会话数据呈现「早、碎、反复裸跑」——早期就灌入大输出、命令碎片化、同一命令反复重跑而不复用落盘日志，放大了上下文消耗。这不能靠模型自觉解决，OpenCode 也没有 Claude Code 官方 PreToolUse hook 的等价内置机制来自动改写测试命令。
- **规范正文**：`standard/agents-rules.md` 新增 §7 命令输出纪律（强制），§1 红线补一条指针。要求长输出命令先落盘再切片（`> "$LOG" 2>&1; echo "exit $?"` + 关键字定位 + 头尾切片）、一次运行多次查看不得重跑；禁止裸跑全量测试 / `cat` 大文件 / 全仓 `grep -r`，先用 `--stat` / `-l` / 精确路径收窄范围。明确 §5 交付门禁要求的完整测试仍须执行，只是输出同样落盘切片，约束的是「怎么看输出」而非「少跑测试」。`standard/AGENTS.md` 摘要同步加一行兜底。
- **平台兜底**：`lib/opencode.js` 新增 `TOOL_OUTPUT_LIMITS`（`tool_output.max_lines: 1200` / `max_bytes: 40960`；OpenCode 默认约 2000 行 / 51200 字节）与 `appendToolOutput` / `ensureToolOutput`；`init` 创建配置时写入、`sync` 对已有配置追加，项目自定义 `tool_output` 时尊重项目值不覆盖；`configStatus` 增加 `toolOutputConfigured`。
- **校验加固**：`check` 新增「OpenCode 工具输出上限」项，缺失配置判 FAIL、`sync` 可补齐。新装项目期望从 15 PASS 变为 **16 PASS / 0 FAIL**。
- **口径边界**：命令输出纪律靠 `instructions` 注入生效，`check` 只校验注入链路与兜底配置存在，**不逐条检测模型是否裸跑**；`tool_output` 仅安全网，不替代 §7。三层共识、Claude Code hook 对比、数据结论与核对日期写入随包 `docs/team-shell-output-discipline.md`，不进基线 prompt（沿用 2.1.0「运行时机制描述不写进基线」惯例）。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 与两处安装命令升到 2.4.0；README（目录树 / 命令表 / 项目级适配表 / check 口径 / §9 边界 / §10）、`.ai-standard/README.md`（基线）、培训文档配套版本与 PASS 数同步。基线 29 文件 + 8 个外部文件不变，随包 `docs/` 新增 1 份文档。
- **测试**：新增 1 个用例（tool_output 兜底上限由 init/sync 维护并被 check 保护），`npm test` 16/16 通过；`npm run pack:check` 通过。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.4.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 会更新 `.ai-standard/agents-rules.md`、`.ai-standard/README.md` 等基线文件、刷新 `AGENTS.md` 托管区块摘要，并给已有 `opencode.jsonc` 补上 `tool_output`；项目自定义的 `tool_output` 值保留，区块外的项目内容不受影响。

## 2.3.1

`init` 安装前先预检 OpenSpec CLI，已装即跳过 `npm install`，避免业务项目产生不必要的 `node_modules`。

- **问题**：2.2.1 起 `init` 无条件执行 `npm install` 安装 `@fission-ai/openspec@2.4.1`，但团队把 openspec 全局安装，业务项目里又多出一份本地依赖与 `node_modules/` / `package-lock.json`。
- **修复**：`init` 在 `npm install` 前调用 `detectOpenSpecCli()`，依次探测业务项目 `node_modules/.bin/openspec` 与 PATH 中的全局 `openspec --version`；**命令可用即跳过安装**（团队口径，不强制全局版本与锁定版本一致），仅在版本与 `2.4.1` 不符时给出提示，不阻断流程；未检测到 CLI 时才执行 `npm install`。
- **口径不变**：`package.json` 的 `devDependencies["@fission-ai/openspec"] = "2.4.1"` 仍由 `init` 写入、`sync` 同步版本，`check` 只校验声明，因此 15 PASS / 0 FAIL 验收不变；`--no-install` 与 `AI_STANDARD_NO_INSTALL=1` 保留。
- **测试**：新增 2 个用例（伪造 PATH 中的 CLI 验证跳过安装且不生成 `node_modules` / `package-lock.json`；无 CLI 与项目本地 CLI 两种探测结果），`npm test` 15/15 通过。
- **文档**：CLI help、README（目录树 / 命令表 / 选项 / §4.2 / 项目级适配表 / §9 / §10）、示例 README 同步；四处版本与培训文档配套版本、测试数同步到 2.3.1。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.3.1 && npx ai-dev-standard sync && npx ai-dev-standard check`。本次只改 CLI 安装预检逻辑与文档，基线文件无增删，`sync` 不产生新落盘内容；已全局安装 openspec 的项目执行 `init` 不再生成 `node_modules`。

## 2.3.0

把 `AGENTS.md` 从「团队规范全文」改为「红线摘要 + 项目自有内容」，完整正文移到 `.ai-standard/agents-rules.md` 并由 OpenCode 的 `instructions` 自动加载，从根本上消除业务项目编辑 AGENTS.md 与团队规范的冲突。

- **问题**：项目根 `AGENTS.md` 原托管区块承载完整规范，业务方编辑项目说明时容易误改团队规则；OpenCode 官方明确**不解析 AGENTS.md 内的文件引用**，单纯写「详见 .ai-standard/xxx.md」不能保证规范生效。
- **结构变更**：`standard/AGENTS.md` 瘦身为红线、门禁、流程与 Agent 分工摘要（约 30 行），仍注入业务项目 AGENTS.md 的托管区块；原完整正文移到 `standard/agents-rules.md`，安装为 `.ai-standard/agents-rules.md` 并纳入基线哈希校验，项目不得修改。
- **自动加载**：`init` / `sync` 在 `opencode.jsonc` 写入 `instructions: ["./.ai-standard/agents-rules.md"]`，追加而非覆盖项目已有的 `instructions` 条目，保留 JSONC 注释；OpenCode 会话启动时自动把正文作为系统指令注入上下文，本地文件改动热更新。
- **校验加固**：`check` 新增「OpenCode 规范指令」项，缺失注册判 FAIL。新装项目期望从 14 PASS 变为 **15 PASS / 0 FAIL**。摘要与正文内容一致，非 OpenCode 工具（不读 opencode.jsonc）仍可从 AGENTS.md 摘要获得红线兜底。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 升到 2.3.0；README / 示例 README / 培训文档的安装命令、配套版本与 PASS 数同步。安装到 `.ai-standard/` 的基线文件 28 → 29，npm 包 55 → 56 文件。
- **测试**：`npm test` 13/13 通过（新增 instructions 注册、保留项目条目、check 保护专项用例）；`npm run pack:check` 通过。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.3.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 会补装 `.ai-standard/agents-rules.md`、把 AGENTS.md 托管区块替换为摘要、并给已有 `opencode.jsonc` 补上 `instructions` 注册；项目写在区块外的内容与项目自己的 instructions 条目均保留。

## 2.2.1

修复「团队 Skill 已落盘但工具无法发现」的接入缺口，把 Confluence MCP 端点与 OpenSpec CLI 纳入 `init` 一次性落地，并加固发布产物边界。

- **问题**：5 个 `SKILL.md` 按 V1.2 §3 装在 `.ai-standard/skills/`，但 OpenCode 只发现 `.opencode/skills/` 等约定目录或 `opencode.jsonc` 中显式声明的 `skills` 源；此前生成的配置只有 `default_agent: main`，模型看不到这些 Skill，`check` 却报 PASS。
- **修复**：`init` / `sync` 在 `opencode.jsonc` 写入 `skills: ["./.ai-standard/skills"]`，追加而非覆盖项目已有 `skills` 条目，保留 JSONC 注释；`check` 新增「OpenCode Skill 注册」校验，缺失注册判 FAIL。Skill 文件仍只有 `.ai-standard/skills/` 一份基线，不复制第二份。
- **发布边界**：新增根目录 `.npmignore` 显式排除 `.workbuddy/`；smoke 用例断言 tarball 不含 `.workbuddy/`、`test/`、`examples/`。原 `files` 白名单本已排除，发布包文件数不变；shasum 随本次全部代码改动更新。
- **Confluence MCP 接入**：`init` / `sync` 在 `opencode.jsonc` 的 `mcp.servers` 写入 Atlassian Cloud v2 端点 `https://mcp.atlassian.com/v2/mcp`（服务器名 `atlassian`），追加而不覆盖项目已有 MCP server；不写凭据，首次由使用者执行 `opencode mcp auth atlassian` 完成 OAuth。`check` 校验端点注册，缺失判 FAIL。
- **OpenSpec CLI 自动落地**：业务项目 `package.json` 的 `devDependencies` 写入 `@fission-ai/openspec@2.4.1`，`init` 自动执行 `npm install`（`--no-install` 可跳过），`sync` 同步版本；`check` 校验声明。OpenSpec 2.x 要求 Node ≥ 22.20.0，本包 `engines` 同步提高。
- **文档**：README / 基线 `AGENTS.md` / 示例 README 说明 Skill 注册、MCP 与依赖机制；`check` 期望值改为 14 PASS。
- **测试**：`npm test` 12/12 通过；`npm run pack:check` 仍 55 文件（仅包内文件内容变化）。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.2.1 && npx ai-dev-standard sync && npm install && npx ai-dev-standard check`；`sync` 会给已有 `opencode.jsonc` 补上 `skills` 与 MCP 注册，并同步 OpenSpec 依赖版本。Node < 22.20 的项目需先升级运行时。

## 2.2.0

新增**跨仓协作规则**，把同一父目录下多个独立 Git 仓库的提交边界、REQ 关联、契约主仓、联调与交付口径写成强制规则；单仓库项目（含 monorepo）不受影响，继续按 `00`–`05` 执行。

- **新规则**：新增 `standard/common/rules/06-cross-repository-collaboration.md`。明确父目录只是工作区容器、各仓库根目录才是 Git 提交边界；两个仓库分别建分支、分别 Commit、分别 MR、分别 CI 与 Archive，用同一 REQ ID 串联；不得在父目录一次提交多个仓库，也不得合并成一条 Commit。
- **适用范围**：显式声明单仓库项目（含 monorepo）不适用，不新增额外提交、MR 或 OpenSpec 工件步骤；跨仓变更默认按 L2 处理，例外须人工确认。
- **工件与门禁**：Proposal 增加「跨仓协作 / 契约主仓」，Design 增加「跨仓契约版本与发布顺序」；`git-workflow-guard` 增加跨仓提交边界、MR 交叉引用与契约版本检查项；`openspec/config.yaml` 的 `context` / `rules` / `operations` 同步注入团队增量约束。
- **基线同步**：`common/INDEX.md`、`AGENTS.md`、`rules/04`、`rules/05`、基线 `INDEX.md` / `README.md` 与包 README 均引用新规则；规则数 6 → 7，安装到 `.ai-standard/` 的基线文件 27 → 28，npm 包 54 → 55 文件。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 升到 2.2.0；README 与示例 README 安装命令、培训文档配套版本同步。
- **测试**：`npm test` 9/9 通过；init 落盘断言新增 `06-cross-repository-collaboration.md`，基线文件数断言 27 → 28；`npm run pack:check` 通过。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.2.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。`sync` 会把新规则文件补装到 `.ai-standard/common/rules/` 并更新配置版本；单仓库项目无需改变提交方式。

## 2.1.1

把 V1.2 §6.1 修订的**团队宣贯口径说明随包分发**，业务项目升级后可直接查阅统一说法；仅新增随包文档，不改变任何基线、CLI 与 Agent 定义。

- **随包文档**：新增 `docs/team-training-6.1-agent-roles.md`（160 行），含 30 秒统一口径、§6.1 建议修订稿与 9 维前后对照、5 条理由链、三角色权限表与派单规范、明确不变项、各岗位动作、升级落地状态、8 条 FAQ 与宣贯检查清单；`package.json` 的 `files` 加入 `docs/`，npm 包 53 → 54 文件。
- **不安装到业务项目**：`docs/` 只随 npm 包分发供团队查阅，`init` / `sync` 不落盘该目录；业务项目安装内容、`INSTALLED.json` 哈希清单、`externalFiles`（8 项）与 `check` 结论均不变。
- **口径约束**：开篇即标明 **V1.2 §6.1 正式条文修订仍为待办**，本说明是条文定稿前的统一宣贯口径，不冒充规范条文；技术实现细节（OpenCode 运行时机制、哈希清单、externalFiles 数量）不进培训主叙事。
- **版本同步**：`package.json` / `standard/openspec/openspec-version` / `examples/business-project/ai-standard.config.json` 升到 2.1.1；README 与示例 README 的安装命令、包目录结构，以及培训文档内的配套版本与升级命令同步。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.1.1 && npx ai-dev-standard sync && npx ai-dev-standard check`；2.1.0 → 2.1.1 无基线文件增删，但 `sync` 会同步 `ai-standard.config.json` 的 `version`。

## 2.1.0

把 V1.2 §6.1 的「主 Agent + 前端 Agent + 后端 Agent + Review Agent」四角色合并为**主 Agent + 实现 Agent（coder） + 独立审查 Agent（review）**三角色：按技术栈分工改为按变更范围派单，消除端侧边界扯皮与调度开销；独立审查仍由权限层强制隔离。

- **基线 Agent**：删除 `standard/opencode/agents/{frontend,backend}.md`，新增 `coder.md`；`main.md` 的 `subagent` 白名单由 3 个改为 `coder` / `review`，调度第 4 步改为「按变更范围派单」，派单须显式给定实现范围（端 / 模块 / 文件集合）并附带 Design 接口契约片段；L1 或单端、单模块改动只起一个 coder 会话，互不相干范围可并行派单（建议并发不超过 3 个），跨范围契约、共享类型与文件冲突由 Main 收口。`coder.md` 合并原两端实现清单与红线，新增「不超出 Main 指定的实现范围」与「多实例并行纪律」。
- **保守口径**：Main Agent **一律不写实现代码**（不放宽原红线）；并发上限写 3；OpenCode 运行时机制描述不写进基线 prompt，仅记录在本文档与发布说明；`review` 的 `edit` / `shell` / `subagent` 全部 deny 不变。
- **CLI / 清单**：`init` 生成的 `ai-standard.config.json` 中 `opencode.agents` 改为 `main` / `coder` / `review`；`check` 的 Agent 就绪文案同步；`init` 与 `sync` 共用新增的 `opencode.agentNames()` 单一来源，`sync` 升级时同步 `opencode.agents`（避免残留旧 Agent 名，也避免名单顺序随目录遍历变化）。`manifest.js` / `opencode.js` 无需改动——`externalBaselineFiles()` 按目录扫描，`sync` 的 `externalRemoved` 会自动删除哈希未变的旧 `frontend.md` / `backend.md` 并补装 `coder.md`；`externalFiles` 由 9 个（4 Agent + 5 Schema）变为 8 个（3 Agent + 5 Schema）。
- **测试**：`npm test` 9/9 通过；init 落盘文件断言改为 3 个 Agent，`externalFiles` 断言 9→8，新增 `coder.md` 的 `mode: subagent` 与嵌套 deny 断言。
- **文档**：README（§1/§2/§3/§4.1/§5/§9）、`AGENTS.md` §4、基线 README/INDEX、`01-code-implementation.md` §2/§3、`tasks.md` 模板、examples 全部同步；`tasks.md` 由「契约 / 后端 / 前端 / 验收四轨」改为「契约 / 实现（按派单范围，可多轨）/ 验收三轨」。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.1.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。若项目私自修改过 `frontend.md` / `backend.md`，`sync` 会按既有逻辑拒绝执行，需人工 `git checkout` 还原或加 `--force` 用包内基线覆盖；`ai-standard.config.json` 的 `opencode.agents` 由 `sync` 同步。
- **规范前提（待办）**：V1.2 §6.1 的四角色定义需同步修订为「主 Agent + 实现 Agent + 独立审查 Agent」，并把「按技术栈分工」改为「按变更范围派单」。本版本先落地包内实现，规范文档修订与团队培训口径同步仍为待办事项。

> 实测依据：本机 OpenCode CLI v2.5.1 验证同一 subagent 可起多个并行后台会话（2 / 3 实例，启动差 0–1 秒、执行区间重叠）；父 Agent 的 `subagent` 白名单按 agent ID 放行、不限实例数，子 Agent 自身 `subagent: * deny` 不影响父级启动多个实例。

## 2.0.4

恢复 V1.2 §5 要求的 `team-spec-driven` 定制 Schema，改用 OpenSpec 官方 `schema fork` 机制（在 2.3.0 实测可用），不再自研与 CLI 不互通的 Schema。

- **定制 Schema**：新增 `standard/openspec/schemas/team-spec-driven/`（`schema.yaml` + `templates/` 4 份模板）。`schema.yaml` 由 `openspec schema fork spec-driven team-spec-driven` 生成，完整继承原生 artifact `instruction` 与 `apply` 段，仅改 `name` / `description`；**不重写流转引擎**。
- **4 份模板**：在原生骨架上扩展团队内容，保留 `## Capabilities` / `## ADDED Requirements` / `### Requirement:` / `#### Scenario:` + WHEN/THEN / `- [ ] N.N` 等原生格式，确保 `openspec validate --strict` 与 Archive 可用。新增 REQ/Confluence 追溯、In/Out of Scope、变更分级、复用盘点、库表字段、接口契约、前后端分轨与验收/归档门禁；修正与 `rules/03` 冲突的「L3 第三级」写法。
- **落点与激活**：定制 Schema 安装到业务项目 `openspec/schemas/team-spec-driven/`（原生 CLI 唯一识别的项目本地路径），`openspec/config.yaml` 的 `schema` 改为 `team-spec-driven`；`context` / `rules` / `operations` 完全兼容（artifact id 未变）。
- **CLI**：`manifest` 外部基线映射扩展（4 个 Agent + 5 个 Schema 文件 = 9 个 `externalFiles`）；`init` / `sync` 安装与同步；`check` 新增「OpenSpec 定制 Schema」校验项；`package.json` 的 `openspecSchema` 改为 `team-spec-driven`；`sync` 把旧 `spec-driven` 配置最小迁移到 `team-spec-driven`（保留项目自定义内容）。
- **校验脚本**：`check-schema.sh` 先校验 `schema: team-spec-driven` 与 `schema.yaml` 就绪，再执行 `openspec schema validate team-spec-driven`（结构与模板），最后 `openspec validate --strict`；`build-config.sh` 文案同步。
- **测试/文档**：新增「定制 Schema 解析与模板生效」用例（共 9 个）；README、基线 README/INDEX、AGENTS、05 工件契约标准、03 变更分级、00 总览、`team-change-classify` 输出契约、3 个 Agent 定义、examples 全部同步。
- **升级注意**：`npm install -D @team/ai-dev-standard@2.0.4 && npx ai-dev-standard sync && npx ai-dev-standard check`；已存在的旧 change 若 `.openspec.yaml` 显式写了 `schema: spec-driven`，仍按原生 Schema 处理，新 change 使用定制 Schema。

> 2.0.3 中「改用原生 `spec-driven`、不再维护独立 Schema」的结论在本版本被替换：自定义模板通过官方 fork 机制实现，与原生 CLI 完全互通。

## 2.0.3

改用 OpenSpec 原生 `spec-driven` Schema，移除自研的 `team-spec-driven` 定制 Schema（与原生 CLI 不互通，实测 `openspec schema which` / `openspec new change` 均无法识别）。

- **配置**：`standard/openspec/config.yaml` 改为 `schema: spec-driven`，删除 `schemaFile` / `standardVersion` / `specDocVersion`；团队强制约束迁移到原生支持的 `context` / `rules`（按 artifact id）/ `operations.apply|archive.guidance`。
- **基线**：删除 `standard/openspec/schemas/team-spec-driven/`（schema.yaml + 4 个模板），基线文件 32 → 27，npm 包 54 → 49 文件。
- **校验**：`check-schema.sh` 由自研工件契约校验改为委托 `openspec validate --strict`（可指定 `--change`），保留 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` 结论口径与 CI 退出码；`build-config.sh` 同步文案。
- **CLI**：`package.json` 的 `openspecSchema` 改为 `spec-driven`；`check` 不再校验定制 Schema 文件与 4 个模板，改为校验 `schema: spec-driven` 与 `check-schema.sh` 就绪；`init` 生成的 `ai-standard.config.json` 移除 `schemaFile`；`sync` 升级时同步 `openspec.schema` 并对旧 `openspec/config.yaml` 做最小迁移（只替换 schema 行、删废弃字段，保留项目自定义内容）。
- **测试/文档**：smoke 用例改为用原生工件格式（`#### Scenario` + WHEN/THEN）验证 strict 校验通过与失败，并新增「旧项目升级自动迁移」用例（共 8 个）；README、INDEX、AGENTS、05 工件契约标准、Agent 定义与 `team-change-classify` 输出契约同步。
- **配置精简**：移除 `context` 中复述原生工件链、与 `operations.archive.guidance` 重复的门禁行；`rules` 由 17 条精简为 11 条团队增量约束（格式与 delta 要求交由原生 artifact `instruction` 与模板承载，不再复述）；`build-config.sh` 的上下文锚点移出 `context` 块，不再污染 `<project_context>`；同步修正 5 处遗留的 Given/When/Then 旧格式措辞，并在 05 工件契约标准中注明文档层与运行时注入层的分工。

> 与规范文档 V1.2 §5「统一 `team-spec-driven` Schema」存在差异：本版本起以原生 Schema 承载规格驱动流程，团队强制规则通过项目配置与公共基线表达，不再维护独立 Schema。

## 2.0.2

补齐 V1.2 §6.1 定义的 4 个 Agent 的**可执行定义**，从「职责描述」变为 OpenCode 可调度实体：

- 新增 `standard/opencode/agents/{main,frontend,backend,review}.md`（OpenCode V2 格式：frontmatter 的 `description` / `mode` / `permissions`，正文为 system prompt）。`main` 为 primary 且 `subagent` 白名单只放行其余三个；`review` 的 `edit`/`shell`/`subagent` 全部 deny，从权限层落实「独立质量审查」。
- CLI 扩展：`manifest` 新增 `externalFiles` 清单（外部基线映射到项目 `.opencode/agents/`，纳入哈希漂移校验）；`init`/`sync` 安装与同步 4 个定义并合并 `opencode.jsonc` 的 `default_agent: main`（保留已有 JSONC 注释与配置）；`check` 新增 Agent 定义与 default_agent 两项校验；`ai-standard.config.json` 新增 `opencode` 接入字段。
- 同步 `AGENTS.md`、`standard/README.md`、`standard/INDEX.md`、包 README、examples 说明；基线文件 32 个 + 外部 Agent 定义 4 个。

## 2.0.1

- `grill-me` 补齐「外部引入」：合并上游 `grilling` 原语方法论核心（design tree / frontier / rounds / 推荐答案格式 / 事实与决策分离 / frontier 清空 + 用户确认收尾），按 V1.2 裁剪为「一次聚焦一个关键问题」，并显式声明上游与团队规范冲突时的优先级。
- 新增 `.ai-standard/skills/grill-me/UPSTREAM-LICENSE.md`（MIT，Copyright (c) 2026 Matt Pocock），满足 MIT 版权声明保留要求。
- 同步 `standard/skills/INDEX.md` 与包 README 的外部引入说明；基线文件由 31 个增至 32 个，已安装项目需 `npm install -D @team/ai-dev-standard@2.0.1 && npx ai-dev-standard sync`。

## 2.0.0

首个版本，依据《团队 AI 研发规范 V1.2》实现公共团队规范，并改为 npm 包管理/安装方式。

- **分发**：`@team/ai-dev-standard`，CLI `ai-dev-standard`，零第三方运行时依赖（Node >= 18）。
- **CLI**：`init` / `sync` / `check`(doctor) / `status` / `hooks` / `check-commit`；`INSTALLED.json` 基线哈希清单、`AGENTS.md` 托管区块、项目配置合并与完整性校验。
- **公共基线**：`AGENTS.md`、`common/rules`（6）、`common/standards`（6）、`domains`、`skills`（5）、`openspec` 定制 Schema 与 4 个工件模板、2 个校验/生成脚本。
- **门禁**：`git-workflow-guard` 配套 `commit-msg` Hook，支持项目既有 User Story ID 与 commitPattern 适配。
- **测试**：6 个端到端 smoke 测试；npm pack 与真实安装到业务项目验证通过。
