# 命令输出纪律：三层防线与「写进规范」的理由

> 随 `@team/ai-dev-standard` 分发于 `docs/`，**不安装到业务项目**。
> 配套版本：`@team/ai-dev-standard@2.4.0`；工具能力陈述核对日期：2026-12-23。
> 强制约束正文在 `.ai-standard/agents-rules.md` §7（由 `opencode.jsonc` 的 `instructions` 自动注入）；本文是背景与宣贯材料，**不进基线 prompt**。

## 1. 结论

shell 输出多是 AI 用命令行「看世界」的必然代价，不是故障；但会话数据里「早、碎、反复裸跑」放大了它，正好对应三层共识中**第 2 项（把规矩写进规范而不是靠自觉）**要治的病。

三层里第 1 层最有效、第 2 层决定它能否稳定生效、第 3 层只是安全网。

## 2. 行业共识的三层（不指望模型「自己记住」）

| 层 | 做法 | 团队落点 | 性质 |
|---|---|---|---|
| 1. 给命令立规矩（最有效） | 长输出命令先落盘再切片；禁止裸跑全量测试、`cat` 大文件、全仓 `grep -r`；先看 `--stat` / `-l` 收窄范围 | `.ai-standard/agents-rules.md` §7（7.1 落盘切片、7.2 禁止裸跑、7.3 与门禁的关系） | 可执行约束，系统级指令 |
| 2. 把规矩写进规范而不是靠自觉 | 由运行时自动注入规范正文，而非依赖模型记忆或会话内提醒 | `opencode.jsonc` 的 `instructions` 注册 `.ai-standard/agents-rules.md`；`AGENTS.md` 托管区块保留一行摘要兜底 | 生效机制 + 防漂移 |
| 3. 平台设兜底上限 | 限制单次工具结果保留的行数与字节数 | `opencode.jsonc` 的 `tool_output`，由 `init` / `sync` 维护、`check` 校验 | 安全网，不可替代前两层 |

### 2.1 第 1 层：命令模板

```sh
cmd > "$LOG" 2>&1; echo "exit $?"
grep -nE "error|FAIL|failed" "$LOG" | head -n 20
tail -n 30 "$LOG"
```

一次运行得到的文件可多次查看，不必为了「再看一遍」重跑命令；先按关键字定位异常再看头尾切片，避免只 `tail` 漏掉开头的错误。`LOG` 用 `${TMPDIR:-/tmp}/<任务名>.log`，Windows / PowerShell 用等价写法。落盘日志不进 Git，任务结束清理。

### 2.2 第 2 层：为什么必须落进 `agents-rules.md`

据团队提供的 Claude Code 官方文档与实践口径，Claude Code 可用 **PreToolUse hook** 在工具执行前自动给测试命令追加 `| tail -n 100`，零 token 成本；**OpenCode 没有等价内置 hook**（核对日期 2026-12-23），所以这条不能靠 hook 兜住，必须写进规范正文成为硬约束。

本团队已有的机制正好同构（见 `CHANGELOG.md` 2.3.0）：`init` / `sync` 在 `opencode.jsonc` 写入 `instructions: ["./.ai-standard/agents-rules.md"]`，会话启动时把完整正文作为系统指令注入；正文纳入 `INSTALLED.json` 基线哈希，`check` 校验注入链路，项目私自修改会被检出、`sync` 恢复。非 OpenCode 工具（不读 `opencode.jsonc`）仍能从 `AGENTS.md` 摘要看到一行红线兜底。

因此**零额外接入成本**：不需要新 hook、不需要平台改造，只需在正文里加一节约束。

### 2.3 第 3 层：`tool_output` 只是兜底

OpenCode 的 `tool_output.max_lines` / `max_bytes` 分别限制一次工具结果保留的行数与字节数，默认约 2000 行 / 51200 字节；团队默认取 **1200 行 / 40960 字节**，由 `init` / `sync` 写入 `opencode.jsonc`，`check` 以「OpenCode 工具输出上限」项校验存在，项目可在配置里自定义、`sync` 不覆盖。

它只防偶发失控，**不能**替代 7.1 / 7.2：有了上限不等于可以裸跑，截断本身也会丢信息。

## 3. 为什么背景不写进基线正文

- 正文每次会话都注入，token 有限；工具能力陈述（hook 机制、字段名、默认值）会过期，写进去只会稀释红线。
- 仓库既有惯例：`CHANGELOG.md` 2.1.0 明确「OpenCode 运行时机制描述不写进基线 prompt，仅记录在本文档与发布说明」。
- 分工：正文只保留**可执行约束**，本文负责**为什么**，`CHANGELOG.md` 负责**何时改的**。

## 4. 生效与验证边界（诚实口径）

- §7 靠 `instructions` 注入成为系统级指令，不依赖模型自觉。
- `check` 只校验注入链路（`instructions` 注册）与兜底配置存在，**不逐条检测模型有没有裸跑**；不要把这条规范误当成自动门禁。
- `check` 的「OpenCode 工具输出上限」为 PASS/FAIL 项，删掉配置后 `sync` 可补齐。
- 与 §5 交付门禁不冲突：完整必要测试照跑，只是输出按 7.1 落盘切片；约束的是**怎么看输出**，不是**少跑测试**。

## 5. 数据结论与治理重点

会话数据中的「早、碎、反复裸跑」：在对话**早期**就把大输出灌进上下文、命令**碎片化**、同一命令**反复重跑**而不是复用落盘日志。三者分别对应 §7 的收窄范围、一次运行多次切片、禁止不加约束地裸跑——正是第 2 项要治的病；第 3 层上限只能削掉峰值，治不了反复重跑。

## 6. 宣贯检查清单

- [ ] 业务项目升级到 2.4.0 并执行 `npx ai-dev-standard sync && npx ai-dev-standard check`（16 PASS / 0 FAIL）。
- [ ] 确认 `opencode.jsonc` 含 `instructions` 与 `tool_output`，且 `AGENTS.md` 托管区块含命令输出纪律摘要行。
- [ ] 团队内统一「先落盘、再切片、不重跑」的命令行习惯；Code Review 关注是否有裸跑全量测试/大文件读取。
- [ ] 工具能力陈述（hook、字段名、默认值）随工具版本变化时更新本文核对日期，不改基线正文。
