# 通用规则与技术标准索引

> 全部为团队公共基线内容，项目级补充写入 `.ai-standard/local/`，不得削弱以下强制规则。

## rules/（强制约束）

| 文件 | 主题 | 级别 |
|---|---|---|
| `rules/00-core-principles.md` | 核心原则、权威来源、禁止行为 | 强制 |
| `rules/01-req-id-and-confluence.md` | REQ ID 与 Confluence 正式需求规范 | 强制 |
| `rules/02-decision-and-review.md` | 需求评审、决策沉淀与人工确认 | 强制 |
| `rules/03-change-classification.md` | L1/L2 变更分级与调整规则 | 强制 |
| `rules/04-git-and-traceability.md` | Git 流程、REQ ID 关联与追溯链 | 强制 |
| `rules/05-quality-gates.md` | 测试、独立 Review、CI 与交付门禁 | 强制 |
| `rules/06-cross-repository-collaboration.md` | 多独立 Git 仓库的跨仓协作与分别提交规范 | 强制（跨仓时） |

## standards/（统一技术与质量要求）

| 文件 | 主题 | 级别 |
|---|---|---|
| `standards/00-overview.md` | 技术与质量标准总览 | 强制 |
| `standards/01-code-implementation.md` | 代码实现要求 | 强制 |
| `standards/02-verification.md` | 测试验证矩阵（L1/L2） | 强制 |
| `standards/03-independent-review.md` | 独立 Code Review 规范 | 强制 |
| `standards/04-doc-sync.md` | 文档一致性检查与同步机制 | 强制 |
| `standards/05-openspec-artifacts.md` | OpenSpec 工件契约 | L2 强制 |

## 结果枚举（统一口径）

| 结果 | 含义 |
|---|---|
| `PASS` | 检查/审查通过 |
| `FAIL` | 存在必须解决的问题，禁止进入下一阶段 |
| `NEEDS_HUMAN_REVIEW` | 存在需要人工判断或确认的事项 |
| `BLOCKED` | 前置条件缺失（如无法获取正式需求），停止后续正式处理 |
