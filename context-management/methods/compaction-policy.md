# Compaction 策略（兜底）

> `cli/session.js` 的 `compactionPlan()` 与插件 `ctx.session.hook("compaction")` 路径的方法依据。
> 只在阶段内长会话需继续、或平台已触发压缩时兜底；默认主策略是 `new-session-policy.md`。

## 1. 触发条件（事件型，不设固定阈值）

`decideStrategy()` 返回 `compaction` 仅当：

- `session.compaction.started`（`reason: auto|manual`）已出现，或项目配置 `allowStageCompaction: true` 且检测到 `withinStageLongSession`；
- 或显式 `explicit: 'compaction'` / `defaultStrategy: 'compaction'`。

阶段完成交接的默认路径仍是 New Session；Compaction 不改变阶段边界。

## 2. 为什么必须接管压缩结果

OpenCode 的压缩由模型生成 checkpoint summary。`session.compaction.ended` 的 `data.text` 是**模型输出**，可能把「待确认事项」「AI 建议」改写成事实、丢掉来源标记与 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` / `BLOCKED` 口径（规范 §8.3）。只用「压缩后读一遍」无法保证不改已确认业务规则。

V2 插件 API 提供确定性出口：`ctx.session.hook("compaction")` 的事件支持 `event.result = { summary }` —— **自行记录压缩结果并跳过模型调用**。

## 3. 执行路径

```
1. handoff.validateHandoff(text) 必须 PASS
2. await ctx.session.hook("compaction", (event) => {
     event.system.push({ type: "text", text: systemAnchor })   // <context key="team/immutable-rules">
     event.result = { summary: deterministicSummary(text) }  // 跳过模型压缩
   })
3. 平台已自行压缩时：await ctx.session.compact({ sessionID })（delivery 默认 steer，下个 step boundary 执行）
4. session.compaction.ended 时用 validateCompactionSummary(data.text, text) 做规则锚一致性校验
5. 不一致 → BLOCKED，不把未校验摘要作为后续依据，回退独立 New Session
```

`deterministicSummary()` 由持久化 Handoff 逐字段机械生成：追溯锚 + 规则只读引用 + 结论口径 + 「状态见持久化交接产物」，不经过模型、不改写第 1 / 2 节。

## 4. 规则不变性的三重保证（需求 8）

| 层 | 机制 |
|---|---|
| 内容 | Handoff 第 2 节是 IMMUTABLE 只读引用区：只记 `ruleId / source / version / pointer / confirmed`，不写规则正文的改写、归纳或推断 |
| 生成 | `event.result` 的确定性摘要跳过模型压缩；`systemAnchor` 追加不可变规则锚块 |
| 校验 | `ruleAnchorHash` + `handoffHash` 双重哈希；`session.compaction.ended` 后逐条核对规则 ID 与版本、追溯锚字段，失败即 `BLOCKED` |

摘要只允许涉及第 3 / 4 节的状态与待办，且必须保留来源标记与结论口径。

## 5. 边界

- `event.result` 只作用于**本次压缩请求**，不改持久化历史、不改配置；压缩请求结束后 hook 对后续主循环无影响。
- 不调用 `ctx.session.hook("context")` 改 `messages`（避免影响主循环的既有自动化流程）。
- 不使用 `experimental/automation` 事件触发器作为主路径（experimental API 不作依赖）。
- 压缩结果仍要落盘到可追溯位置；临时快照放 `${TMPDIR}/ai-dev-standard/context/`，按 §7.1 不进 Git。
