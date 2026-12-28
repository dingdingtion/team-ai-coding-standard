# Token 消耗分析方法

> 本文件是 `team-optimization` Skill 的方法依据之一。只描述**怎么取数、怎么算、怎么标注**，不产生规范修改动作。

## 1. 目的与适用范围

分析 OpenCode 开发过程中的 Token 使用情况，产出可追溯的统计事实与估算数据，供 `context-audit.md` 做来源归因，最终服务于：

- 找出 Token 消耗最高的 Agent；
- 找出 Token 消耗异常的 Session；
- 判断 Cache 使用情况；
- 识别可能存在的重复调用和重复输入。

**不负责**：判定某段上下文是否必要（属 `context-audit.md`）、生成规范修改建议（属报告）、执行修改（禁止）。

## 2. 数据源与只读原则

| 层级 | 数据源 | 能给出什么 | 边界 |
|---|---|---|---|
| L1 | `~/.local/share/opencode/opencode.db` 的 `session_v2` / `session_message` / `session_part` | **逐步骤原始 token**、会话归属、工具调用与结果、时间 | 唯一可靠的真实统计来源 |
| L2 | Usage Lens 等既有分析能力产出的报告 | 聚合视图（总量 / 步数 / 会话分布 / 工具重读排名 / 固定前缀） | 含估算成分，需与 L1 交叉核对 |
| L3 | `~/.local/share/opencode/log/opencode.log` | 进程生命周期、MCP 连接、错误与告警 | key=value 日志，**不含逐步骤工具明细**，不能用于 Token 统计 |

**只读原则**：一律以只读方式访问，禁止写入、清理或改写本地会话库与日志。

```bash
DB="$HOME/.local/share/opencode/opencode.db"
sqlite3 "file:$DB?mode=ro" ".schema session_v2"      # 先探查本地实际 schema，字段名以本机为准
sqlite3 "file:$DB?mode=ro" ".schema session_part"
```

> 不同 OpenCode 版本的列名与 token 字段结构可能变化；**先 `.schema` 再写查询**，不得凭记忆硬编字段名。无法定位 token 字段时，标记「真实统计不可用」，退到 L2 估算并注明。

## 3. 指标定义与可用性

| 指标 | 说明 | 不可用时的处理 |
|---|---|---|
| Input Token | 未命中缓存的输入 | 标 `N/A` + 原因 |
| Output Token | 模型输出 | 标 `N/A` + 原因 |
| Cache Read Token | 命中缓存的前缀重读 | 标 `N/A` + 原因 |
| Cache Write Token | 写入缓存 | 标 `N/A` + 原因 |
| Reasoning Token | 思考 token | **数据可用时才给**，否则标 `N/A`，不得用总量倒推 |
| Agent 消耗分布 | main / requirement / spec / coder / review 等会话归属 | 无法关联 Agent 时标「数据缺失」 |
| Model 消耗分布 | 按模型聚合 | 模型字段缺失时标「数据缺失」 |
| Session 消耗排行 | 按会话聚合 | — |
| 各阶段消耗分布 | Proposal / Specs / Tasks / Verify / Archive 等 | **数据可用时才给**；无法准确关联 REQ、Agent 与 SDD 阶段时明确标记数据缺失，**不允许推测** |

**估算数据统一标注格式**：`~<数值>（估算：<方法>，偏差 <范围>）`。真实统计不加 `~`。

## 4. 采集步骤

### Step 1 · 确定范围并锁定会话

按 Skill 输入 `scope` 取会话集合：

- `session`：按 `sessionId` 精确取 1 个会话；
- `req`：按 REQ ID 在会话元数据 / 工件引用中检索关联会话（通常 main + 若干子会话）；**关联不上就标记数据缺失，不扩大检索口径去猜**；
- `time-range`：按时间字段取区间内全部会话。

记录每个会话的：Session ID、所属 Agent、模型、起止时间、步数、父会话/子会话关系。

### Step 2 · 采集逐步骤原始 token（真实统计）

按会话、按步骤顺序读出 Input / Output / Cache Read / Cache Write / Reasoning，并保留：

- 步序号与时间戳；
- 该步的工具名与工具结果长度（字符 / 行数）；
- 该步的累计前缀长度（可由 cache + input 推得）。

产出「逐步骤 token 表」，作为后续所有分析的**唯一事实底座**。Usage Lens 报告只用于交叉核对，不得覆盖原始值。

### Step 3 · 汇总与分布

按四个维度聚合：总消耗、Agent 分布、Model 分布、Session 排行；给出各自占比与步数。

### Step 4 · 前缀与缓存分析

用「前缀乘积模型」描述消耗结构：

```text
总消耗 ≈ Σ（第 i 步前缀长度 × 是否命中缓存的单价系数）
       ≈ 平均前缀 × 步数（粗粒度口径）
```

必须同时给出：首步前缀、末步前缀、均值前缀、前缀增长曲线、cache 命中率（`cache / (cache+input+output+reasoning)`）、单步峰值。

**Cache 判定纪律**：

- cache 命中率高**不等于**「省了这么多」，也不等于「浪费了这么多」；它是前缀被逐字重放的次数体现。
- 正常现象：首步 cache 低、随后快速爬升到 90%+ 并稳定（prompt caching 逐字前缀匹配）。
- 异常信号：**首步即 99%**、**连续多步 cache 归零**、**cache 高但总 token 仍飙升**、单步峰值远超均值。
- **不把 Cache Read 直接认定为浪费**；是否浪费由 `context-audit.md` 结合上下文内容判断。

### Step 5 · 估算（仅在真实统计不可用时）

复用既有 Usage Lens 口径，不重复开发统计能力：

```text
工具结果 token（估算） ≈ 工具 part 输出字符数 / 4
重读成本（估算）       ≈ 该 token × 会话剩余步数的折算系数（长会话实测约 33.3，需按本次步数重算）
```

估算必须写明：换算系数、折算步数、与 L1 的已知偏差（实测 L2 常较 L1 偏高 2–3%）。**估算不得与真实统计混列在同一列**，报告中分栏或加 `~` 前缀。

### Step 6 · 异常与重复信号扫描

只做**信号识别**，不做结论定性：

1. 相同 `(path, offset, limit)` 的重复读取；
2. 同会话内内容一字不差的重复；
3. 同会话内行级重叠（同文件不同区间 / 大 diff 反复切片）；
4. 跨会话重复读取（须单列，**不与同前缀重复累积混算**）；
5. 同一内容跨工具重复出现（read 内容又在 shell / skill 输出里出现）；
6. 单次工具结果超长（对照团队 `tool_output` 上限与 §7.4 边界）；
7. 工具目录发现 / 检索调用次数与所获有效内容之比；
8. 会话尾部在已膨胀前缀上继续追加步骤。

信号必须以「步号 + 文件路径/工具名 + 字符数」形式留证据，交给 `context-audit.md` 判断必要性与重复性质。

## 5. 交给 context-audit 的中间产物

```yaml
scope: session | req | time-range
dataSource:
  primary: "opencode.db (只读)"
  crossCheck: "usage-lens 报告"
  unavailable: []          # 明确标记不可用的指标
sessionIds: []
totals:
  input: 0
  output: 0
  cacheRead: 0
  cacheWrite: 0
  reasoning: 0 | null
byAgent: {}
byModel: {}
bySession: {}
byStage: {} | null         # 无法关联阶段时为 null
prefix:
  first: 0
  last: 0
  mean: 0
  peakStep: null
  cacheHitRate: 0.0
estimates: []              # 每项含 method / deviation
signals: []                # 每项含 step / tool / path / chars / evidence
```

## 6. 纪律与禁止事项

- 不修改会话库、日志、Usage Lens 配置与任何团队规范文件。
- 不把估算值写成统计事实，不用估算补齐缺失字段。
- 不因「cache 占比高」直接下浪费结论，不因「内容重复」直接下浪费结论。
- 不按 REQ / Agent / SDD 阶段做推测性归属；关联不上就标数据缺失。
- 不新增统计脚本或服务（复用 L1 查询与 L2 既有报告即可）。
