# V1.2 §6.1 修订 · 团队培训口径说明

> **配套版本**：`@team/ai-dev-standard@2.10.0`（本说明随包分发于 `docs/`）
> **适用范围**：团队 AI 研发规范 V1.2 §6.1「Agent 职责」的修订宣贯，以及业务项目从 2.0.4 升级到 2.1.0 及以上后的行为对齐
> **文档性质**：宣讲与答疑的统一口径，不是规范条文本身。**V1.2 §6.1 正式条文修订仍为待办**，本说明用于在新条文定稿前统一团队说法与执行方式。

---

## 1. 30 秒口径（对外统一说法）

> 「§6.1 的四个 Agent 合并成三个：前端 Agent 和后端 Agent 合成一个**实现 Agent（coder）**。分工维度从**按技术栈**（前端/后端）改成**按变更范围**（端 / 模块 / 文件集合），由主 Agent 派单时明确给出范围并附带接口契约。主 Agent 仍然不写实现代码，独立 Review Agent 仍然只读隔离——这两条红线没有动。」

**不要这么说**：
- ❌「AI 能力变强了，所以少要两个 Agent」→ 会让人误以为在削弱质量约束。
- ❌「以后不分前后端了」→ 技术栈差异仍然存在，只是不再作为角色边界。
- ❌「一个 Agent 干所有活」→ 实际是 Main 按范围派单，可同时起多个 coder 实例。

---

## 2. 条文修订前后对照

### 2.1 §6.1 建议修订稿（供规范定稿时采用）

**旧条文（V1.2 §6.1）**：采用主 Agent 与专业 Agent 协作模式，定义 Main / Frontend / Backend / Review 四个 Agent，按前端、后端技术栈分配开发任务，前后端 Agent 根据项目实际技术栈执行，不强制统一前后端技术。

**新条文（建议稿）**：

> 采用主 Agent 与专业 Agent 协作模式，定义 **Main Agent（主 Agent）、Coder Agent（实现 Agent）、Review Agent（独立审查 Agent）** 三个 Agent。
>
> - **Main Agent**：理解需求、调度 Skill 与 Agent、按变更范围派单、控制研发流程与交付门禁；自身不写实现代码。
> - **Coder Agent**：按 Main Agent 指定的实现范围完成页面、组件、交互、业务逻辑、接口与数据实现；不自行决定业务规则、不擅改接口契约、不超出派单范围。
> - **Review Agent**：独立代码审查；不沿用开发 Agent 对自身实现的判断。
>
> 派单时 Main Agent 须显式给定本次**实现范围（端 / 模块 / 文件集合）**并附带 Design 中对应的**接口契约片段**。L1 或明确单端、单模块改动只起一个 Coder 会话；互不相干的范围可并行派单，建议并发不超过 3 个；跨范围的契约、共享类型与文件冲突由 Main Agent 收口。
>
> Coder Agent 根据项目实际技术栈执行，技术栈适配信息写入 `.ai-standard/local/` 与 `openspec/config.yaml` 的 `context`，不强制要求所有项目使用相同的前后端技术。**实现与 Code Review 必须分离**，Review Agent 由权限层保证只读独立审查。

### 2.2 对照表

| 维度 | 修订前（≤ 2.0.4） | 修订后（2.1.0 起） |
|---|---|---|
| 角色数 | 4：main / frontend / backend / review | 3：main / coder / review |
| 分工维度 | 按技术栈（前端 / 后端） | 按变更范围（端 / 模块 / 文件集合） |
| 实现职责载体 | 两份角色 prompt，各自写一套红线 | 一份 `coder.md`，端侧差异由派单范围表达 |
| 派单信息 | 隐含在角色名里 | 显式：范围 + Design 接口契约片段 |
| 并行方式 | 固定两条轨（前端 + 后端） | 按范围起 N 个实例，建议 ≤ 3 |
| 边界冲突处理 | 靠角色名划界，易扯皮 | 由 Main 收口，coder 发现冲突即上报 |
| 主 Agent 白名单 | frontend / backend / review | coder / review |
| externalFiles | 9（4 Agent + 5 Schema） | 8（3 Agent + 5 Schema） |
| 不变 | — | Main 不写实现、review 只读隔离、全部交付门禁 |

---

## 3. 为什么改：宣讲用的理由链

按这个顺序讲，避免被理解成"拍脑袋精简"：

1. **两份实现 Agent 的 prompt 高度重叠**。前端/后端两份定义里，「按 Specs/Design 实现、不改业务规则、不擅改契约、控制修改范围、做验证、交报告」几乎逐条相同，差异只在职责描述和 backend 多引用一份 `04-doc-sync.md`。角色拆分带来的边际约束有限。
2. **契约一致性靠 Design/Specs，不靠角色拆分**。真正防止接口写歪的是 Design 把契约定清楚 + 公共红线，不是"有两个 Agent"。契约不清时两个 Agent 照样各写各的；契约清楚时一个 Agent 也能写对。所以新口径把「派单必须附带 Design 接口契约片段」写成硬要求。
3. **现代项目边界越来越模糊**。全栈同仓（API routes / server 层 / BFF）、共享类型包、monorepo 里，"API route 算前端还是后端""共享类型谁改"经常扯皮；纯后端服务、纯前端应用、数据脚本类项目里另一个角色完全闲置。
4. **按范围派单比按栈派单更灵活，且有实测支撑**。OpenCode CLI v2.5.1 实测同一 subagent 可起多个并行后台会话（2 / 3 实例，启动差 0–1 秒、执行区间重叠 8 秒）；父 Agent 的 `subagent` 白名单按 agent ID 放行、不限实例数，子 Agent 自身 `subagent: * deny` 不影响父级启动多个实例。因此并行能力不退化，反而能按模块/范围起 N 个 coder，不再被两条轨锁死。
5. **消除调度税的一部分**。L1 或单端改动不再被"按技术栈分配"暗示成双端派单，只起一个 coder 会话即可。

> 口径要点：这是**分工维度的调整**，不是削减质量环节。所有门禁、REQ ID 追溯、Confluence 权威、独立审查原则全部保留。

---

## 4. 三角色定义与权限（与基线一致）

| Agent | mode | 职责 | 权限要点 |
|---|---|---|---|
| `main` | primary | 理解需求、调度 Skill 与子 Agent、按变更范围派单、控制流程与交付门禁 | `subagent` 先 deny 全部，再只放行 `coder` / `review`；**自身不写实现代码** |
| `coder` | subagent | 按指定范围完成页面、组件、交互、业务逻辑、接口与数据实现 | 禁止再启动子 Agent；不超出派单范围；接口/数据契约与已确认 Specs、Design 一致；技术栈读 `openspec/config.yaml` 的 `context` 与 `.ai-standard/local/` |
| `review` | subagent | 独立代码审查，输出 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW` | **`edit`（含 write/patch）、`shell`、`subagent` 全部 deny，只读审查**，从权限层落实独立质量审查 |

`model` 不写死，由项目会话继承；前后端技术栈不强制统一。项目可另取文件名新增自定义 Agent，但**不得修改 3 个基线定义**，也不得把 `opencode.jsonc` 的 `default_agent` 改为非 `main`（`check` 会判 FAIL）。

---

## 5. 派单规范（最核心的行为变化）

Main Agent 每次派给 `coder` 的任务必须带两样东西：

1. **本次实现范围**：端 / 模块 / 文件集合，写到可核对的粒度；
2. **Design 中对应的接口契约片段**：路径、方法、参数、请求/响应结构、字段类型与必填、枚举、错误码、库表约束等。

派单粒度：

| 场景 | 做法 |
|---|---|
| L1 轻量变更、明确单端/单模块 | 只起一个 coder 会话 |
| 多个互不相干的范围 | 同一轮连续起多个 coder 实例并行，**建议并发不超过 3 个**（避免 API 限流与成本失控） |
| 范围重叠、共用类型/接口/常量/同一文件 | 不并行，或由 Main 明确收口后再派 |
| 跨范围契约、共享类型、文件冲突 | coder 立即报告 Main，**不自行修改共享内容、不猜测其他实例实现** |

coder 侧新增两条纪律：**不超出 Main 指定的实现范围**（范围外工作报 Main 重新派单）、**只报告本实例范围的结果，不代其他实例下结论**；并行不减少本实例验证与交付要求，也不构成跳过 Review 的理由。

---

## 6. 明确不变的部分（宣讲时重点强调）

- **Main Agent 一律不写实现代码**（保守口径，未放宽原红线）；
- **Review Agent 只读独立审查**，权限层强制隔离，实现与 Code Review 分离；
- 调度顺序与流程回退、L1/L2 分级、`team-spec-driven` 定制 Schema 与 4 份工件模板；
- 交付门禁 8 条、REQ ID 关联、Confluence 作为正式需求唯一权威来源；
- 统一结论口径 `PASS` / `FAIL` / `NEEDS_HUMAN_REVIEW`，前置缺失 `BLOCKED`；
- 分级仍在评审与人工确认之后；独立 Review 与 CI 对 L1 照常执行（CI 与 Review 职责独立、可并行）；
- `doc-sync` 按级别：L2 三个检查点、L1 仅交付前一次轻量检查；`git-workflow-guard` 提交门禁按 `level` 判定追溯链；L1 快速通道完整口径见 `common/rules/03-change-classification.md` §6；
- 项目级适配只改 `ai-standard.config.json` 与 `.ai-standard/local/`，不得削弱团队强制规则。

---

## 7. 各岗位该怎么做

| 对象 | 变化 | 具体动作 |
|---|---|---|
| 业务开发者 | 几乎无感 | 升级依赖后跑一次 `sync`；提交前仍走 `check` 与 REQ ID 门禁；不再按前端/后端找对应 Agent，改由 Main 按范围派单 |
| 写 Design / Specs 的人 | **要求更高** | 接口契约必须写清到可派单粒度；契约片段是并行派单的前提，含糊契约会直接导致多实例写歪 |
| Main Agent（运行时） | 派单方式改变 | 显式给范围 + 契约片段；按变更规模决定单实例或多实例；跨范围冲突自己收口 |
| Coder Agent | 新角色 | 只在范围内实现；发现共享/冲突立即上报；交付含「接口与数据契约核对结果」 |
| Review Agent | 不变 | 仍只读独立审查，输出三态结论 |
| 项目负责人 / CI | 升级一次 | 见第 8 节；`check` 输出从「4 个定义就绪」变为「3 个定义就绪（main / coder / review）」 |

`tasks.md` 模板随口径调整：由「契约 / 后端 / 前端 / 验收四轨」改为「契约 / 实现（按派单范围，可多轨）/ 验收三轨」，新增一条「核对本范围与其他范围的共享类型、接口契约与文件边界，冲突交 Main Agent 收口」。

---

## 8. 落地与升级状态

- **配套版本**：`@team/ai-dev-standard@2.10.0`（76 文件；含本说明、工具结果纪律与会话交接纪律宣贯文档，以及独立分发的 Optimization 诊断能力与 Context Management V1.0）；基线 29 文件 + 8 个外部文件不变；`npm test` 23/23 通过。
- **升级命令**：`npm install -D @team/ai-dev-standard@2.10.0 && npx ai-dev-standard sync && npx ai-dev-standard check`。
- **规范加载方式**：项目根 `AGENTS.md` 的托管区块只保留红线摘要，业务内容写在区块外；完整正文在 `.ai-standard/agents-rules.md`，由 `opencode.jsonc` 的 `instructions` 自动加载（OpenCode 不解析 AGENTS.md 内的文件引用），`check` 校验注册，缺失判 FAIL。
- **自动迁移**：`sync` 会自动删除哈希未变的 `frontend.md` / `backend.md`、补装 `coder.md`，同步 `ai-standard.config.json` 的 `version` 与 `opencode.agents`，更新 `AGENTS.md` 托管区块；实测 2.0.4 → 2.1.0 全流程通过。
- **人工介入场景**：项目若私自改过 `frontend.md` / `backend.md`，`sync` 会按既有逻辑拒绝执行，需人工 `git checkout` 还原或加 `--force` 用包内基线覆盖。
- **验证方式**：`npx ai-dev-standard check` 应显示「OpenCode Agents：3 个定义就绪（main / coder / review）」，`INSTALLED.json` 的 `externalFiles` 为 8 项。

---

## 9. 常见误解与标准答复（FAQ）

| 疑问 | 标准答复 |
|---|---|
| 「是不是砍掉了质量环节？」 | 没有。合并的是两份高度重叠的**实现角色 prompt**，独立 Review、CI、门禁、REQ ID、Confluence 权威全部原样保留，且新增了契约片段派单和跨范围冲突收口两条硬要求。 |
| 「那前后端技术栈差异谁管？」 | 仍由项目管，写在 `openspec/config.yaml` 的 `context` 与 `.ai-standard/local/`，coder 按项目实际技术栈执行，不强制统一。变的只是"差异不再由角色文件名承载"。 |
| 「Main 能不能顺手改个小配置？」 | 不能，保守口径下 Main 一律不写实现代码，所有实现都派给 coder。 |
| 「并发是不是越多越快？」 | 建议 ≤ 3。每个实例是独立上下文 + 独立 token 消耗，还撞同一个 provider，过多会触发限流与成本失控；且范围有重叠时并行反而制造冲突。 |
| 「多个 coder 会不会互相踩文件？」 | 靠派单避免：范围互不相干才并行；coder 自身禁止再起子 Agent、不超出范围、发现共用类型/接口/同一文件立即报 Main 收口，不自行修改共享内容。 |
| 「共享类型、BFF、API route 归谁？」 | 由 Main 派单时划范围，不再由前端/后端角色名决定。范围外的必要工作报告 Main 重新派单。 |
| 「项目能不能自定义 Agent？」 | 可以，另取文件名放入 `.opencode/agents/`，不纳入基线 extra 校验；但不得修改 3 个基线定义或改 `default_agent`。 |
| 「规范条文改了吗？」 | **V1.2 §6.1 正式条文修订仍是待办**；2.1.0 先落地了包内实现，本说明是条文定稿前的统一宣贯口径。 |

---

## 10. 待办与宣贯检查清单

- [ ] **V1.2 §6.1 正式条文修订**：采用第 2.1 节建议稿，把「按技术栈分工」改为「按变更范围派单」，四角色改为三角色。
- [ ] 同步《团队 AI 研发规范 V1.2》中其它涉及四角色、前后端分工的章节与图示。
- [ ] 团队培训材料、入职文档、宣讲 PPT 中的旧角色名与四轨 tasks 表述替换。
- [ ] 各业务项目完成 2.10.0 升级并确认 `check` 为 16 PASS / 0 FAIL。
- [ ] 收集并行派单的实际反馈，复核「建议并发 ≤ 3」是否需要调整。

> 口径统一原则：**对外只说"三角色、按范围派单、两条红线不变"**，技术实现细节（OpenCode 运行时机制、哈希清单、externalFiles 数量）不进培训主叙事，需要时引用 `README.md` §4.1 与 `CHANGELOG.md` 2.1.0 条目。
