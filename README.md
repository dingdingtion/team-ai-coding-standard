# @team/ai-dev-standard

把《团队 AI 研发规范 V1.2》落地为**可通过 npm 包分发和安装的公共团队规范**。业务项目 `npm install` 后执行一条命令，即可获得 `AGENTS.md` 红线摘要（区块外可放项目自有内容）、由 OpenCode `instructions` 自动加载的完整规范正文、5 个团队 Skill、通用规则/技术标准、基于 OpenSpec 官方 fork 的 `team-spec-driven` 定制 Schema（4 份团队扩展工件模板）与校验脚本，以及接入完整性校验与 Git 门禁。

```text
规范文档 V1.2  ──实现──▶  @team/ai-dev-standard@2.13.0  ──安装──▶  业务项目
                            (公共基线 + CLI)                    (.ai-standard/ + AGENTS.md)
```

## 1. 从规范文档到本包

| 规范文档要求 | 本包实现 |
|---|---|
| §3 团队公共 Skill 统一放 `.ai-standard/skills/` | `standard/skills/` 5 个 `SKILL.md`，`init` 安装到该目录 |
| §5 统一规格驱动流程与工件结构 | **`team-spec-driven` 定制 Schema**：以 OpenSpec 官方 `schema fork` 继承原生 `spec-driven` 的流转引擎与工件指令，只覆盖 4 份工件模板承载团队追溯/范围/契约/门禁；`standard/openspec/config.yaml` 通过 `context` / `rules` / `operations` 注入团队约束，`check-schema.sh` 先校验 Schema 结构再委托 `openspec validate --strict` |
| §9.2 推荐目录结构 | `standard/` 完整实现 `AGENTS.md` / `common` / `domains` / `skills` / `openspec` / `scripts` |
| §9.3 目录职责 | 见 `standard/README.md` |
| §9.4 项目不得修改公共基线、自定义不得削弱强制规则、明确接入版本 | `INSTALLED.json` 哈希清单 + `check` 校验 + `sync` 拒绝漂移；`AGENTS.md` 托管区块；`ai-standard.config.json` 锁版本并校验 `schema` 与 `reqIdPattern` |
| §11「所有代码变更必须具备 REQ ID 关联」 | `check-commit` + 可选 `commit-msg` Hook + `git-workflow-guard` Skill |
| §6.1 Agent 职责与 §1.2 独立质量审查 | `standard/opencode/agents/` 5 个 OpenCode Agent 定义（main/requirement/spec/coder/review），`main` 为 primary、只保留流程运转并按阶段派单，`requirement`/`spec` 为内容型子 Agent、`review` 只读隔离，由 `init` 安装到 `.opencode/agents/` 并设置 `default_agent: main` |
| §10 流程与门禁 | `AGENTS.md` 摘要 + `.ai-standard/agents-rules.md` 完整约束（由 `instructions` 自动加载）+ `common/rules` + `common/standards` + `openspec/config.yaml` 的团队 `rules` |
| §9.1 Git Submodule 接入 | **改为 npm 包接入**（本需求），差异对照见 `standard/README.md` |

> 说明：V1.2 §9.1 使用 Git Submodule，本包按需求改为 node 包管理。V1.2 §5 要求的 `team-spec-driven` 定制 Schema 在 2.0.3 曾因自研 Schema 与 CLI 不互通而改用原生 `spec-driven`；2.0.4 起通过 OpenSpec 官方 `schema fork` 机制恢复定制 Schema（不重写流转引擎，只覆盖模板），与规范文档重新对齐。其余原则保持不变。

## 2. 包目录结构

```text
ai-dev-standard/
├── package.json                 包元数据、bin、aiDevStandard 配置
├── bin/ai-dev-standard.js        CLI 入口
├── lib/                          CLI 实现（cli / paths / utils / manifest / agents / opencode / commands / index）
├── standard/                    ★ 公共基线（分发内容）
│   ├── AGENTS.md                  AI 行为约束摘要（注入业务项目 AGENTS.md 托管区块）
│   ├── agents-rules.md            完整行为约束正文（安装到 .ai-standard/，由 instructions 自动加载；§7 工具结果纪律 / §8 会话与上下文交接纪律）
│   ├── INDEX.md / README.md
│   ├── common/INDEX.md
│   │   ├── rules/                 7 个强制规则（含跨仓协作）
│   │   └── standards/            6 个技术与质量标准
│   ├── domains/INDEX.md           领域知识沉淀规范
│   ├── skills/                   5 个 SKILL.md + INDEX.md
│   ├── opencode/agents/           5 个 OpenCode Agent 定义（安装到项目 .opencode/agents/）
│   └── openspec/
│       ├── config.yaml            OpenSpec 项目配置模板（schema: team-spec-driven）
│       ├── openspec-version
│       ├── schemas/team-spec-driven/  ★ 官方 fork 定制 Schema（装到项目 openspec/schemas/）
│       │   ├── schema.yaml          继承原生 instruction / apply，仅改 name 与 description
│       │   └── templates/          4 份团队扩展工件模板
│       └── scripts/               build-config.sh / check-schema.sh
├── optimization/                ★ 独立诊断能力（随包分发，不进公共基线）
│   ├── README.md                 功能定位、触发方式、使用说明
│   ├── methods/                  token-analysis.md / context-audit.md
│   └── templates/                optimization-report.md
├── skills/
│   └── team-optimization/SKILL.md  主动触发的分析 Skill（不注册为团队 Skill）
├── context-management/          ★ Context Management V1.0（随包分发，opt-in 启用，不进公共基线）
│   ├── README.md / templates/stage-handoff.md
│   ├── methods/                 stage-completion.md / new-session-policy.md / compaction-policy.md
│   ├── cli/                     阶段完成检查 / Handoff / 持久化 / Session 策略（纯 Node）
│   └── plugin/                  OpenCode V2 插件（Plugin.define + event.subscribe + compaction hook）
├── test/smoke.test.js            端到端自动化验证
├── docs/                        3 份团队宣贯文档（随包分发，不安装到业务项目）
└── examples/                     业务项目接入示例
```

> `optimization/`、`skills/` 与 `context-management/` 通过 `package.json` 的 `files` 白名单随包分发，**不在 `standard/` 内**：不进入 `INSTALLED.json` 基线哈希清单、不由 `init` / `sync` 安装到业务项目、不注册进 `opencode.jsonc` 的 `skills` / `instructions`、不增加每请求固定前缀。详见 `optimization/README.md` 与 `context-management/README.md`。其中 `context-management/plugin/` 是**可选运行时插件**，须由项目在 `opencode.jsonc` 的 `plugins` 中显式配置才生效；未启用时对自动化流程零影响。`lib/commands/context.js` 随 `lib/` 分发，提供 `ai-dev-standard context` 人工复现入口。

定制 Schema 由 `openspec schema fork spec-driven team-spec-driven` 生成：`schema.yaml` 完整继承原生的 artifact `instruction` 与 `apply` 段（**不重写流转引擎**），仅 `name` / `description` 与 `templates/` 4 份模板为团队扩展内容。落点必须是 `<项目>/openspec/schemas/team-spec-driven/`，原生 CLI 按「项目本地 → 用户级 → 包内置」顺序解析。

## 3. 业务项目接入

```bash
# 1. 安装（建议锁定版本，或在内部 registry 发布）
npm install -D @team/ai-dev-standard@2.13.0

# 2. 首次接入：把规范装进项目
npx ai-dev-standard init

# 3. 校验接入
npx ai-dev-standard check
```

`init` 会落盘以下内容（建议全部纳入 Git 版本管理，让 CI/IDE 未装依赖时也能读到基线）：

```text
<业务项目>/
├── AGENTS.md                    ← 新增摘要托管区块，区块外项目原有内容保留（业务可自由编辑）
├── ai-standard.config.json     ← 接入版本与项目级适配项
├── openspec/config.yaml        ← 生成（已存在则保留），schema: team-spec-driven
├── openspec/schemas/team-spec-driven/ ← 定制 Schema 与 4 份模板（纳入基线哈希校验）
├── opencode.jsonc              ← 生成或补齐 default_agent: main、skills: ["./.ai-standard/skills"]、instructions: ["./.ai-standard/agents-rules.md"]（自动加载完整规范）、tool_output（工具输出兜底上限）、mcp.servers.atlassian（Atlassian Cloud v2）
├── package.json                ← 追加 standard:* scripts 与 devDependencies["@fission-ai/openspec"]；仅当未检测到 openspec CLI 时才执行 npm install
├── .opencode/agents/           ← 5 个 OpenCode Agent 定义（纳入基线哈希校验）
└── .ai-standard/
    ├── INSTALLED.json           ← 基线文件哈希清单（CLI 维护）
    ├── INDEX.md / README.md
    ├── agents-rules.md          ← 完整规范正文（OpenCode instructions 自动加载，纳入基线哈希）
    ├── local/                   ← 项目级扩展目录（不纳入基线校验）
    ├── common/{rules,standards}/
    ├── domains/
    ├── skills/                  ← 5 个团队 Skill
    └── openspec/                ← 配置模板与校验脚本
```

## 4. CLI 命令

| 命令 | 作用 |
|---|---|
| `init` | 首次安装公共基线、5 个 OpenCode Agent 定义、生成 AGENTS.md 摘要托管区块；`opencode.jsonc` 补齐 `default_agent` / Skill 注册 / 规范指令加载（instructions）/ Confluence MCP 端点；写入 OpenSpec CLI devDependency，安装前预检项目本地 / 全局 `openspec` 命令，已装则跳过 `npm install`（不生成 `node_modules`），未装才自动安装（`--no-install` 显式跳过） |
| `sync` | 升级 npm 包版本后同步基线（含 Agent 定义）；检测到项目私自修改基线时拒绝执行（`--force` 才覆盖） |
| `check` / `doctor` | 校验版本、基线哈希、托管区块、接入配置、OpenCode Agent / default_agent / Skill 注册 / 规范指令注册（instructions）/ 工具输出上限（tool_output）/ Confluence MCP 端点、OpenSpec CLI 依赖与配置、Skill 文件与校验脚本；`--json` 输出结构化结果 |
| `status` | 查看接入版本、漂移、是否可升级；`--json` |
| `hooks` | 安装 `commit-msg` Hook（REQ ID 门禁） |
| `check-commit <msg-file>` | 校验提交信息是否关联 REQ ID / 项目既有 User Story ID；供 Hook 与 CI 调用 |

常用选项：`--project <path>`、`--force`、`--json`、`--hooks`（init 时同时装 Hook）、`--no-scripts`、`--no-install`（init 只写 OpenSpec 依赖声明不执行 npm install；检测到已有 openspec CLI 时同样自动跳过）、`--update-config`（sync 时重建 openspec/config.yaml）、`--message`（check-commit）。

**升级流程**

```bash
npm install -D @team/ai-dev-standard@<新版本>
npx ai-dev-standard sync
npx ai-dev-standard check
git add AGENTS.md ai-standard.config.json .ai-standard .opencode/agents opencode.jsonc package.json package-lock.json
```

### 4.1 OpenCode Agent 分工与权限隔离

按 OpenCode V2 格式定义 `.opencode/agents/<name>.md`（frontmatter 为 `description` / `mode` / `permissions`，正文即 system prompt），`opencode.jsonc` 的 `default_agent: main` 指定主 Agent：

> 团队 Skill 按 V1.2 §3 落在 `.ai-standard/skills/`。OpenCode 只发现 `.opencode/skills/` 等约定目录或配置中显式声明的源，因此 `init` / `sync` 会在 `opencode.jsonc` 写入 `skills: ["./.ai-standard/skills"]`（保留项目已有条目）；缺失该注册时 `check` 判 FAIL——否则 5 个 `SKILL.md` 虽然落盘，模型却看不到、无法调用。

| Agent | mode | 职责 | 权限要点 |
|---|---|---|---|
| `main` | `primary` | **只保留流程运转**：状态机与流程顺序、派单与范围收口、人工确认关口、结论口径与交付门禁、回传收录与会话收口 | `subagent` 先 deny 全部，再只放行 `requirement`/`spec`/`coder`/`review`；自身不写实现代码、不写 OpenSpec 工件、不整理文档差异 |
| `requirement` | `subagent` | 调用 `requirement-fetch` 与 `grill-me`，获取 Confluence 正式需求、完成需求评审并产出评审报告与决策记录 | 禁止再启动子 Agent；不自行代表人工确认、不做分级；只回传结论最小集与出处指针 |
| `spec` | `subagent` | 调用 `team-change-classify` 判 L1/L2，按 `team-spec-driven` 生成与校验 OpenSpec 工件，执行 `doc-sync` 检查点 | 禁止再启动子 Agent；不写实现代码、不替 `review` 下结论；只回传结论最小集与工件路径 + sha256 |
| `coder` | `subagent` | 按 Main 指定的实现范围完成页面、组件、交互、业务逻辑、接口与数据实现 | 禁止再启动子 Agent；不超出派单范围；接口/数据契约须与已确认 Specs 与 Design 一致；技术栈读取 `openspec/config.yaml` 的 context 与 `.ai-standard/local/` |
| `review` | `subagent` | 独立代码审查，输出 `PASS`/`FAIL`/`NEEDS_HUMAN_REVIEW` | **`edit`（含 write/patch）与 `shell` 全部 deny，只读审查**，从权限层落实 §1.2 第 5 条「独立质量审查」 |

`main` 只做编排，内容型工作按阶段下沉到 `requirement`（需求获取/评审）与 `spec`（分级/工件/doc-sync 检查点）的独立子会话：Confluence 正文、评审材料与工件全文在子会话内消化，按 §8.4 回传契约只回传结论最小集、出处指针与结论口径，长结果由 `main` 按 §7.1 落盘切片读取，不回灌编排会话前缀。人工确认关口与 Confluence 人工审核合并仍由 `main` 组织。实现角色不再按前端/后端划分：`main` 派单时显式给出本次实现范围（端 / 模块 / 文件集合）并附带 Design 的接口契约片段，L1 或单端、单模块改动只起一个 `coder` 会话，互不相干的范围可并行派单（建议并发不超过 3 个，避免 API 限流与成本失控），跨范围契约、共享类型与文件冲突由 `main` 收口。OpenCode 运行时层面，子 Agent 默认在后台独立子会话执行，同一 Agent 可起多个实例（本机 v2.5.1 实测 2 / 3 实例并行通过）；该机制描述不写进基线 prompt，仅在此说明。

`model` 不写死，由项目会话继承；前后端技术栈不强制统一。项目可新增自己的 Agent 文件到 `.opencode/agents/`（不纳入基线 extra 校验），但**不得修改 5 个基线定义文件**，也不得把 `default_agent` 改为非 `main`（`check` 会判 FAIL）。

### 4.2 Confluence MCP 与 OpenSpec CLI

`init` 会在 `opencode.jsonc` 写入 `mcp.servers.atlassian`（`type: remote`，`url: https://mcp.atlassian.com/v2/mcp`），并把 `@fission-ai/openspec@2.4.1` 写入业务项目 `devDependencies`；随后先预检 `openspec` 命令（项目本地 `node_modules/.bin` 或全局 PATH），命令可用即跳过 `npm install`，不在业务项目生成 `node_modules/` / `package-lock.json`，仅在版本与锁定版本不一致时给出提示；未检测到 CLI 时才执行 `npm install`。Confluence MCP 使用 OAuth 2.1，凭据保存在 OpenCode 的用户级存储中、**不写入项目文件**；首次接入由使用者执行 `opencode mcp auth atlassian` 完成浏览器授权，用 `opencode mcp list` 确认连接状态。`requirement-fetch` 在 MCP 未授权时会标记 `BLOCKED`，不会退化成用聊天记录当正式需求。

OpenSpec 2.x 要求 **Node.js ≥ 22.20.0**，本包 `engines` 同步提高到该门槛。CI 中请先 `npm ci` 再执行 `npx ai-dev-standard check`；若网络受限或 openspec 已全局安装，`init --no-install` 或 CLI 预检只会写依赖声明而不执行 `npm install`，待依赖就绪后再手动 `npm install`（团队锁定版本仍保留在 `devDependencies` 中）。

## 5. 项目级适配（不削弱团队强制规则）

`ai-standard.config.json` 中允许项目调整：

| 字段 | 用途 |
|---|---|
| `reqIdPattern` | 默认 `REQ-[0-9]{8}-[0-9]{3}`；可适配项目 REQ ID 格式，但**不得删除** |
| `userStoryIdPattern` | 项目既有 Git Hook 要求 User Story ID 时沿用，不额外创建重复标识 |
| `commitPattern` | 项目既有提交信息规范 |
| `git.strict` | Hook 未找到 CLI 时是否严格失败 |
| `package.json` 的 `devDependencies["@fission-ai/openspec"]` | 团队锁定 OpenSpec CLI 版本，`init` 写入声明（已装 CLI 时不重复安装）、`sync` 同步版本；不要改成其他版本以满足项目自定义 |
| `opencode.jsonc` 的 `mcp.servers.atlassian` | Atlassian Cloud v2 端点 `https://mcp.atlassian.com/v2/mcp`；可追加项目自己的 MCP server，不得删除团队条目 |
| `opencode.jsonc` 的 `tool_output` | 工具输出兜底上限（`max_lines` / `max_bytes`，团队默认 1200 / 40960）；项目可自定义得更严，`sync` 不覆盖，`check` 校验值有效。仅安全网，工具结果纪律由 `agents-rules.md` §7 通过 `instructions` 约束 |
| `openspec/config.yaml` 的 `context` / `rules` / `operations` | 补充实际技术栈、业务上下文与按工件分组的团队规则（原生 CLI 会注入工件指令） |

`check` 会强制校验 `version`、`package`、`reqIdPattern` 存在、OpenSpec `schema = team-spec-driven`、定制 Schema 5 个文件与 5 个 Agent 定义哈希、`opencode.jsonc` 的 `default_agent = main`、`skills` 中的 `./.ai-standard/skills` 注册、`instructions` 中的 `./.ai-standard/agents-rules.md` 注册与 `tool_output` 存在性；新装项目期望 16 PASS / 0 FAIL；项目自定义内容写入 `.ai-standard/local/`（自定义 Agent 可另取文件名放入 `.opencode/agents/`，自定义 Skill 源可追加到 `skills` 数组），**不得**削弱公共基线规则。

完整示例见 `examples/business-project/ai-standard.config.json`。

## 6. OpenSpec 工件契约

L2 变更统一使用团队定制 `team-spec-driven`（原生 `spec-driven` 的官方 fork）：`Proposal → Specs → Design（按需）→ Tasks → Apply`。Verification、独立 Review、CI 与 doc-sync 属于团队交付门禁，在原生工件链之后由 `AGENTS.md` 与公共规则约束；Archive 在门禁全部通过后执行。

**L1 快速通道**（2.7.0）：L1 不建完整 OpenSpec Change、不执行 Archive；分级仍在评审与人工确认之后，独立 Review、CI 与 REQ ID 关联照常执行。评审/doc-sync 深度、追溯链、Confluence 同步例外与 L1→L2 升级动作统一收口在 `standard/common/rules/03-change-classification.md` §6，不改变流程顺序、红线与 `check` 项。

团队强制约束不写进定制 Schema 的流转定义，而是写入项目级 `openspec/config.yaml` 的 `context`（全局背景）、`rules`（按原生 artifact id：`proposal` / `specs` / `design` / `tasks`）与 `operations.apply|archive.guidance`，由原生 CLI 注入工件指令。

四份模板都在原生骨架上「扩展」而非「重写」，保证 `openspec validate --strict` 与 Archive 仍然可用：

| 模板 | 保留的原生骨架 | 团队扩展 |
|---|---|---|
| `proposal.md` | Why / What Changes / Capabilities(New,Modified) / Impact | REQ ID 与 Confluence 版本、关联需求、变更分级、已确认决策、In/Out of Scope、受影响端与 Pending Clarifications |
| `spec.md` | `## Purpose` / `## ADDED Requirements` / `### Requirement:` / `#### Scenario:` + WHEN/THEN | 关联 REQ ID 与 Design 章节（放在 `## Purpose` 段内）、正常/异常/边界三类场景、GIVEN 前置步 |
| `design.md` | Context / Goals / Decisions / Risks | 复用盘点与依赖管控、库表字段表、接口契约与共享类型、端侧机制与回滚 |
| `tasks.md` | `## N.` 分组 + `- [ ] N.N` Checkbox | 契约/后端/前端/验收四轨、执行纪律、真实命令与 Review/Archive 门禁 |

> 关键约束：spec delta 首个 `## ` 之前不要放文本（含元信息行），否则 `validate --strict` 会因「Text above the first ## section」告警失败；`#### Scenario:` 必须恰好 4 个 `#`，每项 Requirement 至少一个 Scenario，且用 SHALL/MUST。

```bash
# 校验定制 Schema 结构与模板，并委托 openspec validate --strict 校验全部或指定 Change
sh .ai-standard/openspec/scripts/check-schema.sh [--change <change-id>]

# 生成 / 重建项目级 openspec/config.yaml（可注入 .ai-standard/local/context.md）
sh .ai-standard/openspec/scripts/build-config.sh [--force] [--context <file>]
```

`check-schema.sh` 先校验 `schema: team-spec-driven` 与项目本地 `schema.yaml` 就绪，再调用 `openspec schema validate team-spec-driven`（校验 Schema 结构与 4 份模板），最后调用 `openspec validate --strict`；未安装原生 CLI 时给出 `NEEDS_HUMAN_REVIEW`。结论口径与团队统一：`PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`。原生工件格式要求：`### Requirement:` + SHALL/MUST、`#### Scenario:` + WHEN/THEN、delta 用 `## ADDED/MODIFIED/REMOVED/RENAMED Requirements`。

## 7. CI 接入建议

```yaml
# .gitlab-ci.yml 片段
standard-check:
  script:
    - npm ci
    - npx ai-dev-standard check
    - sh .ai-standard/openspec/scripts/check-schema.sh --change "$OPENSPEC_CHANGE_ID"
    - npx ai-dev-standard check-commit --message "$CI_COMMIT_MESSAGE"
```

CI 与独立 Review Agent 职责独立，两者均通过才能满足合入条件；`check` 返回非零表示存在必须解决的问题。

## 8. 发布新版本

### 8.1 版本与文档同步（发布前）

1. 修改 `standard/` 下的公共基线内容（规则、Skill、OpenSpec 配置、脚本、定制 Schema 与 4 份模板）。升级 `@fission-ai/openspec` 时须重新 `openspec schema fork spec-driven team-spec-driven`，把新版 `instruction` 合并回 `schema.yaml`，团队模板改动单独保留。
2. **升版本，同步四处**：`package.json` 的 `version`、`standard/openspec/openspec-version`、`examples/business-project/ai-standard.config.json` 的 `version`，以及 `README.md` / `examples/business-project/README.md` 中的 `npm install -D @team/ai-dev-standard@X.Y.Z`。若新增随包文件，同步 `package.json` 的 `files`（当前包含 `docs/` / `optimization/` / `skills/` / `context-management/`）。
3. 在 `CHANGELOG.md` 顶部新增版本条目：变更内容、升级注意、以及尚未完成的规范前提（如 V1.2 §6.1 条文修订）。
4. 涉及角色/规则/流程变更时，同步 `standard/AGENTS.md`、基线 README/INDEX、`common/standards`、`openspec/schemas/team-spec-driven/templates/`、`examples/` 与 `docs/` 随包文档的口径；历史版本陈述保留为事实，只改「配套版本 / 升级命令 / 包文件数」等当前值。
5. 跑 `npm test` 与 `npm run pack:check`（见 §10），确认用例全过、分发文件数与文件清单符合预期。

### 8.2 私有发布渠道与前置检查

内部 registry 由本地 docker 容器 `verdaccio` 提供：`http://localhost:4873/`，`publish: $authenticated`。账号 `team`，凭据只放在**用户级** `~/.npmrc` 的 `//localhost:4873/:_authToken=`，**项目目录不放凭据、README 不写明文密码**；首次登录用 `npm adduser --registry=http://localhost:4873/`。

> ⚠️ **先确认 Docker daemon 与容器在跑**：daemon 未启动时 `npm publish` 报 `ECONNREFUSED`，而 `npm view` 可能命中缓存仍返回旧版本，容易误判为「发布成功」。

```bash
docker info >/dev/null 2>&1 || open -a Docker     # 等 docker ps 显示 verdaccio Up
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://localhost:4873/
npm view @team/ai-dev-standard version --registry=http://localhost:4873/   # 确认 latest 不是目标版本
```

**同版本不可覆盖**，改动必须升新版本号后重新发布。

### 8.3 发布与验证

```bash
npm publish --registry=http://localhost:4873/
npm view @team/ai-dev-standard --registry=http://localhost:4873/   # 核对 version / dist-tags: latest / total files
```

发布后可选 `npm pack --pack-destination /tmp`，比对本地 tgz 与 `npm view` 的 `shasum`，确认工作区与发布产物逐字节一致。

### 8.4 发布后接入验证

```bash
# A. 全新安装 → init → check
npm install -D @team/ai-dev-standard@X.Y.Z --registry=http://localhost:4873/
npx ai-dev-standard init --project <临时目录>
npx ai-dev-standard check --project <临时目录>        # 期望 PASS（16 PASS / 0 FAIL）

# B. 旧项目升级路径（用上一版本已 init 的项目）
npm install -D @team/ai-dev-standard@X.Y.Z --registry=http://localhost:4873/
npx ai-dev-standard sync --project <旧项目>
npx ai-dev-standard check --project <旧项目>
```

核对 `INSTALLED.json` 的 `version` 与 `externalFiles`、`ai-standard.config.json` 的 `version` / `opencode.agents`、`.opencode/agents/` 文件列表；有基线增删时确认 `sync` 自动删除旧文件、补装新文件符合预期（`externalRemoved` 按哈希保护，项目私改过旧基线文件会拒绝执行，需人工还原或 `--force`）。随包 `docs/` / `optimization/` / `skills/` 只在 `node_modules/@team/ai-dev-standard/` 内，不应出现在业务项目目录。

### 8.5 业务项目升级

`npm install -D @team/ai-dev-standard@X.Y.Z && npx ai-dev-standard sync && npx ai-dev-standard check`。

## 9. 依赖与边界

- CLI 仅依赖 Node >= 22.20.0 内置模块，无第三方运行时依赖，适合 CI 环境。
- `init` 会把 Atlassian Cloud v2 MCP 端点写进业务项目 `opencode.jsonc`，但**不提供/不存储 MCP 服务与凭据**；OAuth 授权由使用者完成，`check` 只校验端点配置是否存在。
- `requirement-fetch` 依赖 **Confluence MCP**；未连接或检索异常时按 Skill 契约标记 `BLOCKED`。
- `@fission-ai/openspec@2.4.1` 作为业务项目 devDependency 由 `init` 写入声明、`sync` 同步版本；`init` 安装前预检项目本地 / 全局 `openspec` 命令，命令可用即跳过 `npm install`（不生成 `node_modules`），未装才安装；原生 CLI 与 `spec-driven` 由它提供，本包只分发官方 fork 的项目本地 Schema 与 4 份模板。
- `grill-me` 为外部引入 + 团队适配 Skill：已合并上游 https://github.com/mattpocock/skills 中 `grilling` 原语的方法论核心（design tree / frontier / rounds / 推荐答案格式 / 事实自查 / 用户确认收尾），按 V1.2 裁剪为「一次聚焦一个关键问题」，并保留 MIT 许可声明（`.ai-standard/skills/grill-me/UPSTREAM-LICENSE.md`）。
- 原生 `spec-driven` 由 `@fission-ai/openspec` 提供（本包通过业务项目 devDependency 锁定并安装）；本包分发其官方 fork 出的项目本地 Schema 与 4 份模板，不重写流转引擎；`check-schema.sh` 负责「Schema 结构 + 工件格式」两道校验。OpenCode 运行时同样由项目侧提供。
- 本包提供 `AGENTS.md` 摘要、`.ai-standard/agents-rules.md` 完整正文、5 个 OpenCode Agent 定义、Skill、OpenSpec 项目配置模板与校验脚本，不代替 Confluence、GitLab、CI 与人工决策。Agent 定义按 OpenCode V2 格式（`.opencode/agents/*.md` + `opencode.jsonc`），`model` 由项目会话继承；Skill 文件保留在 `.ai-standard/skills/`，通过 `opencode.jsonc` 的 `skills` 数组注册给 OpenCode，不复制成第二份基线。OpenCode **不会**解析 AGENTS.md 内的文件引用，因此完整规范必须通过 `instructions` 数组注册，由运行时自动注入上下文；项目根 AGENTS.md 只保留红线摘要，业务内容写在区块外。`tool_output` 由 `init`/`sync` 写入 `opencode.jsonc` 作为平台兜底上限，仅防偶发失控；工具结果纪律由 `agents-rules.md` §7 通过 `instructions` 注入，覆盖命令输出、文件读取、外部检索与 Skill 结果，三层分工与工具能力背景见随包 `docs/team-shell-output-discipline.md`（不进基线 prompt）。并列的 §8「会话与上下文交接纪律」管上下文的**输入侧污染**（权威来源准入、交接最小集、压缩/恢复/跨阶段时的会话收口触发、禁止跨会话继承、派单输入白名单），§7 管**长度侧累积**，两者互补、不得互相替代；两侧分工见随包 `docs/team-context-handoff-discipline.md`。
- **Context Management V1.0 是独立可选运行时能力，不是新的 SDD 阶段**：`context-management/` 随包分发但不进公共基线，插件仅 opt-in。在阶段完成事件（`session.execution.succeeded` / `session.idle` 等运行时候选信号 + `openspec status --json` 权威事实）上做确定性交接，默认 **New Session 为主、Compaction 兜底**：新会话不设 `parentID`、不 fork、不导入历史，只经 `instructions.entry.put` 注入 Stage Context Handoff 最小集；Compaction 通过 `hook("compaction")` 的 `event.result` 提供确定性摘要跳过模型压缩。REQ ID / Confluence URL / 版本 / 需求追溯关系由 Handoff 第 1 节承载，在每次阶段完成事件现场从 `openspec list --json` 与 `proposal.md` 必填行解析（`requirement` 阶段早于 Change 创建，改由 Main 收录的评审结论产物解析，此时 `changeId` 显式记为尚未创建；无需在 `opencode.jsonc` 手配 REQ / Change / Confluence 信息）；已确认业务规则在第 2 节以 IMMUTABLE 只读引用 + 双哈希保护，压缩或摘要不得改写。不修改 OpenSpec Schema 与阶段依赖、不新增阶段 / 工件 / 门禁 / `check` 项、不拦截主循环消息与权限、`check` 仍 16 PASS。详见 `context-management/README.md`。
- 不自动修改 Confluence 正式内容；文档同步遵循「新增章节、人工审核、人工合并」。
- **Optimization 是独立诊断能力，不是新的 SDD 阶段**：`optimization/`（方法、模板、说明）与 `skills/team-optimization/SKILL.md` 随包分发但不进公共基线，仅由开发人员主动加载触发，用于分析 Token 消耗、上下文来源合理性与 Agent 执行效率并输出 Markdown 报告。它不修改 OpenSpec Schema 与阶段依赖、不改变 Proposal / Specs / Tasks / Verify / Archive 流程、不新增阶段 / 工件 / 门禁 / `check` 项、不要求日常 Agent 自动加载；对每请求固定前缀与 `check` 16 PASS 零影响。优先复用 OpenCode 本地 Session 数据与既有 Usage Lens 分析能力，不重复开发 Token 统计能力；区分真实统计与估算、不可用指标明确标记、不把 Cache Read 直接认定为浪费。**只提供分析和修改建议，所有优化建议需人工确认后才能实施**。详见 `optimization/README.md`。

## 10. 本地验证

```bash
npm test            # 26 个端到端用例：init/check/status/sync/check-commit/hooks/check-schema/agents/Skill 注册/规范指令/工具输出上限/会话交接纪律/MCP 与依赖/CLI 安装预检/升级迁移/定制 Schema/L1 快速通道口径/发布包边界/工具结果纪律扩面/上限值校验/Optimization 独立分发边界/Context Management V1.0/Main Agent 编排化与两个内容型子 Agent/requirement 阶段判定表扩展
npm run pack:check  # 确认 npm 包分发文件
```

最终目标：让 AI 研发过程具备明确的需求来源、可确认的业务决策、可执行的规格、可验证的代码实现和可追溯的交付记录。
