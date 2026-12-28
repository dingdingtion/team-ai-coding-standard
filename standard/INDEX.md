# 团队标准索引

> 由 `@team/ai-dev-standard` 安装，公共基线内容请勿直接修改；项目扩展写入 `.ai-standard/local/`。

## 分层职责

| 层 | 目录/文件 | 职责 |
|---|---|---|
| 行为约束 | `AGENTS.md`（项目根，摘要）+ `agents-rules.md`（完整正文） | 约束 AI 如何工作；正文由 `opencode.jsonc` 的 `instructions` 自动加载 |
| Agent 定义 | `.opencode/agents/`（项目根） | 5 个 OpenCode Agent（main / requirement / spec / coder / review）的可执行定义与权限隔离 |
| 流程能力 | `skills/` | 封装具体执行方法 |
| 通用规则 | `common/rules/` | 强制行为约束 |
| 质量标准 | `common/standards/` | 统一技术与质量要求 |
| 领域知识 | `domains/` | 可复用业务领域知识与技术决策沉淀 |
| 规格契约 | `openspec/schemas/team-spec-driven/`（项目根，官方 fork） | 定义 Proposal / Specs / Design / Tasks 工件及依赖，覆盖 4 份团队扩展模板 |
| 团队约束 | `openspec/config.yaml` | 通过 `context` / `rules` / `operations` 注入原生工件指令 |
| 工具脚本 | `openspec/scripts/` | 配置生成、定制 Schema 结构校验与委托原生 `openspec validate --strict` |

## 快速导航

- [规则索引](common/INDEX.md)
- [Skill 清单](skills/INDEX.md)
- [OpenCode Agent 定义](../.opencode/agents/)（项目根，由 npm 包安装）
- [领域知识说明](domains/INDEX.md)
- [OpenSpec 项目配置](openspec/config.yaml)（`team-spec-driven` + 团队 `rules`）
- [OpenSpec 定制 Schema](../openspec/schemas/team-spec-driven/schema.yaml)（项目根，由 npm 包安装）
- [OpenSpec 校验脚本](openspec/scripts/check-schema.sh)
- [标准仓库说明](README.md)

## 强制链路

```text
L2：REQ ID → Confluence → Grill-me 决策 → OpenSpec Change → Commit → MR → CI → Archive
L1：REQ ID → Confluence → Commit → MR → CI
```

所有代码变更必须关联 REQ ID；链路每一环都应留下可追溯记录。L1 不校验 OpenSpec Change 与 Archive 环节；分级必须在评审与人工确认之后，L1 快速通道的减免口径见 `common/rules/03-change-classification.md` §6。

涉及两个及以上独立 Git 仓库的变更，按 `common/rules/06-cross-repository-collaboration.md` 分别提交、分别开 MR；单仓库项目不变。
