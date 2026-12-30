# 业务项目接入示例

本目录展示**业务项目侧**允许自定义的形态，不包含公共基线内容（公共基线由 npm 包的 `init` 命令生成到 `.ai-standard/`）。

## 接入后的项目形态

```text
business-project/
├── AGENTS.md                    # 托管区块（团队摘要，禁改）+ 区块外项目自定义规则
├── ai-standard.config.json       # 本目录示例：项目级适配项
├── openspec/config.yaml          # schema: team-spec-driven，context / rules 注入团队与技术栈约束
├── openspec/schemas/team-spec-driven/   # 定制 Schema 与 4 份模板（团队基线，禁改）
├── opencode.jsonc                # default_agent: main + skills: ["./.ai-standard/skills"] + instructions: ["./.ai-standard/agents-rules.md"] + mcp.servers.atlassian
├── .opencode/agents/             # 5 个 Agent 定义（main/requirement/spec/coder/review）
├── .ai-standard/
│   ├── agents-rules.md          # 团队规范完整正文（instructions 自动加载，禁改）
│   └── local/
│       ├── README.md            # 项目级扩展说明（init 生成）
│       ├── context.md           # 可选：build-config.sh 会注入 openspec/config.yaml 的 context
│       └── tech-stack.md        # 可选：项目技术栈规范
├── package.json                 # devDependencies（含 @fission-ai/openspec）+ standard:* scripts
└── package-lock.json            # 可选：仅 init 实际执行 npm install 时生成
```

## 适配说明

- `userStoryIdPattern`：沿用项目既有 User Story ID，不额外创建重复标识。
- `commitPattern`：沿用项目既有 Commit 规范（如 Conventional Commits）。
- `git.hook: true`：已安装本包 `commit-msg` Hook；若使用 husky / lefthook，把 `ai-dev-standard check-commit "$1"` 加入对应 Hook，不要重复安装。
- 可另取文件名在 `.opencode/agents/` 新增项目自定义 Agent；`opencode.jsonc` 的 `default_agent` 必须为 `main`，`skills` 必须含 `./.ai-standard/skills`，`instructions` 必须含 `./.ai-standard/agents-rules.md`（完整规范由它自动加载，AGENTS.md 内的引用不会生效），`mcp.servers` 必须含 `atlassian` → `https://mcp.atlassian.com/v2/mcp`（均可追加项目自己的条目，不得删团队条目）。
- MCP 凭据不写进项目：首次执行 `opencode mcp auth atlassian` 完成 OAuth，`opencode mcp list` 确认连接；未授权时 `requirement-fetch` 会标记 `BLOCKED`。
- `@fission-ai/openspec@2.4.1` 由 `init` 写入 devDependencies（Node ≥ 22.20.0）；`init` 先预检项目本地 / 全局 `openspec` 命令，已装则跳过 `npm install`、不生成 `node_modules`，版本不符只给提示；离线或未装时用 `init --no-install` 后手动 `npm install`。
- **不得**删除 `reqIdPattern`、修改 `openspec.schema`、直接改动 `.ai-standard/` 公共基线、5 个 Agent 定义或 `openspec/schemas/team-spec-driven/` 定制 Schema；`npx ai-dev-standard check` 会对这些行为报错。

## 命令速查

```bash
npm install -D @team/ai-dev-standard@2.13.0
npx ai-dev-standard init
npx ai-dev-standard hooks          # 可选
npx ai-dev-standard check
sh .ai-standard/openspec/scripts/build-config.sh --context .ai-standard/local/context.md
```
