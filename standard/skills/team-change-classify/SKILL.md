---
name: team-change-classify
description: 判断 L1/L2 变更级别并明确需要执行的 OpenSpec 工件与验证要求。当需求评审与决策确认后需要分级，或实施过程中范围扩大需要重新评估变更级别时使用。
---

# team-change-classify（变更分级）

**来源：团队自建** ｜ 团队仅设置 L1、L2 两级变更，不单独设置第三级。

## 职责

- 根据变更范围、复杂度和风险判断 L1/L2。
- 判断是否涉及业务规则、接口、数据库、权限、架构或跨模块改造。
- 明确需要执行的 OpenSpec 工件和验证要求。

## 输入

- REQ ID 与 Confluence 正式需求版本。
- `grill-me` 的已确认决策、需求范围调整、评审结论（**已人工确认**）。
- 初步影响范围（模块、接口、数据、权限、部署）。

前置条件：决策未确认时必须**暂停分级**。

## 判定信号

命中以下任一信号，判为 **L2**：业务规则、业务流程、接口契约、数据库结构、权限与安全规则、状态流转、跨模块改造、架构调整、复杂技术升级、较高业务或技术风险。

## 判定结果

### L1：轻量变更

适用：文案和样式调整；简单 Bug 修复；小范围逻辑调整；不改变核心业务规则的代码优化；不涉及接口契约和隐性架构变化的局部修改。

执行要求：关联 REQ ID；必要的需求确认；**无需**完整 OpenSpec Change；保留必要修改记录和验证结果；独立 Review；按实际影响执行轻量 `doc-sync`（仅交付前一次）。快速通道的减免口径与升级动作见 `rules/03-change-classification.md` §6。

### L2：完整变更

适用：新增业务功能；修改业务规则或流程；接口契约调整；数据库结构调整；权限和安全规则调整；跨模块改造；架构调整和复杂技术升级；其他高风险修改。

执行要求：关联 REQ ID；完成需求评审和决策确认；必须建立 OpenSpec Change（团队定制 `team-spec-driven` Schema）；根据复杂度确定是否需要 Design；必须完成 Specs、Tasks 和 Verification；独立 Review；完整 `doc-sync`。

## 输出契约

契约字段（`fastTrack` / `waivers` 仅 L1 使用；L2 恒为 `fastTrack: false`、`waivers: []`）：

```yaml
reqId: REQ-20261215-001
confluenceVersion: 3
level: L1 | L2
signals: []
rationale: "<判定依据>"
fastTrack: false            # 仅 L1 为 true
openspec:
  required: true | false   # L2 恒 true；L1 恒 false
  schema: team-spec-driven | null
  artifacts: []            # L1 恒为空
  designRequired: true | false
verification: "<L1 轻量 / L2 按 Specs 与 Tasks>"
docSync: "<L1 仅 pre-delivery 轻量 / L2 完整三检查点，见 rules/03-change-classification.md §5、§6>"
review: "独立 Review Agent，必须（L1 用轻量审查清单，见 §6.4）"
waivers: []                # L1 减免项，见下
reclassifyTriggers:
  - "实施过程中范围扩大"
```

**L2 输出样例**：

```yaml
level: L2
signals: ["涉及接口契约调整"]
rationale: "接口请求/响应结构调整，命中 §3 判定信号"
fastTrack: false
openspec:
  required: true
  schema: team-spec-driven
  artifacts: [proposal, specs, design, tasks, verification, archive]
  designRequired: true
verification: "按 Specs 与 Tasks 完成 Verification"
docSync: "完整，开发前/开发中/交付前三个检查点"
review: "独立 Review Agent，必须"
waivers: []
```

**L1 输出样例**（不得包含任何 OpenSpec 工件）：

```yaml
level: L1
signals: []
rationale: "文案调整，逐维核对未命中业务规则/接口/数据库/权限/架构/状态流转/跨模块信号"
fastTrack: true
openspec:
  required: false
  schema: null
  artifacts: []
  designRequired: false
verification: "轻量验证，见 standards/02-verification.md §2"
docSync: "仅 pre-delivery 一次轻量检查，无工件的维度标 N/A"
review: "独立 Review Agent，必须（轻量审查清单 + 命中 L2 信号即 FAIL 重新分级）"
waivers:
  - "无需完整 OpenSpec Change 与 Archive"
  - "无决策时免需求评审报告与 5.1–5.4 决策记录，改为轻量确认记录"
  - "doc-sync 仅交付前一次轻量检查"
  - "无 Confluence 正式内容需同步时免人工审核合并"
reclassifyTriggers:
  - "实施过程中范围扩大"
  - "独立 Review 命中 L2 判定信号"
```

**分级不减免流程顺序与红线**：需求获取、评审、人工确认仍在分级之前；独立 Review、CI、REQ ID 关联照常执行。减免口径统一见 `rules/03-change-classification.md` §6。

## 分级调整规则

1. 变更实施过程中发现范围扩大，必须重新评估变更级别。
2. 涉及业务规则、接口、数据库、权限或状态流转的变更，**不得降级为 L1**。
3. 原 L2 中的复杂架构调整和跨模块改造仍属于 L2，可根据风险增加 Design 和人工方案确认。
4. 不单独设置第三级变更。

## 约束边界

- 不修改需求与业务规则，不创建 OpenSpec 工件（只决定需要哪些工件）。
- 不得为执行 doc-sync 而要求 L1 额外创建完整 OpenSpec 工件。
- 不得把分级前移到评审与人工确认之前，也不得把 L1 的独立 Review 改为自审或抽样跳过。
- L2 必须使用团队统一 OpenSpec Schema；L1 的 `openspec.artifacts` 恒为空。

## 协作

`grill-me` + 人工确认 → **team-change-classify** → L1 轻量流程 / L2 OpenSpec 流程 → `doc-sync` 按级别选择检查深度。
