# 团队 AI 研发规范（AI 行为约束 · 摘要）

> 本区块由 `@team/ai-dev-standard` 自动生成，请勿手工编辑；项目自定义内容写在区块外。
> 完整规范由 OpenCode `opencode.jsonc` 的 `instructions` 自动加载：`.ai-standard/agents-rules.md`（纳入基线哈希，禁止修改）。

## 权威来源

- Confluence 是正式业务需求、业务规则与决策的唯一权威来源；聊天记录、代码现状、AI 推测不得代替正式需求。
- `.ai-standard/local/` 只能补充，不得削弱或覆盖本区块及完整规范中的强制规则。

## 红线（不可违反）

- 不得自行确定、修改或推测业务规则；不得把待确认事项实现为正式规则。
- 不得跳过需求获取、决策确认、变更分级与质量门禁；不得无 REQ ID 提交代码。
- 不得直接覆盖 Confluence 原有正式内容；不得把 Git Commit 等同于 OpenSpec Archive。
- 不得擅自改变接口契约、数据结构或业务规则；代码实现与 Code Review 必须分离。
- 跨仓变更按 `.ai-standard/common/rules/06-cross-repository-collaboration.md` 执行。
- 命令输出、文件读取、外部检索与 Skill 大结果先落盘再切片，禁止裸跑全量测试、不分段读大文件、重复读取同一区间与无范围检索；交付门禁要求的完整测试仍须执行，完整约束见 `.ai-standard/agents-rules.md` §7。
- 会话上下文只从 Confluence / OpenSpec 工件等权威来源重建，聊天记录与历史推测仅作线索；交接须标注出处，无法核实标记 BLOCKED / NEEDS_HUMAN_REVIEW，压缩或跨阶段时按 §8.2 收口换会话，完整约束见 `.ai-standard/agents-rules.md` §8。
- 子会话结论须在最后一条回复中单次完整输出；空回传或缺最终结论标记 `BLOCKED`，续接原会话追加一次输出请求，仍为空则回退独立 Review，完整约束见 `.ai-standard/agents-rules.md` §8.4。

## 流程摘要

需求获取 → 需求评审 → 决策人工确认 → 变更分级 → 基于当前分支创建需求分支 → L2 工件准备（L1 跳过）→ 开发前 doc-sync（L2）→ 研发实施 → 开发中 doc-sync（L2）→ 验证 → 独立 Review → 交付前 doc-sync → Git 门禁 → Commit/Push/MR → CI → 合并审批 → MR 合并 → 交付归档。
L2 变更走 OpenSpec `Proposal → Specs → Design（按需）→ Tasks → Apply → Verification → Archive`，Archive 在 MR 合并后执行。
分级必须在评审与人工确认之后；L1 不减流程顺序与红线，只减免完整 OpenSpec 工件、完整验证、评审/文档交付物深度与不必要的人工文档动作（详见 `.ai-standard/common/rules/03-change-classification.md` §6）。

## 交付门禁（缺一不可）

可追溯 Git 提交、必要测试通过、Review Agent PASS、CI 通过、doc-sync 完成、必要的 Confluence 同步经人工审核并在合并审批前完成人工合并（L1 按需，无差异标「无需同步」）、MR 与 REQ ID 关联完整；L2 在 MR 合并后执行 Archive。L1 的独立 Review 不得改为自审或抽样跳过，doc-sync 仅交付前一次轻量检查。
检查结论统一使用 PASS / FAIL / NEEDS_HUMAN_REVIEW，前置缺失用 BLOCKED。

## Agent 分工

Main Agent 只保留流程运转（编排、派单、人工确认关口、门禁收口，不写实现代码与工件）；Requirement Agent 需求获取与评审；Spec Agent 变更分级与 OpenSpec 工件、doc-sync 检查点；Coder Agent 按派单范围实现；Review Agent 只读审查。子会话只回传结论最小集与出处指针，不回灌正文全文（完整约束见 `.ai-standard/agents-rules.md` §8.4）。5 个定义位于 `.opencode/agents/`，`default_agent: main`。
