# Stage Context Handoff (V1.0) · 统一模板

> 本模板是 `cli/handoff.js` 的规范形态。占位符 `{{field}}` 由持久化交接产物确定性渲染，
> **不得由模型自由摘要生成**；渲染后由 `npx ai-dev-standard context validate --file <handoff.md>` 校验。
> 需求 6/7/8 的落点：新 Session 只注入第 0–5 节；REQ / Confluence URL / 版本 / 需求追溯关系全在第 1 节；
> 已确认业务规则在第 2 节以 IMMUTABLE 只读引用承载，压缩或摘要不得改写。

## 0. 交接标识

- **handoffId**：{{handoffId}}
- **templateVersion**：1.0
- **createdAt**：{{createdAt}}
- **fromStage**：{{fromStage}}
- **toStage**：{{toStage}}
- **strategy**：new-session | compaction
- **sessionRef**：{{sessionRef}}（不继承上一会话历史）

## 1. 追溯锚（不可变、必填、逐项带出处）

- **reqId**：{{reqId}}
- **confluenceUrl**：{{confluenceUrl}}
- **confluenceVersion**：{{confluenceVersion}}
- **decisionSection**：{{decisionSection}}（需求评审与决策记录 5.1–5.4）
- **changeId**：{{changeId}}（OpenSpec Change）
- **schema**：team-spec-driven
- **level**：L1 | L2
- **stage**：{{stage}}
- **artifactPaths**：{{artifactPaths}}
- **artifactHashes**：{{artifactHashes}}（路径:sha256）
- **commitIds**：{{commitIds}}
- **mrRefs**：{{mrRefs}}
- **ciStatus**：{{ciStatus}}

## 2. 已确认业务规则（IMMUTABLE 只读引用区）

> 只读引用区：不得改写、归纳、合并、推断或删除；只记录权威出处 + 版本 + 精确指针。
> 压缩/摘要须原样保留本区并校验 `ruleAnchorHash`。规则条目的格式为：

- {{ruleId}} | {{source（Confluence URL / 决策记录）}} | {{version}} | {{pointer（章节 / 段落精确指针）}} | {{confirmed（人工确认）}}

无已确认业务规则时写 `- N/A（无已确认业务规则；不得据此推测规则）`。

## 3. 已确认决策与未确认事项

**已确认决策**

- {{confirmedDecisions}}（逐条带出处与人工确认标记；无则 `N/A`）

**未确认事项**

- {{pendingClarifications}}（逐条保留 `NEEDS_HUMAN_REVIEW` / `BLOCKED` 口径；无则 `N/A`）

## 4. 当前状态与下一步

- **已完成**：{{completed}}
- **待办**：{{todo}}
- **工作区改动**：{{workspaceChanges}}
- **最近提交 / CI**：{{recentStatus}}
- **本次范围**：{{scope}}
- **禁止事项**：{{forbidden}}（默认：不得自行确定/修改业务规则；不得继承上一会话历史）
- **下一阶段入口**：{{nextEntry}}（如 `openspec instructions design --change "<id>" --json`）

## 5. 来源与结论口径

- {{sources}}：逐项标注出处；聊天记录、上一轮会话摘要、AI 推测、历史实现、落盘日志与临时产物仅作线索，行动前须回权威来源核验（规范 §8.1 / §8.3）。
- **conclusion**：PASS | FAIL | NEEDS_HUMAN_REVIEW | BLOCKED

## 6. 校验

- **handoffHash**：{{handoffHash}}（第 0–5 节正文规范化后的 sha256）
- **ruleAnchorHash**：{{ruleAnchorHash}}（第 2 节规则引用数组规范化后的 sha256）
- **templateVersion**：1.0
- 校验命令：`npx ai-dev-standard context validate --file <handoff.md>`；不一致即 `BLOCKED`，停止换会话。

---

**生成与校验纪律**

1. 只从权威来源（Confluence 正式需求与决策记录、OpenSpec 工件、Git/MR/CI、代码与配置现状）取值；无法核实标 `NEEDS_HUMAN_REVIEW` / `BLOCKED`，不靠推测补齐。
2. 第 1 / 2 节为不可变区；第 3 / 4 节允许写状态与待办，但必须保留来源标记与结论口径。
3. `handoffHash` 与 `ruleAnchorHash` 任一不一致 → `BLOCKED`，不执行 Compaction，也不创建新 Session。
