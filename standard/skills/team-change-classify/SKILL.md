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

执行要求：关联 REQ ID；必要的需求确认；**无需**完整 OpenSpec Change；保留必要修改记录和验证结果；独立 Review；按实际影响执行轻量 `doc-sync`。

### L2：完整变更

适用：新增业务功能；修改业务规则或流程；接口契约调整；数据库结构调整；权限和安全规则调整；跨模块改造；架构调整和复杂技术升级；其他高风险修改。

执行要求：关联 REQ ID；完成需求评审和决策确认；必须建立 OpenSpec Change（团队定制 `team-spec-driven` Schema）；根据复杂度确定是否需要 Design；必须完成 Specs、Tasks 和 Verification；独立 Review；完整 `doc-sync`。

## 输出契约

```yaml
reqId: REQ-20261215-001
confluenceVersion: 3
level: L1 | L2
signals:
  - "涉及接口契约调整"
rationale: "<判定依据>"
openspec:
  required: true            # L2 恒为 true
  schema: team-spec-driven
  artifacts: [proposal, specs, design, tasks, verification, archive]
  designRequired: true       # 根据复杂度决定
verification: "<L1 轻量 / L2 按 Specs 与 Tasks>"
docSync: "<轻量 / 完整，见 rules/03-change-classification.md §5>"
review: "独立 Review Agent，必须"
reclassifyTriggers:
  - "实施过程中范围扩大"
```

## 分级调整规则

1. 变更实施过程中发现范围扩大，必须重新评估变更级别。
2. 涉及业务规则、接口、数据库、权限或状态流转的变更，**不得降级为 L1**。
3. 原 L2 中的复杂架构调整和跨模块改造仍属于 L2，可根据风险增加 Design 和人工方案确认。
4. 不单独设置第三级变更。

## 约束边界

- 不修改需求与业务规则，不创建 OpenSpec 工件（只决定需要哪些工件）。
- 不得为执行 doc-sync 而要求 L1 额外创建完整 OpenSpec 工件。
- L2 必须使用团队统一 OpenSpec Schema。

## 协作

`grill-me` + 人工确认 → **team-change-classify** → L1 轻量流程 / L2 OpenSpec 流程 → `doc-sync` 按级别选择检查深度。
