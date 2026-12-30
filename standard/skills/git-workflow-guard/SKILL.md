---
name: git-workflow-guard
description: 检查 Git 分支、Commit、REQ ID（或项目既有 User Story ID）关联及提交规范。在提交前、MR 准备阶段、或需要核查代码变更是否存在未关联需求的情况时使用。
---

# git-workflow-guard（Git 流程约束）

**来源：团队自建** ｜ 配套 CLI：`npx ai-dev-standard check-commit <msg-file>`、`npx ai-dev-standard hooks`。

## 职责

- 检查分支和提交规范。
- 检查 Commit 是否关联 REQ ID 或现有 User Story ID。
- 检查提交记录是否符合团队要求。
- 检查代码变更是否存在未关联需求的情况。

## 规则基线

所有代码变更必须关联 REQ ID。**如果项目现有 Git Hook 要求 User Story ID，则沿用现有 User Story ID，不额外创建重复标识。**

- 需求经人工确认与变更分级后，基于当前分支创建独立需求分支，再准备 L2 工件与实施；不要求从 `main` 创建。存在未提交变更时暂停，不得擅自切换或清理。
- 分支命名遵循项目 Git 规范。
- Commit 信息符合项目提交规范。
- Commit 保留 REQ ID 或对应 User Story ID。
- MR 描述关联需求来源和 OpenSpec Change（L2）。
- MR 包含主要修改内容、验证结果和风险说明。
- 代码提交与 OpenSpec Archive 分开管理。
- 跨仓变更按 `06-cross-repository-collaboration.md` 在各仓库根目录分别提交，不得在父目录一次提交多个仓库；单仓库项目不受影响。

## 检查项

| 检查 | 通过条件 |
|---|---|
| 分支创建 | 已确认并分级，基于当前分支创建；工作区干净，未擅自处理未提交变更 |
| 分支命名 | 符合 `openspec/config.yaml` 或项目 Git 规范中的分支约定 |
| MR 合并边界 | 通过 MR 合入创建时的目标分支，AI 未绕过 MR 直接合并；L2 Archive 在 MR 合并后执行 |
| Commit 信息格式 | 符合项目 `commitPattern`（在 `ai-standard.config.json` 配置） |
| REQ ID 关联 | 提交信息中出现 `REQ-[0-9]{8}-[0-9]{3}` 或项目 `userStoryIdPattern` |
| 变更关联 | 本次 diff 中的每处有交付意义的变更都能归属到同一 REQ ID |
| 追溯链 | 按 `level` 分支：L2 检查 `REQ ID → Confluence → 决策 → OpenSpec Change → Commit → MR → CI → MR 合并 → Archive`；L1 检查 `REQ ID → Confluence → Commit → MR → CI → MR 合并`，不校验 OpenSpec Change 与 Archive |
| MR 描述 | L2 关联 OpenSpec Change，包含主要修改、验证结果、风险说明 |
| 跨仓提交边界 | 各仓库根目录分别执行 Commit / MR，父目录不作为提交边界；单仓库项目跳过该项 |
| 跨仓 MR 信息 | 对端仓库与 MR 链接、契约版本、发布顺序与回滚说明齐全 |
| 归档边界 | 未将 Git Commit 等同于 OpenSpec Archive |

## 本地门禁（可选）

```bash
npx ai-dev-standard hooks                          # 安装 commit-msg Hook
npx ai-dev-standard check-commit "$1"              # Hook / husky / lefthook 中调用
npx ai-dev-standard check-commit --message "feat: 优化登录校验 REQ-20261215-001"
```

使用 husky / lefthook 等 Hook 管理器的项目，把 `ai-dev-standard check-commit "$1"` 加入对应 Hook，不要重复安装本包 Hook。项目需要严格模式时可在 `ai-standard.config.json` 设置 `git.strict: true`。

## 输出契约

```yaml
status: PASS | FAIL | NEEDS_HUMAN_REVIEW
reqId: REQ-20261215-001
userStoryId: null
branch: "feature/REQ-20261215-001-login"
commits:
  - hash: "<sha>"
    subject: "feat: 优化登录校验 REQ-20261215-001"
    reqIdLinked: true
    formatOk: true
problems: []       # 含违反规则、影响范围、修复建议
mrChecklist:
  requirementSource: true
  openspecChange: true      # L2
  changeSummary: true
  verificationResult: true
  riskNotes: true
  crossRepoLinks: true      # 跨仓时填写；单仓可忽略
  contractVersion: true     # 跨仓时填写；单仓可忽略
```

## 约束边界

- 不修改业务规则、不创建 REQ ID 替代品；项目既有 User Story ID 优先沿用。
- 不代替 `doc-sync` 的文档一致性检查，也不代替 Review Agent / CI 门禁。
- 发现未关联需求的变更时输出 `FAIL` 并要求补充关联，不自动补写 REQ ID 提交。

## L1 口径

L1 与 L2 在本 Skill 的检查项相同（分支、提交规范、REQ ID 关联、MR 描述、归档边界等），仅两处按 `level` 区分：MR 描述的 `openspecChange` 与追溯链完整性。L1 无 OpenSpec Change、无 Archive，不得因此判 `FAIL`；`归档边界` 项对 L1 标记 `N/A`。

## 协作

开发完成 → 验证 → Review Agent → 交付前 `doc-sync` → **git-workflow-guard** → Git Commit/Push/MR → CI → 合并审批 → MR 合并 → 交付归档（L2 在 MR 合并后执行 OpenSpec Archive）。
