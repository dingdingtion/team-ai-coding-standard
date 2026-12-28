# 阶段完成检查机制

> `cli/stage-status.js` 的方法依据。Context Management V1.0 只读判定，不修改 OpenSpec Schema、阶段依赖、工件或流程。

## 1. 为什么是复合判定

OpenCode 的事件流只说明「一次执行回合结束」或「有文件写入」，**不等于阶段完成**；OpenSpec 的 `lifecycle` 只解析动作、不执行任何东西（6 个内置 hook 为 `change.create/apply/archive` 的 before/completed，且是给 agent 的 instructions），也不提供 artifact 级完成事件。因此阶段完成事件由两层共同构成：

| 层 | 来源 | 作用 |
|---|---|---|
| 运行时候选信号 | `ctx.event.subscribe`：`session.execution.succeeded`、`session.idle`、`session.tool.success`、`filesystem.changed` | 触发一次检查；本身不作为完成依据 |
| 权威事实 | `openspec status --json` 的 `artifacts[].status` / `requires` / `artifactPaths` / `applyRequires` / `isComplete`；非 OpenSpec 阶段的可追溯结论产物 | 决定性判据 |

只用第二层判断，插件可在任意时刻调用 CLI 复现，避免把运行时事件语义当成业务事实。

### 1.1 追溯锚现场解析（零需求配置）

REQ ID、Confluence URL/版本、OpenSpec Change 都是**流程产物而非启动配置**，不得在 `opencode.jsonc` 中手配。`cli/trace.js` 在每次阶段完成事件现场解析：

1. `openspec list --json` 取活跃 Change；0 个 → `BLOCKED` 静默等待（流程尚未进入 Proposal 或已归档，不回溯），多个 → 按各 `proposal.md` 必填 `**REQ ID**` 行唯一匹配（或用 `options.changeId` / `options.reqId` 显式消歧），否则 `BLOCKED`；**不按 mtime 猜目录**。
2. 从对应 `proposal.md` 的「追溯与需求信息」必填行抽取 `**REQ ID**` 与 `**Confluence PRD 链接与版本**`（与 `requirement-fetch` 通过 Confluence MCP 获取的结果同源），出处带 `proposal.md` 路径 + sha256。
3. `options` 仅作显式覆盖与多 Change 消歧，不调 Confluence MCP、不调模型、不读聊天记录或会话摘要。

## 2. 判定表

| 阶段 | 判据 | 结论 |
|---|---|---|
| `proposal` / `specs` / `design` / `tasks` | 对应 artifact `status === done` + `requires` 全部 done + `existingOutputPaths` 非空 | `PASS`；否则按缺失项 `BLOCKED` / `NEEDS_HUMAN_REVIEW` |
| `apply` | `applyRequires` 全部 done；`isPlanningComplete` 可作辅助事实 | `PASS` / `BLOCKED` |
| `archive` | `isComplete === true` | `PASS` / `BLOCKED` |
| `verification` / `review` | `.ai-standard/local/context/evidence/<stage>.json|md` 或 `--evidence` 指定文件中的 `conclusion: PASS` | `PASS` / `BLOCKED`（无证据）/ `NEEDS_HUMAN_REVIEW`（口径无法解析） |
| 未知阶段 | 不在 V1.0 白名单 | `BLOCKED` |
| `openspec` CLI 不可用 / `status --json` 无法解析 | — | `BLOCKED`，不猜测、不降级为聊天记录判断 |

结论口径统一 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` / `BLOCKED`，与团队规范 §6 一致。判定不通过时**不触发交接、不创建/压缩 Session**，对现有流程零影响。

## 3. 幂等与事件键

回合结束、工具写入、文件变化会密集重复出现，必须去重：

```
eventKey = sha256(reqId + change + stage + artifactFingerprint).slice(0,24)
artifactFingerprint = sha256(所有 existingOutputPaths 的 "相对路径:内容sha256" 列表)
```

- 同一 REQ / Change / 阶段 / 工件指纹只交接一次；
- 工件内容更新 → 指纹变化 → 允许再次交接；
- 已处理键由插件写入 `ctx.storage`（`processed/<eventKey>`），插件重启后仍有效。

## 4. 覆盖范围（V1.0）

- **L2**：`proposal → specs → design → tasks → apply` 的 OpenSpec 阶段边界，以及 `verification` / `review` 两个结论产物边界；`archive` 只在 `isComplete` 时认定。
- **L1 简化**：不做 OpenSpec 工件判定（`stagesForLevel('L1')` 只返回 `verification` / `review`），沿用 2.7.0 L1 快速通道口径，不新增阶段、工件或门禁。
- 不覆盖子 Agent 会话内部、不介入 `coder` / `review` 派单（仍按规范 §8.4 回传契约）。

## 5. 禁止事项

- 不得用聊天记录、上一轮会话摘要、AI 推测、历史实现、落盘日志与临时产物作为完成依据（§8.1 / §8.3）。
- 不得要求人在 `opencode.jsonc` 手配 REQ ID / Change ID / Confluence URL / 版本；这些是流程产物，须在事件现场从 `openspec list --json` 与 `proposal.md` 确定性解析。
- 不得为凑判定去修改 `schema.yaml`、`openspec/config.yaml` 或 `requires` 依赖。
- 不得把 `openspec lifecycle` 的 `completed` hook 当作命令执行钩子；它只解析 agent instructions。
- 不设固定 Token 阈值作为触发条件：沿用 §8.2 的事件型收口触发，阈值判断不属于阶段完成事实。

## 6. 输出契约

`stageStatus()` 返回 `{ conclusion, stage, change, level, reasons[], sources[], artifacts{}, artifactPaths{}, artifactFingerprint }`；`completedStages()` 批量返回本轮 `PASS` 的阶段，`runStageCompletion()` 在其上串接 Handoff、持久化与策略计划。
