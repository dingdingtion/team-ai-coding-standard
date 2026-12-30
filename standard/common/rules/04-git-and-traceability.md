# 04 Git 流程与变更追溯

**级别：强制**

## 1. 基本要求

所有代码变更必须关联 REQ ID。

如果项目现有 Git Hook 要求 **User Story ID**，则沿用现有 User Story ID，不额外创建重复标识。项目可在 `ai-standard.config.json` 中配置 `userStoryIdPattern` 与 `commitPattern` 适配既有 Hook 与提交规范。

- 分支命名遵循项目 Git 规范。
- Commit 信息符合项目提交规范。
- Commit 保留 REQ ID 或对应 User Story ID。
- MR 描述关联需求来源和 OpenSpec Change（L2）。
- MR 包含主要修改内容、验证结果和风险说明。
- 代码提交与 OpenSpec Archive 分开管理。

### 1.1 分支创建与合并

- **一个需求一个分支**。需求经人工确认并完成变更分级后，基于**当前分支**创建本次需求的独立分支，再准备 L2 OpenSpec 工件与实施；不要求基于 `main`。
- 创建前检查工作区；存在未提交变更时暂停并交人工处理，不得擅自切换、暂存或清理。
- 建议分支命名为 `<类型>/<REQ ID>-<简短描述>`，项目 Git 规范已有命名格式时以项目格式为准。
- 后续实现、验证与提交均在需求分支进行；开发完成并通过交付前门禁与 CI 后，通过 MR 合入**创建时的目标分支**。
- AI 不得绕过 MR 直接执行 `git merge` 合入目标分支。L2 的 OpenSpec Archive 在 MR 合并后执行，Archive 不代替 MR 合并或 Confluence 人工合并。

## 2. 追溯链路

```text
L2：REQ ID → Confluence → Grill-me 决策 → OpenSpec Change → Commit → MR → CI → MR 合并 → Archive
L1：REQ ID → Confluence → Commit → MR → CI → MR 合并
```

`doc-sync` 的需求追溯一致性检查按 `level` 分支覆盖对应链路，主要检查需求关联、文档版本、决策依据、代码变更和归档记录是否完整。L1 不校验 OpenSpec Change 与 Archive 环节，也不得因缺少这些环节被判为追溯链不完整。完整深度口径见 `03-change-classification.md` §6.3。

## 3. 本地门禁

`@team/ai-dev-standard` 提供 `git-workflow-guard` Skill 与可选 `commit-msg` Hook：

```bash
npx ai-dev-standard hooks                     # 安装 commit-msg Hook
npx ai-dev-standard check-commit .git/COMMIT_EDITMSG
```

校验逻辑：

1. 提交信息中出现符合 `reqIdPattern`（默认 `REQ-[0-9]{8}-[0-9]{3}`）的 REQ ID，或项目配置的 `userStoryIdPattern`，即通过。
2. 配置了 `commitPattern` 时，首行必须匹配项目提交规范。
3. Merge commit 跳过校验。
4. 失败返回非零退出码并提示示例：`git commit -m "feat: 优化登录校验 REQ-20261215-001"`。

使用 husky / lefthook 等 Hook 管理器的项目，应在对应 Hook 中配置 `ai-dev-standard check-commit "$1"`，不要与本包 Hook 重复安装。

## 4. 提交节奏

每轮有明确交付意义的 AI 修改经过必要验证后，应形成可追溯的 Git 提交，便于回滚。代码修改应控制范围，避免无关重构。

## 5. 归档边界

- Git Commit / MR：代码变更记录。
- OpenSpec Archive：归档本次变更的规格和实施记录。
- 二者独立，**Archive 不代替 Git Commit、MR 或 Confluence 文档合并**。

## 6. 跨仓协作

涉及两个及以上独立 Git 仓库时，按 `06-cross-repository-collaboration.md` 执行：各仓分别建分支、分别 Commit、分别开 MR、分别 CI 与归档，用同一 REQ ID 串联；不得把跨仓变更合并成一条 Commit。单仓库项目（含 monorepo）不适用该规则。
