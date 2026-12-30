# V1.2 §6.1 修订 · 团队培训口径说明

> **配套版本**：`@team/ai-dev-standard@2.13.0`（本说明随包分发于 `docs/`）
> **适用范围**：团队 AI 研发规范 V1.2 §6.1「Agent 职责」的修订宣贯，覆盖业务项目从 2.0.4 升级到 2.1.0（4→3 角色）及 2.11.0（3→5 角色、Main 编排化）后的行为对齐
> **文档性质**：宣讲与答疑的统一口径，不是规范条文本身。**V1.2 §6.1 正式条文修订仍为待办**，本说明用于在新条文定稿前统一团队说法与执行方式。

---

## 1. 30 秒口径（对外统一说法）

> 「§6.1 有两次调整：2.1.0 把前端 / 后端两个 Agent 合成一个**实现 Agent（coder）**，分工维度从**按技术栈**改成**按变更范围**（端 / 模块 / 文件集合）。2.11.0 再把 Main 的**内容型职能**按阶段拆成两个子 Agent：**Requirement（需求与评审）** 和 **Spec（工件与分级 / doc-sync 检查点）**，Main 退为**纯编排器**，只管流程运转、派单、人工确认关口、结论口径与门禁收口。主 Agent 仍然不写实现代码，独立 Review Agent 仍然只读隔离——这两条红线没有动。」

**不要这么说**：
- ❌「AI 能力变强了，所以少要两个 Agent」→ 会让人误以为在削弱质量约束。
- ❌「以后不分前后端了」→ 技术栈差异仍然存在，只是不再作为角色边界。
- ❌「一个 Agent 干所有活」→ 实际是 Main 按范围派单，可同时起多个 coder 实例。
- ❌「又回到按技术栈拆分了」→ 2.11.0 是按**阶段**拆内容型职能，与 2.1.0 合并掉的前端/后端拆分不是一回事。
- ❌「Main 什么都不用干了」→ Main 承担流程顺序、派单收口、人工确认、结论口径、门禁判定、回传收录与会话收口，责任更集中。

---

## 2. 条文修订前后对照

### 2.1 §6.1 建议修订稿（供规范定稿时采用）

**旧条文（V1.2 §6.1）**：采用主 Agent 与专业 Agent 协作模式，定义 Main / Frontend / Backend / Review 四个 Agent，按前端、后端技术栈分配开发任务，前后端 Agent 根据项目实际技术栈执行，不强制统一前后端技术。

**新条文（建议稿，2.11.0 当前口径）**：

> 采用主 Agent 与专业 Agent 协作模式，定义 **Main Agent（编排器）、Requirement Agent（需求与评审）、Spec Agent（工件与分级）、Coder Agent（实现 Agent）、Review Agent（独立审查 Agent）** 五个 Agent。
>
> - **Main Agent**：**只保留整个流程的运转**——流程顺序与跳步控制、按阶段派单与范围收口、人工确认关口、结论口径与交付门禁判定、回传收录与会话收口；自身不写实现代码、不写 OpenSpec 工件、不整理文档差异。
> - **Requirement Agent**：调用 `requirement-fetch` 与 `grill-me`，获取 Confluence 正式需求、完成需求评审并产出评审报告与决策记录；不自行决定业务规则、不代替人工确认、不做变更分级。
> - **Spec Agent**：调用 `team-change-classify` 判定 L1 / L2，按 `team-spec-driven` Schema 生成与校验 OpenSpec 工件，执行 `doc-sync` 检查点；不写实现代码、不替 Review 下结论。
> - **Coder Agent**：按 Main Agent 指定的实现范围完成页面、组件、交互、业务逻辑、接口与数据实现；不自行决定业务规则、不擅改接口契约、不超出派单范围。
> - **Review Agent**：独立代码审查；不沿用开发 Agent 对自身实现的判断。
>
> 派单时 Main Agent 须显式给定本次**实现范围（端 / 模块 / 文件集合）**并附带 Design 中对应的**接口契约片段**。L1 或明确单端、单模块改动只起一个 Coder 会话；互不相干的范围可并行派单，建议并发不超过 3 个；跨范围的契约、共享类型与文件冲突由 Main Agent 收口。内容型子 Agent 在独立子会话消化 Confluence 正文、评审材料与工件全文，按 §8.4 回传契约**只回传结论最小集、出处指针与结论口径**，长结果由 Main 按 §7.1 落盘切片读取，不回灌编排会话前缀；人工确认关口与 Confluence 人工审核合并归 Main。
>
> Coder Agent 根据项目实际技术栈执行，技术栈适配信息写入 `.ai-standard/local/` 与 `openspec/config.yaml` 的 `context`，不强制要求所有项目使用相同的前后端技术。**实现与 Code Review 必须分离**，Review Agent 由权限层保证只读独立审查。

> 历史事实：2.1.0–2.10.1 期间为三角色（Main / Coder / Review），上述 Requirement 与 Spec 的职能当时由 Main 会话直接承担；2.11.0 起下沉为子 Agent，流程顺序、工件、门禁与 `check` 项均未增加。

### 2.2 对照表

| 维度 | 修订前（≤ 2.0.4） | 2.1.0–2.10.1 | 2.11.0 起 |
|---|---|---|---|
| 角色数 | 4：main / frontend / backend / review | 3：main / coder / review | 5：main / requirement / spec / coder / review |
| 分工维度 | 按技术栈（前端 / 后端） | 按变更范围（端 / 模块 / 文件集合） | Main 按阶段编排 + coder 仍按变更范围 |
| 内容型职能载体 | Main + 两份实现 prompt | Main 单会话混管流程与内容 | `requirement` / `spec` 两个独立子会话 |
| 实现职责载体 | 两份角色 prompt，各自写一套红线 | 一份 `coder.md`，端侧差异由派单范围表达 | 不变 |
| 派单信息 | 隐含在角色名里 | 显式：范围 + Design 接口契约片段 | 增加阶段派单输入白名单与回传契约（§8.4） |
| 并行方式 | 固定两条轨（前端 + 后端） | 按范围起 N 个实例，建议 ≤ 3 | 不变 |
| 边界冲突处理 | 靠角色名划界，易扯皮 | 由 Main 收口，coder 发现冲突即上报 | 不变 |
| 主 Agent 白名单 | frontend / backend / review | coder / review | requirement / spec / coder / review |
| externalFiles | 9（4 Agent + 5 Schema） | 8（3 Agent + 5 Schema） | 10（5 Agent + 5 Schema） |
| 不变 | — | Main 不写实现、review 只读隔离、全部交付门禁 | 同左，且流程顺序 / 工件 / 门禁 / `check` 16 项不变 |

---

## 3. 为什么改：宣讲用的理由链

按这个顺序讲，避免被理解成"拍脑袋精简"：

1. **两份实现 Agent 的 prompt 高度重叠**（2.1.0）。前端/后端两份定义里，「按 Specs/Design 实现、不改业务规则、不擅改契约、控制修改范围、做验证、交报告」几乎逐条相同，差异只在职责描述和 backend 多引用一份 `04-doc-sync.md`。角色拆分带来的边际约束有限。
2. **契约一致性靠 Design/Specs，不靠角色拆分**（2.1.0）。真正防止接口写歪的是 Design 把契约定清楚 + 公共红线；契约不清时两个 Agent 照样各写各的，契约清楚时一个 Agent 也能写对。所以新口径把「派单必须附带 Design 接口契约片段」写成硬要求。
3. **现代项目边界越来越模糊**（2.1.0）。全栈同仓（API routes / server 层 / BFF）、共享类型包、monorepo 里，"API route 算前端还是后端""共享类型谁改"经常扯皮；纯后端服务、纯前端应用、数据脚本类项目里另一个角色完全闲置。
4. **按范围派单比按栈派单更灵活，且有实测支撑**（2.1.0）。OpenCode CLI v2.5.1 实测同一 subagent 可起多个并行后台会话（2 / 3 实例，启动差 0–1 秒、执行区间重叠 8 秒）；父 Agent 的 `subagent` 白名单按 agent ID 放行、不限实例数，子 Agent 自身 `subagent: * deny` 不影响父级启动多个实例。
5. **消除调度税的一部分**（2.1.0）。L1 或单端改动不再被"按技术栈分配"暗示成双端派单，只起一个 coder 会话即可。
6. **Main 单会话是上下文膨胀的主因**（2.11.0）。2.7.0 usage-lens 实测：31.57M tokens / 210 步 / 平均 ~150k 每步，`main` 单会话 136 步占 67.4%，`read` 增量 240.92k 产生 8.03M 重读成本；每 1 token 早期插入约在余下 33 步被反复重读。按 `optimization/methods/context-audit.md` 的杠杆排序，「阶段换会话 / 交接产物复用」是第一杠杆，而团队规范固定前缀仅 3.16k（总量 2.1%），**精简 prompt 没有杠杆**。因此把内容型职能下沉到短子会话、Main 只留状态机，属于文档 §5 早已指出的"编排器侧机制改造"，不是再加条款。
7. **按阶段拆不会重蹈 prompt 重叠**（2.11.0）。`requirement` 与 `spec` 职责不重叠（前者 Confluence / 评审 / 决策，后者分级 / 工件 / doc-sync），与 2.1.0 合并掉的两份高度重叠实现 prompt 性质不同；收益来自"缩短 Main 会话步数 + 让大读写发生在独立子会话"。

> 口径要点：两次都是**分工维度的调整**，不是削减质量环节。所有门禁、REQ ID 追溯、Confluence 权威、独立审查原则全部保留；2.11.0 的 token 收益**不承诺幅度**，须下一轮同口径用量数据验证。

---

## 4. 五角色定义与权限（与基线一致）

| Agent | mode | 职责 | 权限要点 |
|---|---|---|---|
| `main` | primary | **只保留流程运转**：状态机、派单与范围收口、人工确认关口、结论口径与交付门禁、回传收录与会话收口 | `subagent` 先 deny 全部，再只放行 `requirement` / `spec` / `coder` / `review`；**自身不写实现代码、不写工件、不整理文档差异** |
| `requirement` | subagent | 调用 `requirement-fetch` + `grill-me`，获取 Confluence 正式需求、完成需求评审并产出评审报告与决策记录 | 禁止再启动子 Agent；不自行代表人工确认；只回传结论最小集与出处指针 |
| `spec` | subagent | 调用 `team-change-classify` 判 L1/L2，生成与校验 OpenSpec 工件，执行 `doc-sync` 检查点 | 禁止再启动子 Agent；不写实现代码、不替 review 下结论；只回传结论最小集与工件路径 + sha256 |
| `coder` | subagent | 按指定范围完成页面、组件、交互、业务逻辑、接口与数据实现 | 禁止再启动子 Agent；不超出派单范围；接口/数据契约与已确认 Specs、Design 一致；技术栈读 `openspec/config.yaml` 的 `context` 与 `.ai-standard/local/` |
| `review` | subagent | 独立代码审查，输出 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` | **`edit`（含 write/patch）、`shell`、`subagent` 全部 deny，只读审查**，从权限层落实独立质量审查 |

`model` 不写死，由项目会话继承；前后端技术栈不强制统一。项目可另取文件名新增自定义 Agent，但**不得修改 5 个基线定义**，也不得把 `opencode.jsonc` 的 `default_agent` 改为非 `main`（`check` 会判 FAIL）。

---

## 5. 派单规范（最核心的行为变化）

Main Agent 每次派给 `coder` 的任务必须带两样东西：

1. **本次实现范围**：端 / 模块 / 文件集合，写到可核对的粒度；
2. **Design 中对应的接口契约片段**：路径、方法、参数、请求/响应结构、字段类型与必填、枚举、错误码、库表约束等。

**2.11.0 新增：内容型子 Agent 的派单与回传契约**（§8.4 / §7.1 / §8.2）：

- 派单输入白名单：REQ ID、Confluence URL 与版本、已人工确认的决策指针、实现范围与契约片段、权威工件路径与阶段结论；不带聊天记录整段、上一会话完整输出、未确认决策与无关历史输出。
- `requirement` 的逐轮评审问题由 Main 转呈用户，用户答复作为**增量派单**回传同一子会话；**人工确认关口与 Confluence 人工审核合并归 Main**，子会话不直接与用户交互、不自行代表人工确认。
- 子会话结论以**单次完整文本**作为最后一条回复，只回传结论最小集 + 出处指针（路径 + sha256）+ `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` / `BLOCKED` 口径；不回传 Confluence 正文、评审问答、工件全文与文档差异全文，长报告由 Main 落盘切片读取。
- 空回传标 `BLOCKED`、续接原会话追加一次仅要求输出的请求，仍为空回退独立 Review；Main 不代下结论。

派单粒度：

| 场景 | 做法 |
|---|---|
| L1 轻量变更、明确单端/单模块 | 只起一个 coder 会话 |
| 多个互不相干的范围 | 同一轮连续起多个 coder 实例并行，**建议并发不超过 3 个**（避免 API 限流与成本失控） |
| 范围重叠、共用类型/接口/常量/同一文件 | 不并行，或由 Main 明确收口后再派 |
| 跨范围契约、共享类型、文件冲突 | coder 立即报告 Main，**不自行修改共享内容、不猜测其他实例实现** |

coder 侧两条纪律不变：**不超出 Main 指定的实现范围**（范围外工作报 Main 重新派单）、**只报告本实例范围的结果，不代其他实例下结论**；并行不减少本实例验证与交付要求，也不构成跳过 Review 的理由。

---

## 6. 明确不变的部分（宣讲时重点强调）

- **Main Agent 一律不写实现代码**（保守口径，未放宽原红线）；2.11.0 起也不写 OpenSpec 工件、不整理文档差异；
- **Review Agent 只读独立审查**，权限层强制隔离，实现与 Code Review 分离；
- 调度顺序与流程回退、L1/L2 分级、`team-spec-driven` 定制 Schema 与 4 份工件模板；
- 交付门禁 8 条、REQ ID 关联、Confluence 作为正式需求唯一权威来源；
- 统一结论口径 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`，前置缺失 `BLOCKED`；
- 分级仍在评审与人工确认之后；独立 Review 与 CI 对 L1 照常执行（CI 与 Review 职责独立、可并行）；
- `doc-sync` 按级别：L2 三个检查点、L1 仅交付前一次轻量检查；Review/CI 触发代码修改后重跑受影响验证、Review 与交付前检查；`git-workflow-guard` 提交门禁按 `level` 判定追溯链；L1 快速通道完整口径见 `common/rules/03-change-classification.md` §6；
- 需求经人工确认与分级后，**基于当前分支创建需求分支**，再准备 L2 工件与实施；通过 MR 合入创建时的目标分支，L2 在 MR 合并后执行 Archive；
- **人工确认关口、Confluence「新增章节、人工审核、人工合并」、交付门禁判定与会话收口仍归 Main**；
- 项目级适配只改 `ai-standard.config.json` 与 `.ai-standard/local/`，不得削弱团队强制规则；
- 2.11.0 **不新增** SDD 阶段、工件、门禁或 `check` 项，新装项目仍 16 PASS / 0 FAIL。

---

## 7. 各岗位该怎么做

| 对象 | 变化 | 具体动作 |
|---|---|---|
| 业务开发者 | 几乎无感 | 升级依赖后跑一次 `sync`；提交前仍走 `check` 与 REQ ID 门禁；不再按前端/后端找对应 Agent，改由 Main 按阶段 / 范围派单 |
| 写 Design / Specs 的人 | **要求更高** | 接口契约必须写清到可派单粒度；契约片段是并行派单的前提，含糊契约会直接导致多实例写歪；工件由 `spec` 生成，Main 按路径 + sha256 核验 |
| Main Agent（运行时） | 2.11.0 退为纯编排 | 只管流程顺序、派单、人工确认关口、结论口径、门禁收口、回传收录与会话收口；不亲自读 Confluence 正文、不做评审、不写工件 |
| Requirement Agent | 新角色（2.11.0） | 在子会话内完成需求获取与评审，只回传结论最小集与决策记录指针 |
| Spec Agent | 新角色（2.11.0） | 在子会话内完成分级、工件与 doc-sync 检查点，只回传结论最小集与工件路径 + sha256 |
| Coder Agent | 2.1.0 新角色 | 只在范围内实现；发现共享/冲突立即上报；交付含「接口与数据契约核对结果」 |
| Review Agent | 不变 | 仍只读独立审查，输出三态结论 |
| 项目负责人 / CI | 升级一次 | 见第 8 节；`check` 输出由「3 个定义就绪（main / coder / review）」变为「5 个定义就绪（main / coder / requirement / review / spec）」 |

`tasks.md` 模板随 2.1.0 口径调整：由「契约 / 后端 / 前端 / 验收四轨」改为「契约 / 实现（按派单范围，可多轨）/ 验收三轨」，新增一条「核对本范围与其他范围的共享类型、接口契约与文件边界，冲突交 Main Agent 收口」；2.11.0 不改该模板。

---

## 8. 落地与升级状态

- **配套版本**：`@team/ai-dev-standard@2.13.0`（79 文件；含本说明、工具结果纪律与会话交接纪律宣贯文档，以及独立分发的 Optimization 诊断能力与 Context Management V1.0）；基线 29 文件 + 10 个外部文件；`npm test` 26/26 通过。
- **升级命令**：`npm install -D @team/ai-dev-standard@2.13.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。
- **规范加载方式**：项目根 `AGENTS.md` 的托管区块只保留红线摘要，业务内容写在区块外；完整正文在 `.ai-standard/agents-rules.md`，由 `opencode.jsonc` 的 `instructions` 自动加载（OpenCode 不解析 AGENTS.md 内的文件引用），`check` 校验注册，缺失判 FAIL。
- **自动迁移**：`sync` 会自动删除哈希未变的旧基线文件、补装 `requirement.md` / `spec.md`，同步 `ai-standard.config.json` 的 `version` 与 `opencode.agents`，更新 `AGENTS.md` 托管区块；2.1.0 时实测 2.0.4 → 2.1.0 全流程通过，2.11.0 与 2.12.0 沿用同一 `externalAdded` 机制，均不新增基线落盘文件（`.ai-standard/` 内）。
- **人工介入场景**：项目若私自改过基线 Agent 定义，`sync` 会按既有逻辑拒绝执行，需人工 `git checkout` 还原或加 `--force` 用包内基线覆盖。
- **验证方式**：`npx ai-dev-standard check` 应显示「OpenCode Agents：5 个定义就绪（main / coder / requirement / review / spec）」，`INSTALLED.json` 的 `externalFiles` 为 10 项，`check` 仍 16 PASS / 0 FAIL。

---

## 9. 常见误解与标准答复（FAQ）

| 疑问 | 标准答复 |
|---|---|
| 「是不是砍掉了质量环节？」 | 没有。2.1.0 合并的是两份高度重叠的**实现角色 prompt**，2.11.0 拆的是 Main 的内容型职能；独立 Review、CI、门禁、REQ ID、Confluence 权威全部原样保留，且增加了契约片段派单、跨范围冲突收口与回传契约三条硬要求。 |
| 「那前后端技术栈差异谁管？」 | 仍由项目管，写在 `openspec/config.yaml` 的 `context` 与 `.ai-standard/local/`，coder 按项目实际技术栈执行，不强制统一。变的只是"差异不再由角色文件名承载"。 |
| 「Main 能不能顺手改个小配置？」 | 不能，保守口径下 Main 一律不写实现代码，2.11.0 起也不写 OpenSpec 工件与文档差异，所有实现都派给 coder。 |
| 「2.11.0 是不是又按技术栈拆分了？」 | 不是。新增的 `requirement` / `spec` 按**阶段**划分且职责不重叠；实现仍只有一个 `coder`，按变更范围派单。 |
| 「拆成 5 个，token 一定会减少吗？」 | 大概率减少，但**不承诺幅度**，且实现不当（子会话逐源重扫、长报告回灌 Main）可能持平或反增。收益来自缩短 Main 会话步数与重置前缀，须下一轮同口径用量数据对照三个基线指标验证。 |
| 「并发是不是越多越快？」 | 建议 ≤ 3。每个实例是独立上下文 + 独立 token 消耗，还撞同一个 provider，过多会触发限流与成本失控；且范围有重叠时并行反而制造冲突。 |
| 「多个 coder 会不会互相踩文件？」 | 靠派单避免：范围互不相干才并行；coder 自身禁止再起子 Agent、不超出范围、发现共用类型/接口/同一文件立即报 Main 收口，不自行修改共享内容。 |
| 「共享类型、BFF、API route 归谁？」 | 由 Main 派单时划范围，不再由前端/后端角色名决定。范围外的必要工作报告 Main 重新派单。 |
| 「项目能不能自定义 Agent？」 | 可以，另取文件名放入 `.opencode/agents/`，不纳入基线 extra 校验；但不得修改 5 个基线定义或改 `default_agent`。 |
| 「规范条文改了吗？」 | **V1.2 §6.1 正式条文修订仍是待办**；2.1.0 与 2.11.0 先落地了包内实现，本说明是条文定稿前的统一宣贯口径。 |

---

## 10. 待办与宣贯检查清单

- [ ] **V1.2 §6.1 正式条文修订**：采用第 2.1 节建议稿，把「按技术栈分工」改为「按变更范围派单」，四角色改为五角色并写明 Main 只保留流程运转。
- [ ] 同步《团队 AI 研发规范 V1.2》中其它涉及四角色、前后端分工的章节与图示。
- [ ] 团队培训材料、入职文档、宣讲 PPT 中的旧角色名与四轨 tasks 表述替换。
- [ ] 各业务项目完成 2.13.0 升级并确认 `check` 为 16 PASS / 0 FAIL、`externalFiles` 为 10 项。
- [ ] 收集并行派单的实际反馈，复核「建议并发 ≤ 3」是否需要调整。
- [ ] 下一轮 REQ 完成后按同口径用量数据复核拆分收益（不承诺幅度）。

> 口径统一原则：**对外只说"五角色、按阶段拆分内容型职能、Main 只做编排、两条红线不变"**，技术实现细节（OpenCode 运行时机制、哈希清单、externalFiles 数量）不进培训主叙事，需要时引用 `README.md` §4.1 与 `CHANGELOG.md` 2.1.0 / 2.11.0 条目。
