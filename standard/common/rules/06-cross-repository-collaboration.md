# 06 跨仓协作规范

**级别：强制（需求涉及两个及以上独立 Git 仓库时）**

## 1. 适用范围

适用于同一父目录下存在两个及以上独立 Git 仓库的协作场景，例如：

```text
project/
├── frontend/   # 独立 Git 仓库
└── backend/    # 独立 Git 仓库
```

单仓库项目（含 monorepo）不适用本规则，继续按 `00`–`05` 既有规则执行，不增加额外提交、MR 或 OpenSpec 工件步骤。

父目录只是工作区容器，不是 Git 提交边界。Git 操作以各子仓库根目录为边界：每个仓库独立查看状态、独立建分支、独立 Commit、独立 MR、独立 CI 与独立 OpenSpec Archive。

不得在父目录执行 `git add` / `git commit` 期望同时提交两个仓库，也不得把跨仓变更合并成一条 Commit。跨仓关联不依赖目录结构，而依赖同一 REQ ID、Confluence 正式需求、Design 接口契约与 MR 互相引用。

## 2. 基本原则

- **单一需求源**：一个 REQ ID、一份 Confluence 正式需求；不得按仓库另造 REQ ID。
- **仓库独立**：各仓独立分支、Commit、MR、CI、OpenSpec Archive；不存在跨仓分支。
- **契约先行**：接口契约和共享类型必须在 Design 中确认后再实施；任一侧不得单方面变更。
- **版本对齐**：各仓安装同一版本 `@team/ai-dev-standard`，且 `npx ai-dev-standard check` 均为 `PASS`。

## 3. 分级与工件

- 涉及接口契约、跨模块或共享类型的跨仓变更，默认按 L2 处理；确需按 L1 执行的例外，必须经人工确认。
- 各仓分别建立 OpenSpec Change；Change ID 建议带仓库后缀（如 `REQ-20261215-001-fe` / `REQ-20261215-001-be`），并在双方 Proposal 中互相引用对端仓库与 Change ID。
- Proposal 必须明确「契约主仓」——负责契约版本维护与冲突收口的一方；单仓变更写「无」。
- Design 必须列出：对端仓库、契约版本、兼容策略、发布顺序与回滚方案。

## 4. Git 操作

- 提交前必须分别进入各仓库根目录执行 `git status`、`git add`、`git commit`；提交命令的作用范围仅限当前仓库。
- AI / 工具执行提交时，必须显式指定本次操作对应的仓库根目录，不得按父目录一次性扫描并提交多个仓库的变更。
- 两个仓库各自生成 Commit，不要求同一 hash，也不要求同时提交；但每个 Commit 都保留同一 REQ ID（或各自项目配置的 User Story ID），并各自通过 Hook / `check-commit` 校验。
- 分支在每个仓库内独立创建和推送；各仓均在需求经人工确认与变更分级后，基于该仓当前分支创建需求分支，再准备本仓工件与实施；创建前检查工作区，存在未提交变更时暂停。分支命名遵循各项目 Git 规范；建议两端使用同一 REQ slug 便于检索，但不要求同名。
- 每个仓库各自开 MR。MR 描述除现有要求外，必须增加：对端仓库与 MR 链接、关联契约版本、本仓实现范围、联调结论、兼容性 / 发布顺序 / 回滚说明。
- Hook 与门禁分别在两个仓库内安装和执行，例如分别在 `frontend/` 与 `backend/` 下执行 `npx ai-dev-standard hooks`；CI 也按仓库独立运行。
- 提交顺序按 Design 中的兼容策略执行：互不依赖时可并行提交；存在接口契约或数据依赖时，按「契约主仓先行 + 兼容窗口 + 对端跟随」的顺序执行。
- 对端契约未确认或存在冲突时标记 `BLOCKED`；未明确兼容策略前，不得提交破坏对端或现有调用方的变更。
- Git Commit / MR 与各仓 OpenSpec Archive 仍为独立动作；Archive 只代表本仓门禁完成，不代表跨仓需求整体交付。

提交示例：

```bash
# 前端仓库
cd project/frontend
git status
git add <本仓变更文件>
git commit -m "feat: 完成登录页改造 REQ-20261215-001"
git push

# 后端仓库
cd project/backend
git status
git add <本仓变更文件>
git commit -m "feat: 提供登录校验接口 REQ-20261215-001"
git push
```

## 5. 共享类型与依赖

- 两个独立仓库不得通过相对路径或直接引用对端源码共享类型、常量与契约定义。
- 共享类型优先发布为内部 npm 包并锁定版本；契约变更采用语义化版本，升级时各仓同步执行 `sync`。
- 临时复制的契约定义必须记录唯一来源、校验方式和清理任务；禁止使用 `as any` 等方式绕过契约。

## 6. 验证与交付

- 各仓先完成本仓静态检查、测试、Review、CI 与 `doc-sync`，再完成跨仓联调。
- 联调至少核对：接口路径、请求方法、参数、请求/响应结构、字段类型与必填、枚举值、错误码、鉴权要求和数据约束。
- 跨仓需求的最终结论必须两端均为 `PASS`；任一端为 `FAIL` / `NEEDS_HUMAN_REVIEW` / `BLOCKED` 时，整体不得标记完成。
- 交付汇总记录在 Confluence「研发同步记录」中，包含两端 MR、CI、Archive 与契约版本。
