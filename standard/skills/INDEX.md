# 团队 Skill 清单

团队公共 Skill 统一放置在 `.ai-standard/skills/`，由 `@team/ai-dev-standard` 分发，项目根据团队标准加载和使用。OpenCode 不会自动发现该目录，`init` / `sync` 会在 `opencode.jsonc` 的 `skills` 数组注册 `./.ai-standard/skills`；`npx ai-dev-standard check` 会校验该注册是否存在。

| Skill | 来源 | 核心职责 |
|---|---|---|
| `requirement-fetch` | 团队自建 | 根据 REQ ID 通过 Confluence MCP 获取正式需求 |
| `grill-me` | 外部引入 + 团队适配 | 通过逐步提问完成需求评审和决策澄清 |
| `team-change-classify` | 团队自建 | 判断 L1/L2 变更级别 |
| `doc-sync` | 团队自建 | 检查需求、决策、OpenSpec、代码和文档一致性 |
| `git-workflow-guard` | 团队自建 | 检查 Git 分支、Commit、REQ ID 关联及提交规范 |

### 外部引入说明

| 项 | 内容 |
|---|---|
| 来源 | https://github.com/mattpocock/skills |
| 上游文件 | `skills/productivity/grill-me/SKILL.md`（入口薄壳）、`skills/productivity/grilling/SKILL.md`（方法论原语） |
| 引入方式 | `grilling` 的 design tree / frontier / rounds / 事实与决策分离 / 结束条件合并进 `SKILL.md` §1，并按团队规范裁剪 |
| 上游许可 | MIT，Copyright (c) 2026 Matt Pocock；全文见 `grill-me/UPSTREAM-LICENSE.md` |
| 取用基准 | upstream `main` 分支，2026-12-15 |

## 设计原则

Skill 用于封装团队统一的研发方法、操作流程和专业能力；团队 Skill 分为自建 Skill 和外部引入 Skill。外部引入 Skill 必须补充团队约束（决策沉淀位置、人工确认门禁），不得削弱团队强制规则；**上游方法论与团队规范冲突时，以 V1.2 与 `common/rules/` 为准**（例如把「一轮问整个 frontier」裁剪为「一次聚焦一个关键问题」）。

## 流程中的调度顺序

```text
requirement-fetch → grill-me → 人工确认 → team-change-classify
   → 基于当前分支创建需求分支 → L2 工件准备（L1 跳过）
   → doc-sync 开发前（L2）→ 实施 → doc-sync 开发中（L2）→ 验证 → 独立 Review
   → doc-sync 交付前（L1/L2）→ git-workflow-guard
   → Commit/Push/MR → CI → 合并审批 → MR 合并 → 交付归档（L2 Archive）
```

分级必须在评审与人工确认之后；L1 快速通道的减免口径见 `common/rules/03-change-classification.md` §6。

## 职责边界

- Skill 不单独开发 MCP 服务，`requirement-fetch` 通过 Confluence MCP 实现。
- Skill 不代替人工决策；输出中的「AI 建议」「待确认事项」必须与「已确认决策」严格区分。
- 检索异常或无法获取正式正文时，停止后续正式需求处理。
