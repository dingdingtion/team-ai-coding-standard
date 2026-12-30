---
name: doc-sync
description: 检查 Confluence 正式需求、已确认决策、OpenSpec 工件、代码实现、接口数据契约与技术文档的一致性，识别文档漂移并生成同步建议。L2 用于开发前/开发中/交付前三个检查点，L1 仅用于交付前一次轻量检查；也用于 Confluence 版本变化后的重新检查与交付前最终一致性报告。
---

# doc-sync（文档一致性检查与同步）

**来源：团队自建** ｜ 完整标准见 `.ai-standard/common/standards/04-doc-sync.md`。

## 职责

检查 Confluence 正式需求、Grill-me 已确认决策、OpenSpec 变更工件、实际代码实现、接口及数据契约、技术文档；识别各层之间的差异，分析差异来源，并生成文档同步建议。**不仅负责文档更新，还负责识别需求和代码之间的偏差。**

## 输入

| 参数 | 说明 |
|---|---|
| `reqId` | 必需 |
| `stage` | `pre-dev` / `in-dev` / `pre-delivery` |
| `level` | L1 / L2（决定检查深度） |
| `confluence` | URL、版本、正文（`requirement-fetch` 输出） |
| `decisions` | `grill-me` 已确认决策与待确认事项 |
| `openspecChange` | L2 的 Change ID 及工件路径 |
| `codeScope` | 本次变更涉及的代码/接口/数据范围 |

## 六大检查维度

1. **正式需求一致性**：REQ ID 关联；Confluence URL 与版本；是否读取最新有效版本；OpenSpec 是否遗漏正式需求；AI 是否自行推测或修改业务规则；是否存在未经确认的需求范围变化。
2. **业务规则一致性**：已确认决策是否进入 Specs；`#### Scenario:` 的 WHEN / THEN 是否准确表达规则；正常/异常/边界场景是否完整；代码是否符合已确认决策；代码是否擅自增加限制或改变规则；待确认事项是否被错误实现为正式业务规则。
3. **OpenSpec 工件一致性**：Proposal 是否准确描述需求来源和变更范围；Specs 是否覆盖 Proposal 中的业务行为；Design 是否满足 Specs；Tasks 是否覆盖 Specs 和 Design；是否存在已废弃规则仍保留；设计与任务是否不一致。
4. **接口与数据结构一致性**：接口路径、请求方法、参数；请求/响应结构；字段名称、类型、必填、默认值；枚举值和错误码；前后端调用关系；数据库表结构、字段及约束；接口变更对上下游的影响。
5. **代码与技术文档一致性**：实现是否符合 Design；模块职责变化；类/方法/配置说明；依赖、框架、组件；环境变量与部署方式；代码已改但文档未更；文档称已实现但代码未实现。
6. **需求追溯一致性**：按级别检查链路——L2 为 `REQ ID → Confluence → Grill-me 决策 → OpenSpec Change → Commit → MR → CI → MR 合并 → Archive`，L1 为 `REQ ID → Confluence → Commit → MR → CI → MR 合并`；检查需求关联、文档版本、决策依据、代码变更和归档记录是否完整，L1 不校验 OpenSpec Change 与 Archive。

## 三个检查点

| 阶段 | 检查内容 |
|---|---|
| `pre-dev` 需求与工件检查 | Confluence 最新版本、已确认决策、Proposal 和 Specs；识别需求冲突和遗漏；**存在未解决的业务规则冲突时暂停实施** |
| `in-dev` 实现与契约检查 | 代码是否符合 Specs；接口、数据结构、Design；识别实现偏差；技术方案变化时判断是否需要更新 Design/Specs/Tasks；需求变化时重新评估影响 |
| `pre-delivery` 最终一致性检查 | 最终代码与 OpenSpec、接口契约、技术文档；检查 Confluence 是否需要同步；生成最终一致性报告；必要的 Confluence 同步在合并审批前完成人工审核与正式合并，MR 合并后再归档 |

**L1 只在 `pre-delivery` 执行一次轻量检查**，不执行 `pre-dev` / `in-dev` 两个检查点；L2 按上表执行三个检查点。Confluence 正式需求在开发过程中发生版本变化时，仍须触发重新检查。Review 或 CI 要求修改代码后，必须重新执行受影响的验证、Review 与交付前 `doc-sync`，不得沿用修改前结论。

L1 轻量检查范围：REQ 关联、Confluence 版本、修改范围内的代码与需求一致性、交付前检查，涉及时检查接口与数据契约。六大维度中依赖 Specs / Design / Tasks 的部分在无工件时标记 `N/A`，不得判 `FAIL` 或要求补建工件；追溯一致性按 L2 / L1 两条链路分支判定（见 `common/rules/03-change-classification.md` §6.3）。

## 差异处理规则

| 问题类型 | 处理方式 |
|---|---|
| OpenSpec 遗漏已确认需求 | 补充对应工件 |
| Specs 与代码不一致 | 判断代码偏差或需求变更 |
| 接口契约与代码不一致 | 核对正式契约，更新错误的一方 |
| 代码改变业务规则 | 暂停交付，提交人工确认 |
| Design 与实际技术方案不一致 | 确认方案后更新 Design |
| Confluence 需求发生变化 | 重新评估影响，必要时更新 OpenSpec |
| 技术文档过期 | 根据确认后的实际实现生成同步建议 |
| 无法确定哪一方正确 | **标记待确认，不自动修改** |

## Confluence 同步：新增章节、人工审核、人工合并

统一采用该机制，避免 AI 覆盖、删除或篡改 Confluence 已有正式内容：

1. AI 检查一致性，识别差异。
2. AI 生成同步内容及差异说明。
3. AI 将同步内容**追加**至对应 REQ 文档的「研发同步记录」章节（6.1 本次同步信息 / 6.2 实际实现与需求差异 / 6.3 待合并内容 / 6.4 人工合并确认记录）。
4. 人工审核新增内容。
5. 人工决定是否合并至正式需求、业务规则或技术文档章节。
6. 记录人工合并结果。

同步规则：禁止直接覆盖或删除原有正式内容；同步记录包含 REQ ID、Confluence 版本、OpenSpec Change、差异说明、建议修改内容和同步时间；区分已确认事实、实现差异和待确认事项；不得将未经确认的实现行为写成正式业务规则；人工合并后记录合并人、时间、处理结果；**合并前重新获取 Confluence 最新版本，存在冲突时暂停合并，由人工处理**。

**核心原则：AI 负责发现差异和准备同步内容，人工负责审核及正式合并。**

## 输出契约（一致性检查报告）

```yaml
reqId: REQ-20261215-001
confluenceVersion: 3
openspecChange: "<change-id>"
stage: pre-delivery
level: L2
scope: "<检查范围>"
dimensions:
  - name: "业务规则一致性"
    result: PASS | FAIL | NEEDS_HUMAN_REVIEW
    findings: []
problems: []          # 含影响范围、差异来源、处理建议
docsToSync: []
humanReviewItems: []
conclusion: PASS | FAIL | NEEDS_HUMAN_REVIEW
```

## Confluence 同步的 L1 例外

L1 不改变业务规则，通常无正式内容需同步；确无同步需要时在报告中标注「无需同步」，不触发「新增章节、人工审核、人工合并」。存在实际差异时仍按该机制执行，不得由 AI 自动合并。

## L1/L2 检查深度

见 `.ai-standard/common/rules/03-change-classification.md` §5 与 §6（§6.2 doc-sync 深度、§6.3 追溯链、§6.5 Confluence 同步与门禁）。

| 项 | L1 | L2 |
|---|---|---|
| 检查点 | 仅 `pre-delivery` 一次 | 三个检查点 |
| 六大维度 | 无工件维度标 `N/A` | 全部检查 |
| 追溯链 | `REQ ID → Confluence → Commit → MR → CI` | 完整链（含 Grill-me 决策、OpenSpec Change、Archive） |
| Confluence 人工同步 | 按需，无差异则标「无需同步」 | 按完整机制执行 |

**L1 不得为了执行 doc-sync 而额外创建完整 OpenSpec 工件**；缺少 OpenSpec 工件本身不得作为 `conclusion = FAIL` 的依据。

## 约束边界

- 不自动修改 Confluence 正式章节，不自动决定业务规则正确的一方。
- 不代替独立 Review Agent 或 CI 门禁。
- `conclusion = FAIL` 时暂停交付并返回对应阶段；`NEEDS_HUMAN_REVIEW` 涉及业务规则/架构时必须人工确认。
