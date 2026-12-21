---
name: requirement-fetch
description: 根据 REQ ID 通过 Confluence MCP 检索并读取正式需求，输出统一需求上下文。当需要获取需求来源、校验 REQ ID 唯一匹配、读取 Confluence 正式需求正文与版本、或在需求版本变化后重新读取时使用。
---

# requirement-fetch（需求获取）

**来源：团队自建** ｜ 通过 Confluence MCP 实现，**不单独开发 MCP 服务**。

## 职责

- 根据 REQ ID 搜索 Confluence 正式需求。
- 校验检索结果是否唯一。
- 获取 Page ID、正文、URL、版本、更新时间和文档状态。
- 输出统一需求上下文，供其他 Skill 使用。
- 检索异常或无法获取正式正文时，停止后续正式需求处理。

## 输入

| 参数 | 必需 | 说明 |
|---|---|---|
| `reqId` | 是 | 形如 `REQ-20261215-001`；开发人员只需提供 REQ ID，无需文档 URL |
| `confluenceMcp` | 是 | 已连接的 Confluence MCP 检索/读取能力 |

## 执行步骤

1. **搜索候选**：以 REQ ID 为关键词检索 Confluence 文档。
2. **完全匹配校验**：校验标题符合 `REQ ID - 真实需求标题`（分隔符为恰好一个半角空格 + 半角连字符 `-`（U+002D）+ 恰好一个半角空格），且标题中的 REQ ID 与输入**完全匹配**；以正则 `REQ-\d{8}-\d{3}` 从标题提取 REQ ID 比对，不解析分隔符，标题首尾去空白后比较，标题自身含 ` - ` 不影响校验；不得仅依赖标题模糊匹配进行需求关联。
3. **唯一性确认**：确认唯一匹配结果。
4. **读取正式正文**：获取 Page ID、正文、URL、版本、更新时间、文档状态。
5. **记录来源**：记录实际读取的 Confluence URL、版本和更新时间。
6. **输出统一需求上下文**，供 `grill-me`、`team-change-classify`、`doc-sync` 与 OpenSpec Proposal 使用。

## 输出契约

```yaml
status: PASS | BLOCKED | NEEDS_HUMAN_REVIEW
reqId: REQ-20261215-001
pageId: "<Confluence Page ID>"
title: "REQ-20261215-001 - 真实需求标题"
url: "<Confluence URL>"
version: 3
updatedAt: "<文档更新时间>"
docStatus: "<文档状态>"
body: "<正式需求正文>"
retrievedAt: "<读取时间>"
notes: []
```

`status` 非 `PASS` 时**必须停止后续正式需求处理**，并在 `notes` 中写明原因。

## 异常处理

| 情况 | 结论 | 处理 |
|---|---|---|
| 无匹配文档 | `BLOCKED` | 停止需求处理 |
| 存在多个匹配文档 | `NEEDS_HUMAN_REVIEW` | 要求人工确认 |
| 无法读取正式正文 | `BLOCKED` | 停止后续处理 |
| 文档状态不符合团队研发要求 | `NEEDS_HUMAN_REVIEW` | 提示人工确认 |
| 文档版本发生变化 | 重新读取 | 重新读取最新版本，核对差异，并触发 `doc-sync` 重新检查 |

## 约束边界

- **Confluence 正式需求是业务事实来源**；聊天记录、代码现状和 AI 推测不能代替正式需求。
- 不解析、不判定业务规则，不做需求评审（交给 `grill-me`）。
- 不做变更分级（交给 `team-change-classify`）。
- 不写回 Confluence；决策沉淀与同步分别由 `grill-me` 与 `doc-sync` 按各自规范处理。

## 协作

`requirement-fetch` → `grill-me` → 人工确认 → `team-change-classify` → OpenSpec Proposal（需引用本 Skill 输出的 URL 与版本）。
