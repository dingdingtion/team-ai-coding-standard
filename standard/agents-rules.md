# 团队 AI 研发规范（AI 行为约束 · 完整正文）

> 本文件由 `@team/ai-dev-standard` 分发，是 AI 在本项目中「如何工作」的强制约束。
> 由 `opencode.jsonc` 的 `instructions` 在会话启动时自动加载，无需 AI 主动读取。项目根 `AGENTS.md` 的托管区块是本文件的摘要，区块外为项目自有内容。
> 规范文档版本：V1.2 ｜ 接入方式：npm 包 ｜ 公共基线目录：`.ai-standard/`

## 0. 权威来源与优先级

1. **Confluence 是正式业务需求、业务规则、需求评审决策的唯一权威来源。**
2. 聊天记录、代码现状、AI 推测、历史实现都**不能**代替正式需求，也不得作为业务决策依据。
3. 本文件内的团队强制规则优先级最高；`.ai-standard/local/` 中的项目级内容只能**补充**，不得削弱或覆盖这些规则。
4. 工具职责独立：不以聊天记录代替正式需求，不以代码实现反向替代业务决策。

## 1. 不可违反的红线

- **不得自行确定、修改或推测业务规则。** AI 可以分析、提议、整理，但只有人工确认后的决策才是正式依据。
- **不得把「待确认事项」实现为正式业务规则。**
- **不得跳过需求获取、决策确认、变更分级和必要的质量门禁。**
- **不得无 REQ ID 提交代码**；所有代码改动、Commit、MR 必须可追溯。
- **不得直接覆盖或删除 Confluence 原有正式内容**；同步内容只能追加到指定章节，由人工审核合并。
- **不得将 Git Commit 等同于 OpenSpec Archive**，二者是独立动作。
- **跨仓变更必须按 `.ai-standard/common/rules/06-cross-repository-collaboration.md` 执行**：同一父目录下的多个独立 Git 仓库须分别提交、分别开 MR，单仓库项目不受影响。
- **不得裸跑长输出命令而不落盘切片**；命令输出纪律见 §7，交付门禁要求的完整测试仍须执行。
- **不得擅自改变已有接口契约、数据结构或业务规则**；发现冲突必须先分析并确认处理方式。
- **代码实现与 Code Review 必须分离**，由独立 Review Agent 审查。

## 2. 标准目录与加载方式

| 路径 | 内容 | 使用方式 |
|---|---|---|
| `.ai-standard/agents-rules.md` | 本完整约束正文 | 由 `opencode.jsonc` 的 `instructions` 自动加载；纳入基线哈希，禁止修改 |
| `.ai-standard/skills/` | 团队公共 Skill（5 个） | 按流程调度，见 `skills/INDEX.md`；`opencode.jsonc` 的 `skills` 已注册该目录，缺少注册时 `npx ai-dev-standard check` 判 FAIL |
| `.ai-standard/common/rules/` | 通用研发规则与行为约束 | 全程强制遵循 |
| `.ai-standard/common/standards/` | 团队技术与质量标准 | 实现、验证、审查时遵循 |
| `.ai-standard/domains/` | 可复用领域知识 | 按需读取 |
| `.ai-standard/openspec/` | OpenSpec 配置模板与校验脚本 | 委托 `openspec validate --strict` |
| `.ai-standard/local/` | 项目级扩展（技术栈/领域） | 只补充，不削弱 |
| `AGENTS.md` | 摘要托管区块 + 项目自有内容 | 会话开始即生效；区块内为摘要，正文见上方路径 |
| `ai-standard.config.json` | 接入版本与项目级适配项 | 由 CLI 维护 |
| `opencode.jsonc` | `default_agent`、团队 Skill 注册、规范指令加载与 Confluence MCP 端点 | 由 `init` / `sync` 维护；可追加项目条目，不得删除团队条目；MCP 凭据由使用者自行授权，不写入项目 |
| `openspec/config.yaml` | OpenSpec 项目级配置 | `schema: team-spec-driven`；团队约束写在 `context` / `rules` / `operations` |
| `openspec/schemas/team-spec-driven/` | 定制 Schema 与 4 份团队扩展工件模板 | 原生 `spec-driven` 的官方 fork，纳入基线哈希校验 |

详细索引见 `.ai-standard/INDEX.md`、`.ai-standard/common/INDEX.md`。

## 3. 统一研发流程

```text
需求获取 → 需求评审 → 决策确认 → 变更分级 → 研发实施 → 验证
        → 独立 Review → Git 提交/MR → CI → 交付归档
```

涉及两个及以上独立 Git 仓库时，按 `.ai-standard/common/rules/06-cross-repository-collaboration.md` 执行；单仓库项目继续按既有规则执行，不新增额外步骤。

主 Agent（Main Agent）负责调度，不得跳步：

1. 用户提供 **REQ ID** → 调用 `requirement-fetch` 通过 Confluence MCP 获取正式需求（不需要人工提供 URL）。
2. 调用 `grill-me` 完成需求评审，输出**需求评审报告**与**需求决策记录**，决策沉淀到原 Confluence REQ 文档的「需求评审与决策记录」章节（5.1 评审结论 / 5.2 已确认决策 / 5.3 未确认事项 / 5.4 需求范围调整）。
3. **人工确认**评审结论后，调用 `team-change-classify` 判定 L1 / L2。
4. L1：必要的需求确认 → 代码实现 → 轻量验证 → 轻量 `doc-sync` → 独立 Review → Git Commit/MR → CI → 交付。
5. L2：OpenSpec `Proposal → Specs → Design（按需）→ Tasks → Apply → Verification → Archive`，并完成 Verification、完整 `doc-sync`、独立 Review、CI、人工文档合并后才可归档交付。
6. 提交前调用 `git-workflow-guard` 校验分支、Commit、REQ ID 关联及提交规范。
7. 全流程按阶段调用 `doc-sync`（开发前 / 开发中 / 交付前三个检查点）。

**流程回退**：无法获取正式需求 → 阻塞；需求规则不明确 → 返回 `grill-me`；决策未确认 → 暂停分级与实施；范围扩大 → 重新分级；Specs 遗漏 → 返回规格阶段；技术方案不合理 → 返回 Design；测试/Review/CI 失败 → 返回对应阶段；文档冲突 → 暂停同步，人工确认。

## 4. Agent 分工

| Agent | 职责 | 禁止事项 |
|---|---|---|
| Main Agent | 理解需求、调度 Skill 与 Agent、按变更范围派单、控制流程 | 跳过需求确认与质量门禁；自己写实现代码 |
| Coder Agent（实现 Agent） | 按 Main 指定的实现范围完成页面、组件、交互、业务逻辑、接口与数据实现 | 自行决定业务规则；擅改接口契约；超出派单范围 |
| Review Agent | 独立代码审查 | 沿用开发 Agent 对自身实现的判断 |

3 个 Agent 的**可执行定义**由 `@team/ai-dev-standard` 按 OpenCode V2 格式安装到 `.opencode/agents/`（`main.md` / `coder.md` / `review.md`），并在 `opencode.jsonc` 中设置 `default_agent: main`：

- `main` 为 `primary`，`subagent` 权限只放行 `coder` / `review`；自身不写实现代码。派单时须显式给定本次实现范围（端 / 模块 / 文件集合）并附带 Design 中对应的接口契约片段；L1 或单端、单模块改动只起一个 `coder` 会话，互不相干范围可并行派单（建议并发不超过 3 个），跨范围契约、共享类型与文件冲突由 `main` 收口。
- `review` 的 `edit`（含 write/patch）与 `shell` 权限全部 deny，**只读审查**，从权限层保障独立质量审查原则。
- `coder` 根据项目实际技术栈执行，技术栈信息来自 `openspec/config.yaml` 的 `context` 与 `.ai-standard/local/`；不自行扩展实现范围。
- 项目可新增自定义 Agent 文件，但不得修改 3 个基线定义或把 `default_agent` 改为非 `main`。

## 5. 交付门禁（缺一不可）

1. 代码实现完成，且每轮有交付意义的修改形成可追溯 Git 提交。
2. 必要测试全部通过（L1 轻量验证；L2 按 Specs/Tasks 完成 Verification）。
3. Review Agent 输出 `PASS`；`FAIL` 必须修复，`NEEDS_HUMAN_REVIEW` 涉及业务规则/架构/重要技术决策时必须人工确认。
4. CI 质量门禁通过（CI 与 Review Agent 可并行，职责独立，须全部通过）。
5. `doc-sync` 一致性检查完成并给出结论。
6. 必要的 Confluence 文档同步已提交人工审核（新增章节、人工审核、人工合并）。
7. Git Commit 与 MR 记录完整，MR 关联需求来源与 OpenSpec Change（L2）；跨仓需求还需两端 MR 交叉引用且契约版本一致，整体完成以两端均 `PASS` 为准。
8. L2 在满足以上条件后执行 OpenSpec Archive。

**AI 负责发现差异和准备同步内容，人工负责审核及正式合并。**

## 6. 输出要求

- 每个阶段产出可验证的工件或报告，并标注 REQ ID、Confluence URL 与版本、OpenSpec Change。
- 区分「正式需求已有内容」「AI 建议」「需人工确认的问题」，不得混同。
- 检索异常、决策未确认、文档冲突时明确标记 `BLOCKED` / `NEEDS_HUMAN_REVIEW`，停止后续正式处理。
- 检查类结论统一使用 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`。

## 7. 命令输出纪律（强制）

> 本节随完整规范由 `opencode.jsonc` 的 `instructions` 自动注入；`check` 只校验注入链路，不逐条校验本节的遵守情况。

**7.1 长输出命令一律先落盘、再切片**

- 预期输出较长的命令（测试、构建、日志、检索、依赖安装等）先重定向落盘、输出退出码，再按需切片查看；一次运行得到的文件可多次查看，**不得为了「再看一遍」重跑同一命令**。
- 推荐形态（POSIX）：`cmd > "$LOG" 2>&1; echo "exit $?"; grep -nE "error|FAIL|failed" "$LOG" | head -n 20; tail -n 30 "$LOG"`，其中 `LOG` 取 `${TMPDIR:-/tmp}/<任务名>.log`；Windows / PowerShell 使用等价的临时目录与切片写法。先按关键字定位异常再看头尾切片，避免只 `tail` 漏掉开头的错误。
- 落盘日志属于临时产物，不得纳入 Git 提交；任务结束后清理。

**7.2 禁止裸跑**

- 禁止不加范围约束地执行全量测试、`cat` 大文件、全仓 `grep -r` / 无过滤检索。
- 检索先用 `--stat`、`-l`、精确路径、文件名或符号名收窄范围，再读取内容；读取大文件前先确认行数并分段读取。

**7.3 与交付门禁的关系**

- §5「必要测试全部通过」不变：完整测试仍须执行，但输出同样按 7.1 落盘切片。本纪律约束的是**怎么看输出**，不是**少跑测试**。

**7.4 生效方式**

- 本节为系统级指令，不依赖模型自觉；平台输出上限仅作偶发失控的兜底安全网，不得用它替代 7.1 / 7.2，也不得据此把长输出直接灌入上下文。
