# 05 OpenSpec 工件契约标准

**级别：L2 强制** ｜ Schema：团队定制 `team-spec-driven`（原生 `spec-driven` 官方 fork）

## 1. 定位与执行顺序

OpenSpec 用于管理 L2 变更的规格、设计、任务及归档过程，统一采用团队定制 `team-spec-driven` Schema。该 Schema 由 `openspec schema fork spec-driven team-spec-driven` 生成，**完整继承原生的流转引擎、artifact `instruction` 与 `apply` 段，仅覆盖 4 份工件模板**以承载团队追溯、范围、契约与门禁要求；落在项目 `openspec/schemas/team-spec-driven/`，由 npm 包安装并纳入基线哈希校验。团队强制约束不写进定制 Schema 的流转定义，而是通过 `openspec/config.yaml` 的 `context`、`rules`（按 artifact id）与 `operations` 注入原生工件指令。

```text
Proposal → Specs → Design（按需）→ Tasks → Apply → Verification → 独立 Review → CI → doc-sync → Archive
```

- Proposal 和 Specs 是进入开发的**必要前置工件**。
- Design 根据复杂度决定是否需要。
- Tasks 完成后进入代码实施，原生 apply 阶段追踪 `tasks.md`。
- Verification、独立 Review、CI 与 doc-sync 属于团队交付门禁，不是原生 artifact，但必须在 Archive 前完成。
- Archive 必须在交付质量门禁通过后执行。
- **Git Commit 与 OpenSpec Archive 是独立动作，不得将提交代码等同于完成归档。**

## 2. Proposal 规范

必须记录：REQ ID；Confluence 正式需求 URL；实际读取的 Confluence 版本；需求背景和变更目标；已确认的业务决策；新增、修改和删除的业务行为；In Scope 和 Out of Scope；Pending Clarifications；影响模块和相关领域；以及原生 `Capabilities`（New / Modified Capabilities）与 Impact。

**Proposal 必须关联正式需求及已确认决策，不能仅引用 REQ ID 而忽略需求版本。**

## 3. Specs 规范

遵循 `team-spec-driven` 继承的原生 delta 规格格式：

1. 采用 `### Requirement:` 描述需求，规范性描述使用 SHALL / MUST。
2. 场景使用 `#### Scenario:`（恰好 4 个 `#`）+ WHEN / THEN（或 GIVEN）描述；**每项 Requirement 必须至少有一个 Scenario**。
3. 覆盖正常、异常和边界场景。
4. 业务规则必须能追溯到 Confluence 正式需求或已确认决策。
5. 不得将待确认事项转化为正式业务规则。
6. 修改已有 Requirement 前，必须先读取原有正式规格（`## MODIFIED Requirements` 必须包含完整更新内容）。
7. 不得因为代码现状而擅自修改已确认的业务规则。
8. delta 操作使用 `## ADDED / MODIFIED / REMOVED / RENAMED Requirements`；新增能力的 delta 首节写 `## Purpose`。

## 4. Design 规范

涉及以下情况时应补充 Design：跨模块改造；核心架构调整；复杂业务流程；数据模型或数据库结构调整；复杂接口协作；存在多个技术实现方案需要取舍。

Design 主要记录：技术方案及模块职责；核心流程和交互关系；数据模型及接口设计；关键技术决策；方案取舍及影响；风险和兼容性处理。**技术方案不得改变未经授权的业务规则。**

## 5. Tasks 规范

Tasks 必须来源于已确认的 Specs 和 Design：

1. 按业务功能纵向拆分任务。
2. 每项任务保持相对独立，能够在一个合理的工作会话内完成。
3. 使用 OpenSpec 标准 Checkbox 格式：`- [ ] 1.1 具体任务`，并在任务描述中写明完成判定方式。
4. 包含必要的前端、后端、接口和数据层任务。
5. 包含测试及 Verification 任务；每组任务自带其所需的测试与文档。
6. 设计阶段产生的待确认事项必须在进入实施前解决。
7. 不得遗漏 Specs 中定义的业务场景。

## 6. 工件模板与团队规则

4 份模板由本包的 `openspec/schemas/team-spec-driven/templates/` 分发：`proposal.md`、`spec.md`、`design.md`、`tasks.md`。每份都在原生骨架上「扩展」而非「重写」，保证 `openspec validate --strict` 与 Archive 可用：

  - `proposal.md`：保留 Why / What Changes / Capabilities(New,Modified) / Impact，扩展 REQ ID 与 Confluence 版本、关联需求、变更分级（L1/L2，不设第三级）、复杂程度、已确认决策、In/Out of Scope、受影响端与 Pending Clarifications。
  - `spec.md`：保留 `## Purpose` / `## ADDED Requirements` / `### Requirement:` / `#### Scenario:` + WHEN/THEN，扩展关联 REQ ID 与 Design 章节（放在 `## Purpose` 段内）、正常/异常/边界三类场景与 GIVEN 前置步。
  - `design.md`：保留 Context / Goals / Decisions / Risks，扩展复用盘点与依赖管控、库表字段、接口契约与共享类型、端侧机制与回滚方案。
  - `tasks.md`：保留 `## N.` 分组 + `- [ ] N.N` Checkbox，扩展契约/后端/前端/验收四轨、执行纪律、真实命令与 Review/Archive 门禁。

  团队规则写入 `openspec/config.yaml` 的 `rules`（`proposal` / `specs` / `design` / `tasks`）与 `operations.apply|archive.guidance`，项目技术栈上下文由 `build-config.sh` 注入 `context`。

两层分工，避免重复与版本漂移：

- 本文档 §2–§5 是**完整口径**（人 / 会话读取），`.ai-standard/common/` 与 `.ai-standard/agents-rules.md`（由 `instructions` 自动加载，项目根 `AGENTS.md` 为其摘要）承载全程强制约束。
- `config.yaml` 的 `rules` 是 `openspec instructions` **运行时注入的增量摘要**，只写团队相对原生的增量约束（REQ 溯源、决策确认、业务场景覆盖、任务拆分方式等）。
- 格式与 delta 要求（`#### Scenario:` 恰好 4 个 `#`、WHEN/THEN、SHALL/MUST、Checkbox、每任务写明完成判定方式、MODIFIED 完整复制、Open Questions 先解决等）由定制 Schema 继承的原生 artifact `instruction` 与 4 份模板承载，**不在 `rules` 中复述**。
- **spec delta 首个 `## ` 之前不得放文本**（含元信息行），否则 `validate --strict` 会因「Text above the first ## section」告警失败；团队追溯信息统一放在 `## Purpose` 段内。

二者同源，修改团队约束时需同步；`rules` 为提示性约束，`openspec validate --strict` 只校验工件格式与 delta 完整性。

## 7. 校验工具

```bash
# 先校验定制 Schema 结构与模板，再委托原生 strict 校验（schema: team-spec-driven）
sh .ai-standard/openspec/scripts/check-schema.sh --change <change-id>

# 也可直接调用原生命令
openspec validate <change-id> --strict

# 生成 / 重建项目级配置
sh .ai-standard/openspec/scripts/build-config.sh
```

`check-schema.sh` 先执行 `openspec schema validate team-spec-driven`（校验 schema 结构与 4 份模板），再执行 `openspec validate --strict`（工件格式与 delta 完整性）；结论格式与团队统一口径一致：`PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`，未装原生 CLI 时为 `NEEDS_HUMAN_REVIEW`。也可直接执行 `openspec templates --schema team-spec-driven --json` 查看模板解析来源（应为 `source: project`）。
