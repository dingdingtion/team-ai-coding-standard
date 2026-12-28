# ai-dev-standard · 团队标准仓库说明

本目录是团队统一 AI 研发规范的**公共基线**，由 npm 包 `@team/ai-dev-standard` 分发，业务项目通过 npm 包接入，避免复制多份标准造成内容不一致。

## 目录介绍

```text
.ai-standard/
├── INDEX.md                  团队标准索引
├── README.md                 本说明
├── agents-rules.md           完整 AI 行为约束正文（由 opencode.jsonc 的 instructions 自动加载）
├── INSTALLED.json             CLI 维护的接入版本与基线哈希清单
├── local/                     项目级扩展目录（不纳入基线校验）
├── common/
│   ├── INDEX.md
│   ├── rules/                 通用研发规则与行为约束
│   └── standards/             团队技术及质量标准
├── domains/                   可复用业务领域知识、业务规则、技术决策知识
├── skills/                    团队公共 Skill（5 个）
└── openspec/
    ├── config.yaml            OpenSpec 项目级配置模板（schema: team-spec-driven）
    ├── openspec-version
    ├── schemas/team-spec-driven/  定制 Schema（官方 fork）+ 4 份团队扩展工件模板
    └── scripts/               build-config.sh / check-schema.sh（校验 Schema 结构 + 委托原生 validate）
```

**外部基线（不落在 `.ai-standard/`）**：npm 包中的 `standard/opencode/agents/` 按 OpenCode 约定安装到业务项目 `.opencode/agents/`（5 个定义：main / requirement / spec / coder / review）；`standard/openspec/schemas/team-spec-driven/` 按 OpenSpec 约定安装到业务项目 `openspec/schemas/team-spec-driven/`（`schema.yaml` + 4 份模板）。这两类共 10 个文件纳入 `INSTALLED.json` 的 `externalFiles` 哈希校验，`sync` 会同步、`check` 会校验。项目可另取文件名新增自定义 Agent，但不得直接改动定制 Schema 与 4 份模板。

## 职责划分

- `AGENTS.md`（项目根，托管区块）只保留约束摘要，区块外为项目自有内容；完整正文在 `agents-rules.md`，由 `opencode.jsonc` 的 `instructions` 自动加载，OpenCode 不解析 AGENTS.md 内的文件引用。
- `.opencode/agents/`（项目根）负责定义 3 个可执行 Agent 及其权限隔离；`main` 按变更范围给 `coder` 派单，`review` 只读独立审查。
- 原生 `spec-driven` CLI 由项目侧 `@fission-ai/openspec` 提供；本包的 `team-spec-driven` 是其官方 fork（继承流转引擎与工件指令，只覆盖 4 份模板），定义研发阶段、工件及依赖关系。
- `openspec/config.yaml` 通过 `context` / `rules` / `operations` 注入团队约束，`openspec/scripts/` 校验 Schema 结构并委托原生 strict 校验。
- Skills 负责封装具体执行方法。
- Rules 负责约束；跨仓协作由 `common/rules/06-cross-repository-collaboration.md` 约束，单仓库项目不受影响；L1 快速通道（评审/doc-sync 深度、追溯链、Confluence 同步例外、L1→L2 升级）由 `common/rules/03-change-classification.md` §6 统一收口，不改变流程顺序与红线。
- 工具结果纪律是 `agents-rules.md` §7（由 `instructions` 注入的系统级约束，覆盖命令输出、文件读取、外部检索与 Skill 结果），平台兜底上限 `tool_output` 由 `init` / `sync` 写入 `opencode.jsonc`，`check` 校验其值有效；三层分工与工具能力背景见随包 `docs/team-shell-output-discipline.md`，不进基线 prompt。
- 会话与上下文交接纪律是 `agents-rules.md` §8，与 §7 并列：§7 管上下文的长度侧累积，§8 管输入侧污染（权威来源准入、交接最小集、禁止跨会话继承、派单输入白名单）；背景与两侧分工见随包 `docs/team-context-handoff-discipline.md`，同样不进基线 prompt。
- Standards 负责统一技术和质量要求。
- Domains 负责沉淀可复用的领域知识。

## 接入与升级

```bash
npm install -D @team/ai-dev-standard     # 或从内部 registry 安装指定版本
npx ai-dev-standard init                 # 首次接入
npx ai-dev-standard check                 # 校验接入完整性
npx ai-dev-standard sync                  # 升级到新版本后同步基线
```

项目不得直接修改公共基线内容；自定义内容写入 `.ai-standard/local/`，且不得削弱团队强制规则。项目应明确团队标准的接入版本（`ai-standard.config.json` 中的 `version`）。

## 与原 Git Submodule 方案的差异

规范文档 V1.2 §9.1 描述的是独立 Git 仓库 + Git Submodule 接入。V2.0 改为 npm 包分发：

| 维度 | Git Submodule | npm 包（本方案） |
|---|---|---|
| 分发载体 | `ai-dev-standard` 仓库 | `@team/ai-dev-standard` npm 包 |
| 版本锁定 | submodule commit | `package.json` + `ai-standard.config.json` |
| 安装方式 | `git submodule add/update` | `npm install` + `npx ai-dev-standard init` |
| 基线落盘 | submodule 目录 | `.ai-standard/`（建议纳入版本管理） |
| 完整性校验 | Git 记录 | `INSTALLED.json` 哈希清单 + `npx ai-dev-standard check` |
| 项目扩展 | 修改仓库外项目文件 | `.ai-standard/local/` |

「项目不得直接修改公共基线」「项目自定义内容不得削弱团队强制规则」「项目应明确接入版本」三条原则保持不变。
