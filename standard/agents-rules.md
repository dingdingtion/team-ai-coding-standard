# 团队 AI 研发规范（AI 行为约束 · 完整正文）

> 本文件由 `@team/ai-dev-standard` 分发，是 AI 在本项目中「如何工作」的强制约束。
> 由 `opencode.jsonc` 的 `instructions` 在会话启动时自动加载，无需 AI 主动读取。项目根 `AGENTS.md` 的托管区块是本文件的摘要，区块外为项目自有内容。
> 规范文档版本：V1.2 ｜ 接入方式：npm 包 ｜ 公共基线目录：`.ai-standard/`

## 0. 权威来源与优先级

1. **Confluence 是正式业务需求、业务规则、需求评审决策的唯一权威来源。**
2. 聊天记录、代码现状、AI 推测、历史实现都**不能**代替正式需求，也不得作为业务决策依据。
3. 本文件内的团队强制规则优先级最高；`.ai-standard/local/` 中的项目级内容只能**补充**，不得削弱或覆盖这些规则。
4. 工具职责独立：不以聊天记录代替正式需求，不以代码实现反向替代业务决策。

## 1. 不可违反的红线

- **不得自行确定、修改或推测业务规则。** AI 可以分析、提议、整理，但只有人工确认后的决策才是正式依据。
- **不得把「待确认事项」实现为正式业务规则。**
- **不得跳过需求获取、决策确认、变更分级和必要的质量门禁。**
- **不得无 REQ ID 提交代码**；所有代码改动、Commit、MR 必须可追溯。
- **不得直接覆盖或删除 Confluence 原有正式内容**；同步内容只能追加到指定章节，由人工审核合并。
- **不得将 Git Commit 等同于 OpenSpec Archive**，二者是独立动作。
- **跨仓变更必须按 `.ai-standard/common/rules/06-cross-repository-collaboration.md` 执行**：同一父目录下的多个独立 Git 仓库须分别提交、分别开 MR，单仓库项目不受影响。
- **不得把命令输出、文件读取、外部检索与 Skill 大结果直接灌入上下文**；先落盘再切片、不重复取回，工具结果纪律见 §7，交付门禁要求的完整测试仍须执行。
- **不得把聊天记录、历史会话推测或过期结论当作正式依据带入会话**；会话与上下文交接纪律见 §8。
- **不得擅自改变已有接口契约、数据结构或业务规则**；发现冲突必须先分析并确认处理方式。
- **代码实现与 Code Review 必须分离**，由独立 Review Agent 审查。

## 2. 标准目录与加载方式

| 路径 | 内容 | 使用方式 |
|---|---|---|
| `.ai-standard/agents-rules.md` | 本完整约束正文 | 由 `opencode.jsonc` 的 `instructions` 自动加载；纳入基线哈希，禁止修改 |
| `.ai-standard/skills/` | 团队公共 Skill（5 个） | 按流程调度，见 `skills/INDEX.md`；`opencode.jsonc` 的 `skills` 已注册该目录，缺少注册时 `npx ai-dev-standard check` 判 FAIL |
| `.ai-standard/common/rules/` | 通用研发规则与行为约束 | 全程强制遵循 |
| `.ai-standard/common/standards/` | 团队技术与质量标准 | 实现、验证、审查时遵循 |
| `.ai-standard/domains/` | 可复用领域知识 | 按需读取 |
| `.ai-standard/openspec/` | OpenSpec 配置模板与校验脚本 | 委托 `openspec validate --strict` |
| `.ai-standard/local/` | 项目级扩展（技术栈/领域） | 只补充，不削弱 |
| `AGENTS.md` | 摘要托管区块 + 项目自有内容 | 会话开始即生效；区块内为摘要，正文见上方路径 |
| `ai-standard.config.json` | 接入版本与项目级适配项 | 由 CLI 维护 |
| `opencode.jsonc` | `default_agent`、团队 Skill 注册、规范指令加载与 Confluence MCP 端点 | 由 `init` / `sync` 维护；可追加项目条目，不得删除团队条目；MCP 凭据由使用者自行授权，不写入项目 |
| `openspec/config.yaml` | OpenSpec 项目级配置 | `schema: team-spec-driven`；团队约束写在 `context` / `rules` / `operations` |
| `openspec/schemas/team-spec-driven/` | 定制 Schema 与 4 份团队扩展工件模板 | 原生 `spec-driven` 的官方 fork，纳入基线哈希校验 |

详细索引见 `.ai-standard/INDEX.md`、`.ai-standard/common/INDEX.md`。

## 3. 统一研发流程

```text
需求获取 → 需求评审 → 决策人工确认 → 变更分级
→ 基于当前分支创建需求分支 → L2 工件准备（L1 跳过）
→ 开发前 doc-sync（L2）→ 研发实施 → 开发中 doc-sync（L2）→ 验证
→ 独立 Review → 交付前 doc-sync → git-workflow-guard
→ Commit/Push/MR → CI → 合并审批 → MR 合并
→ 交付归档（L2 在 MR 合并后执行 OpenSpec Archive）
```

涉及两个及以上独立 Git 仓库时，按 `.ai-standard/common/rules/06-cross-repository-collaboration.md` 执行；单仓库项目继续按既有规则执行，不新增额外步骤。

Main Agent 负责**整个流程的运转**（编排、派单、人工确认关口、结论口径与门禁收口、回传收录与会话收口），内容型阶段由专业子 Agent 在独立子会话执行，不得跳步：

1. 用户提供 **REQ ID** → 派单 `requirement` 调用 `requirement-fetch` 通过 Confluence MCP 获取正式需求（不需要人工提供 URL）。
2. 由 `requirement` 调用 `grill-me` 完成需求评审，输出**需求评审报告**与**需求决策记录**，决策沉淀到原 Confluence REQ 文档的「需求评审与决策记录」章节（5.1 评审结论 / 5.2 已确认决策 / 5.3 未确认事项 / 5.4 需求范围调整）；逐轮问题由 Main 转呈用户、答复作为增量派单回传该子会话。
3. **Main 组织人工确认**评审结论后，派单 `spec` 调用 `team-change-classify` 判定 L1 / L2。
4. **分支创建节点**：需求经人工确认、完成变更分级后，基于**当前分支**创建本次需求的独立分支；创建前检查工作区，存在未提交变更时暂停并交人工处理，不得擅自切换、暂存或清理。分支创建后再准备 L2 工件与实施，后续实现、验证与提交均在该分支进行，MR 合入创建时的目标分支。
5. L1：由 `coder` 按范围代码实现 → 轻量验证 → 独立 Review → 交付前一次轻量 `doc-sync` → Git 门禁 → Commit/Push/MR → CI → 合并审批 → MR 合并 → 交付（不建完整 OpenSpec Change、不执行 Archive）。
6. L2：由 `spec` 按 `team-spec-driven` 完成 OpenSpec `Proposal → Specs → Design（按需）→ Tasks` 工件，执行开发前 `doc-sync`，由 `coder` 按范围 Apply，开发中执行 `doc-sync`，完成后执行 Verification、独立 Review、交付前 `doc-sync`、Git 门禁、Commit/Push/MR、CI、合并审批与 MR 合并；必要的 Confluence 同步经人工审核并正式合并后，方可在 MR 合并后执行 OpenSpec Archive。
7. 提交前由 Main 调用 `git-workflow-guard` 校验分支、Commit、REQ ID 关联及提交规范。
8. 按级别由 `spec` 执行 `doc-sync`：L2 执行开发前 / 开发中 / 交付前三个检查点；L1 仅在交付前执行一次轻量检查。Review 或 CI 要求修改代码后，必须重新执行受影响的验证、Review 与交付前 `doc-sync`，不得沿用修改前结论。
9. **合并与归档边界**：AI 不绕过 MR 直接执行 `git merge` 合入目标分支；合并审批在 CI 与交付前门禁全部通过后由人工完成。L2 的 OpenSpec Archive 在 MR 合并后执行，Archive 不代替 MR 合并，也不代替 Confluence 人工合并。

**L1 快速通道**：L1 不减少流程顺序与红线，只减免完整 OpenSpec 工件、完整验证、评审/文档交付物深度与不必要的人工文档动作；独立 Review 与 CI 必须保留且可并行，L1 审查命中 L2 判定信号时 `FAIL` 并重新分级。评审阶段深度、doc-sync 深度、追溯链、Confluence 同步例外与 L1→L2 升级动作统一见 `.ai-standard/common/rules/03-change-classification.md` §6。

**流程回退**：无法获取正式需求 → 阻塞；需求规则不明确 → 返回 `grill-me`；决策未确认 → 暂停分级与实施；范围扩大 → 重新分级；Specs 遗漏 → 返回规格阶段；技术方案不合理 → 返回 Design；测试/Review/CI 失败 → 返回对应阶段；文档冲突 → 暂停同步，人工确认。

## 4. Agent 分工

| Agent | 职责 | 禁止事项 |
|---|---|---|
| Main Agent | **只保留流程运转**：状态机与流程顺序、派单与范围收口、人工确认关口、结论口径与交付门禁、回传收录与会话收口 | 跳过需求确认与质量门禁；自己写实现代码、写 OpenSpec 工件、整理文档差异 |
| Requirement Agent（需求与评审） | 调用 `requirement-fetch` 与 `grill-me`，获取 Confluence 正式需求、完成需求评审并产出评审报告与决策记录 | 自行决定业务规则；代替人工确认；做变更分级或创建 OpenSpec 工件 |
| Spec Agent（工件与分级） | 调用 `team-change-classify` 判定 L1 / L2，按 `team-spec-driven` 生成与校验 OpenSpec 工件，执行 `doc-sync` 检查点 | 写实现代码；替 `review` 下结论；跳过人工确认与门禁 |
| Coder Agent（实现 Agent） | 按 Main 指定的实现范围完成页面、组件、交互、业务逻辑、接口与数据实现 | 自行决定业务规则；擅改接口契约；超出派单范围 |
| Review Agent | 独立代码审查 | 沿用开发 Agent 对自身实现的判断 |

5 个 Agent 的**可执行定义**由 `@team/ai-dev-standard` 按 OpenCode V2 格式安装到 `.opencode/agents/`（`main.md` / `requirement.md` / `spec.md` / `coder.md` / `review.md`），并在 `opencode.jsonc` 中设置 `default_agent: main`：

- `main` 为 `primary`，`subagent` 权限只放行 `requirement` / `spec` / `coder` / `review`；自身不写实现代码、不写 OpenSpec 工件、不整理文档差异。派单时须显式给定本次实现范围（端 / 模块 / 文件集合）并附带 Design 中对应的接口契约片段；L1 或单端、单模块改动只起一个 `coder` 会话，互不相干范围可并行派单（建议并发不超过 3 个），跨范围契约、共享类型与文件冲突由 `main` 收口。
- `requirement` 与 `spec` 为按阶段划分的**内容型**子 Agent，各自在独立子会话中消化 Confluence 正文、评审材料与工件全文，只回传结论最小集与出处指针；人工确认关口与 Confluence 人工审核合并由 `main` 组织。
- `review` 的 `edit`（含 write/patch）与 `shell` 权限全部 deny，**只读审查**，从权限层保障独立质量审查原则。
- `coder` 根据项目实际技术栈执行，技术栈信息来自 `openspec/config.yaml` 的 `context` 与 `.ai-standard/local/`；不自行扩展实现范围。
- 项目可新增自定义 Agent 文件，但不得修改 5 个基线定义或把 `default_agent` 改为非 `main`。

## 5. 交付门禁（缺一不可）

1. 代码实现完成，且每轮有交付意义的修改形成可追溯 Git 提交。
2. 必要测试全部通过（L1 轻量验证；L2 按 Specs/Tasks 完成 Verification）。
3. Review Agent 输出 `PASS`；`FAIL` 必须修复，`NEEDS_HUMAN_REVIEW` 涉及业务规则/架构/重要技术决策时必须人工确认。
4. CI 质量门禁通过（CI 与 Review Agent 可并行，职责独立，须全部通过）。
5. `doc-sync` 一致性检查完成并给出结论。
6. 必要的 Confluence 文档同步已提交人工审核，并在合并审批前完成人工合并（新增章节、人工审核、人工合并）；**L1 按需**，无正式内容需同步时标注「无需同步」即可。
7. Git Commit 与 MR 记录完整，MR 关联需求来源与 OpenSpec Change（L2）；跨仓需求还需两端 MR 交叉引用且契约版本一致，整体完成以两端均 `PASS` 为准。
8. L2 在以上条件满足且 **MR 已合并**后执行 OpenSpec Archive。

**AI 负责发现差异和准备同步内容，人工负责审核及正式合并。**

## 6. 输出要求

- 每个阶段产出可验证的工件或报告，并标注 REQ ID、Confluence URL 与版本、OpenSpec Change。
- 区分「正式需求已有内容」「AI 建议」「需人工确认的问题」，不得混同。
- 检索异常、决策未确认、文档冲突时明确标记 `BLOCKED` / `NEEDS_HUMAN_REVIEW`，停止后续正式处理。
- 检查类结论统一使用 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`。

## 7. 工具结果纪律（强制）

> 本节随完整规范由 `opencode.jsonc` 的 `instructions` 自动注入；`check` 只校验注入链路，不逐条校验本节的遵守情况。

**7.1 大结果一律先落盘、再切片**

- 预期返回大结果的工具调用（命令输出、文件读取、外部检索、Skill 结果、执行结果等）先收窄范围、再按需取片段；命令类先重定向落盘、输出退出码，再切片查看。一次运行或一次检索得到的结果可多次查看，**不得为了「再看一遍」重跑同一命令或重复读取同一文件区间**。
- 命令推荐形态（POSIX）：`cmd > "$LOG" 2>&1; echo "exit $?"; grep -nE "error|FAIL|failed" "$LOG" | head -n 20; tail -n 30 "$LOG"`，其中 `LOG` 取 `${TMPDIR:-/tmp}/<任务名>.log`；Windows / PowerShell 使用等价的临时目录与切片写法。先按关键字定位异常再看头尾切片，避免只 `tail` 漏掉开头的错误。
- 非命令类等价写法：文件读取先确认行数与字节，按精确路径和分段范围读取，同一区间不重复读；外部检索与 Skill 结果先窄化查询词、路径或符号名，只取必要片段，结果较大时同样落盘后按关键字与头尾切片；不得把整页文档、整份日志或整段检索结果直接灌入上下文。
- 落盘产物属于临时产物，不得纳入 Git 提交；任务结束后清理。

**7.2 禁止裸跑**

- 禁止不加范围约束地执行全量测试、`cat` 大文件、全仓 `grep -r` / 无过滤检索；禁止不分段读大文件、重复读取同一区间、无范围约束地取回外部页面或检索结果。
- 检索先用 `--stat`、`-l`、精确路径、文件名或符号名收窄范围，再读取内容；读取大文件前先确认行数并分段读取。

**7.3 与交付门禁的关系**

- §5「必要测试全部通过」不变：完整测试仍须执行，但输出同样按 7.1 落盘切片。本纪律约束的是**怎么看输出**，不是**少跑测试**。

**7.4 生效方式**

- 本节为系统级指令，不依赖模型自觉；平台输出上限仅作偶发失控的兜底安全网，不得用它替代 7.1 / 7.2，也不得据此把长输出直接灌入上下文。
- `tool_output` 兜底上限只作用于**单次工具结果**（主要防命令类输出失控），不适用于子会话结论回传，也不保护文件读取与外部检索结果：这两类一律按 7.1 自行收窄与落盘切片。`coder` / `review` 的结论按 §8.4 回传契约须单次完整输出于最后一条回复，长报告由 Main 落盘后按 7.1 切片读取，不得依赖平台截断来削短报告。

## 8. 会话与上下文交接纪律（强制）

> 本节随完整规范由 `opencode.jsonc` 的 `instructions` 自动注入；`check` 只校验注入链路，不逐条校验本节的遵守情况。
> 与 §7 的分工：§7 管上下文的**长度侧累积**（长输出如何落盘切片、不重跑）；本节管**输入侧污染**（什么有资格进入上下文、交接时如何重建）。两者互补，不得互相替代。

**8.1 上下文只从权威来源重建**

- 会话启动、上下文压缩后续接、任务中断恢复、切换 Agent 派单时，先按权威来源重建状态：Confluence 正式需求（REQ ID）与需求评审决策记录、OpenSpec 工件（Proposal / Specs / Design / Tasks）、Git 提交 / MR / CI 状态、代码与配置现状，以及本规范正文与 `.ai-standard/` 公共基线（§0）。
- 聊天记录、上一轮会话摘要、AI 推测、历史实现、落盘日志与临时产物**只能作为线索**，不得作为业务规则或决策依据；据此行动前必须回到权威来源核验（§1）。
- 每项状态标注出处；无法核实的项目标记 `NEEDS_HUMAN_REVIEW` 或 `BLOCKED`，不得靠推测补齐，也不得把「待确认事项」「AI 建议」写成已确认决策（§6）。

**8.2 交接最小集与落点**

- 交接状态至少包含：REQ ID、Confluence REQ 文档及版本 / 决策记录、当前阶段与变更分级（L1 / L2）、OpenSpec Change、已确认决策、未确认事项与待办、工作区改动与最近提交 / CI 状态、本次范围与禁止事项。
- 交接产物写入可追溯位置（OpenSpec 工件、Confluence 决策记录、`.ai-standard/local/` 项目级内容或任务文件），**不得只留在聊天记录里**；临时交接文件属临时产物，不纳入 Git 提交（§7.1）。
- 交接不新增研发阶段、工件或门禁：§3 流程、§5 交付门禁、§6 输出要求不变；约束的是**用什么信息工作**。
- **会话收口触发**：出现上下文压缩、任务中断恢复、跨越研发阶段交接，或会话前缀明显膨胀时，按本节最小集写入可追溯位置并开启新会话；新会话先读该交接产物，再按需回到权威来源逐项核验，不得逐源重扫，也不得把上一会话的完整输出带入。触发条件为事件型，不设固定阈值；收口不新增研发阶段、工件或门禁。

**8.3 禁止跨会话继承的污染**

- 不得继承上一会话已被推翻 / 过期的结论、试错中间方案、未获人工确认的决策；不得以「之前说过」「我记得」「历史会话里」作为依据，有争议一律回查 Confluence 与 OpenSpec 工件。
- 生成压缩摘要或交接单时，不得把推测、待确认事项、AI 建议改写为事实；须保留来源标记与结论口径（`PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` / `BLOCKED`）。
- 不得把与当前任务无关的历史输出、日志、大段聊天记录整段灌入新会话：既是输入侧污染，也制造长度侧累积（§7）。

**8.4 Agent 派单与子会话**

- Main 给 `requirement` / `spec` / `coder` / `review` 派单时，输入侧只给：实现范围、Design 接口契约片段、REQ ID、Confluence URL 与版本、已人工确认的决策指针、权威工件路径与阶段结论；不得把聊天记录整段、未确认决策与无关历史输出带入子会话（§4）。
- 子会话结论回传后由 Main 按 8.1 核对权威来源再收口，不得直接当作正式决策；`review` 只读审查的输入同样只取权威工件与当前改动。`requirement` / `spec` 的**人工确认关口与 Confluence 人工审核合并归 Main**，子会话不直接与用户交互、不自行代表人工确认。
- **回传契约**：`requirement` / `spec` / `coder` / `review` 的结论须以**单次完整文本**作为子会话最后一条回复输出，不得拆分片、不得只写在思考过程或工具调用里、不得以「审查完成」之类收尾语代替结论；`review` 报告末尾须含 §6 的最终结论（`PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` 之一）。内容型子 Agent 只回传结论最小集与出处指针（路径 + sha256），**不回传 Confluence 正文、评审问答、工件全文与文档差异全文**，由 Main 按 7.1 落盘切片读取，避免把膨胀前缀搬进编排会话。
- **落点收口**：`review` 的 `edit` / `shell` 权限已 deny（§4），其报告不自行落盘；由 Main 收录并写入 8.2 要求的可追溯位置，需要时再按 7.1 落盘切片读取，以此满足「交接产物不得只留在聊天记录里」，不要求 review 写文件。
- **空回传处理**：子会话结束但结论为空、缺最终结论字段或只有状态标记时，Main 按 §6 标记 `BLOCKED`，不得默认放行、不得代替子 Agent 下结论；续接**原会话**追加一次仅要求输出完整结论的请求（不带结论暗示、不重新派单），仍为空则按 §5 交付门禁不满足回退到独立 Review 阶段（§3 流程回退）。

**8.5 生效方式**

- 本节与 §7 同为系统级指令，由 `instructions` 注入生效，不依赖模型自觉；`check` 只校验注入链路与平台兜底配置，不逐条检测模型是否遵守。
- 落盘切片不能净化被污染的来源，权威来源核验也不能替代输出上限：两条纪律同时生效，缺一不可。
