# New Session 策略（默认主策略）

> `cli/session.js` 的 `newSessionPlan()` 与插件 `ctx.session.create` 路径的方法依据。
> 目标：阶段切换时重置前缀，新 Session 只注入必要的阶段交接信息，不继承之前 Session 的完整历史。

## 1. 适用与触发

- 默认策略：阶段完成检查 `PASS` 且事件键未处理 → 走 New Session。
- 覆盖方式：插件 `options.defaultStrategy`、`options.explicit`，或项目显式指定 `compaction`（此时按兜底策略）。
- 与规范 §8.2「会话收口触发」一致：上下文压缩、中断恢复、跨阶段交接、前缀明显膨胀时写交接产物并开新会话；本策略把其中「跨阶段交接」工程化，仍是事件型触发、不设固定阈值。

## 2. 执行路径（OpenCode V2 API）

```
1. handoff.validateHandoff(text) 必须 PASS
2. ctx.session.create({ title, agent: "main", metadata: { "team/context-management": "1.0", reqId, changeId, stage, handoffHash } })
3. ctx.session.instructions.entry.put({ sessionID: created.id, key: "team/stage-handoff", value: minimalInjection(text) })
4. 若 Handoff 有下一阶段入口指令：ctx.session.prompt({ sessionID, text: nextEntry })
5. 原会话停止续接；插件把 session 交接映射写入 stage-record.json 与 ctx.storage
```

`instructions.entry` 会渲染为 `<context key="team/stage-handoff">` 块，可 keyed 更新、不排队消息轮次，是新会话注入最小集的理想通道。

## 3. 注入最小集（需求 6 / 7）

`minimalInjection()` 取 Handoff 第 0–5 节，去掉第 6 节校验细节，末尾加一行「不继承之前 Session 完整历史」声明。内容包括：

- 交接标识与策略；
- **追溯锚**：REQ ID、Confluence URL 与版本、决策记录章节、OpenSpec Change、Schema、L1/L2、阶段、工件路径与 sha256、Commit/MR/CI；
- **已确认业务规则**：只读引用（规则 ID / 出处 / 版本 / 精确指针 / 人工确认标记）；
- 已确认决策、未确认事项（保留 `NEEDS_HUMAN_REVIEW` / `BLOCKED` 口径）；
- 当前状态、本次范围、禁止事项、下一阶段入口指令；
- 来源与结论口径。

**不注入**：上一会话完整 transcript、聊天记录整段、试错中间方案、已被推翻结论、落盘日志与临时产物、无关历史输出。

## 4. 明确禁止的 API / 行为

- `ctx.session.create` **不设 `parentID`**：设了会创建 linked child session，子会话结束时把最后回复回传父会话并唤醒它，等于把旧会话拉回上下文。
- 不用 `ctx.session.fork`（会复制历史）、不用 `POST /api/experimental/session/import` / `GET .../export`（导入导出 transcript）。
- 不注册 `ctx.session.hook("prompt")` 去改写用户/流程输入，不改权限、模型与工具集。
- 不把上一会话的 AI 建议、待确认事项写成已确认决策（§8.3）；无法核实的项目标 `NEEDS_HUMAN_REVIEW` / `BLOCKED`。

## 5. 新会话开局纪律

新会话先读交接产物，再按 §8.1 回权威来源逐项核验；**不逐源重扫**，也不把交接产物当权威来源本身（它只是索引与只读引用）。下一阶段指令来自 `openspec instructions <artifact> --change <id> --json`，与现有 SDD 流转引擎完全一致。

## 6. 失败处理

- Handoff 校验失败 → `BLOCKED`，不创建会话、不压缩。
- `ctx.session.create` / `instructions.entry.put` 失败 → 记录 `BLOCKED` 与原因，保留原会话，等待人工处理；插件不重试出新会话风暴（事件键已处理，除非工件指纹变化）。
