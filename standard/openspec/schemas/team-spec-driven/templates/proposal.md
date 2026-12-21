<!-- 团队扩展模板：基于原生 spec-driven proposal 骨架，保留 Why / What Changes / Capabilities / Impact，追加进入阶段提示、团队追溯、变更分级与范围边界 -->
# Proposal

## 阶段提示（进入 Proposal 阶段时）

> **【进入 Proposal 阶段的提示】** 进入本阶段前，须依次完成：需求获取（`requirement-fetch` 读取 Confluence 正式需求）→ 需求评审（`grill-me` 产出评审报告与决策记录并沉淀回 Confluence REQ 文档）→ **人工确认评审结论** → `team-change-classify` 判定为 `L2`。`L1` 轻量变更不建立 Change、不进入本阶段。
>
> 本阶段只回答「为什么做、做什么」，技术实现留给 `design.md`。业务规则必须可追溯到 Confluence 正式需求或已确认决策；待确认事项只写入下方 **Pending Clarifications**，不得当作正式业务规则。Confluence 是唯一权威来源，聊天记录、代码现状与 AI 推测不得作为依据。全文使用中文，并贯穿 REQ ID 与 Confluence 版本追溯。

## 追溯与需求信息（团队扩展）

- **REQ ID**：<!-- 必填，贯穿 REQ → Confluence → OpenSpec → Commit → MR → CI -->
- **Confluence PRD 链接与版本**：<!-- 必填，URL 及版本号/快照 -->
- **关联需求（Related REQ）**：<!-- 迭代或依赖需求编号，不覆盖历史记录（无则写「无」） -->
- **变更分级**：`L1`（轻量变更，不建立完整 Change） / `L2`（完整变更） <!-- 团队仅设 L1/L2 两级，不设第三级；扩范围须重新定级 -->
- **复杂程度**：`标准` / `复杂` <!-- 仅作 L2 内部复杂度标记，不改变分级；复杂变更须开发前确认方案 -->
- **已确认的业务决策**：<!-- 由需求分析与 grill-me 产出并经人工确认；不得写入待确认事项 -->

## Why

<!-- 说明业务背景、痛点或正式需求来源（以 Confluence 为准），1-2 句，聚焦「为什么」 -->

## What Changes

<!-- 明确列出新增 / 修改 / 删除的业务行为；破坏性变更标记 **BREAKING** -->
- **新增 / 修改 / 删除的业务行为**：
- **In Scope（包含范围）**：<!-- 本次明确交付内容 -->
- **Out of Scope（不包含范围）**：<!-- 明确不改的关联模块或历史逻辑，防越界 -->

## Capabilities

### New Capabilities
<!-- 必填段（团队扩展不改变原生契约）：为可长期演进的系统行为命名，不要用本次实施任务命名。
     路径片段用 kebab-case，遵循项目既有 specs 组织方式；每个能力对应 specs/<capability-path>/spec.md。 -->
- `<capability-path>`: <brief description of what this capability covers>

### Modified Capabilities
<!-- 仅在 spec 级业务行为变化时填写，使用 openspec/specs/ 下的既有精确路径。
     无任何能力变化（纯重构 / 工具 / 文档）时，必须在 change 的 .openspec.yaml 设置 skip_specs: true；
     openspec validate 拒绝零 delta 变更，不要为满足校验而凭空捏造需求。 -->
- `<existing-capability-path>`: <what requirement is changing>

## Impact & Clarifications

- **受影响端与模块**：<!-- 前端 / 后端 / 共享层 / 外部依赖；受影响代码、API、依赖或系统 -->
- **跨仓协作**：<!-- 单仓写「无」；多仓填写对端仓库、对端 Change ID、契约主仓 -->
- **Pending Clarifications（待确认事项）**：<!-- 存在歧义或未决项时列出及默认假设；无则写「无」 -->
