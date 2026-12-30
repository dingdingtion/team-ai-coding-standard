# 00 团队技术与质量标准总览

**级别：强制**

统一研发流程：

```text
需求获取 → 需求评审 → 决策人工确认 → 变更分级
→ 基于当前分支创建需求分支 → L2 工件准备（L1 跳过）
→ 开发前 doc-sync（L2）→ 研发实施 → 开发中 doc-sync（L2）→ 验证
→ 独立 Review → 交付前 doc-sync → git-workflow-guard
→ Commit/Push/MR → CI → 合并审批 → MR 合并
→ 交付归档（L2 在 MR 合并后执行 OpenSpec Archive）
```

| 标准 | 覆盖阶段 | 关键要求 |
|---|---|---|
| `01-code-implementation.md` | 研发实施 | 遵循既有架构，控制修改范围，不引入未经确认的规则 |
| `02-verification.md` | 验证 | 与变更范围匹配的验证；L2 按 Specs/Tasks 完成 Verification |
| `03-independent-review.md` | 独立 Review | 独立 Review Agent，输出 PASS/FAIL/NEEDS_HUMAN_REVIEW |
| `04-doc-sync.md` | L2 全流程 3 个检查点 / L1 仅交付前 1 次 | 六大维度一致性检查（L1 无工件维度标 `N/A`），新增章节 + 人工审核 + 人工合并（L1 按需） |
| `05-openspec-artifacts.md` | L2 规格阶段 | Proposal/Specs/Design/Tasks 契约与执行顺序 |

## 工具体系中的质量分工

- OpenCode：AI 研发执行工作台，负责 Agent、Skill、Tool 调度。
- OpenSpec：管理 L2 变更的规格与实施过程（团队定制 `team-spec-driven` Schema，基于原生 `spec-driven` fork，团队约束由项目配置注入）。
- CI：自动化构建、测试和质量门禁。
- Review Agent：代码逻辑、需求符合性、架构和风险审查。

## 质量记录

每次检查/审查输出统一结论：`PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`；前置条件缺失时标记 `BLOCKED`。记录 REQ ID、Confluence 版本、OpenSpec Change、检查范围、问题与处理建议。

## 最终目标

让 AI 研发过程具备明确的需求来源、可确认的业务决策、可执行的规格、可验证的代码实现和可追溯的交付记录。
