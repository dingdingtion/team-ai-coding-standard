<!-- 团队扩展模板：基于原生 spec-driven spec delta 骨架，保留 ## Purpose / ## ADDED Requirements / ### Requirement: / #### Scenario: + WHEN/THEN；
     团队追溯信息放在 ## Purpose 段内（首个 ## 之前不要放文本，否则 openspec validate --strict 会告警失败）。
     场景按正常 / 异常 / 边界三类覆盖，GIVEN 为可选前置步，WHEN/GIVEN 为触发步，THEN 为结果步。 -->
# Spec Delta

## Purpose

<!-- 仅新增能力需要：1-2 句、50 字符以上说明该能力的用途；已有能力的 delta 请删除本段标题。 -->
- **关联 REQ ID**：<!-- 同步 proposal.md -->
- **关联 Design 章节**：<!-- 对应的库表、接口契约或状态流转编号（如 §3 / §4）；无则写「无」 -->

## ADDED Requirements

### Requirement: <!-- 规则名称 -->
<!-- 用 SHALL / MUST 描述清晰无歧义的业务规则，严禁凭空捏造；必须可追溯到 Confluence 正式需求或已确认决策。
     状态与约束说明（合法状态流转、业务约束）写在此处；描述请控制在 500 字符以内，一项需求只描述一个行为。 -->

#### Scenario: 正常核心路径 - <!-- 场景名称 -->
- **GIVEN** <!-- 前置条件与初始状态 -->
- **WHEN** <!-- 触发动作或接口调用 -->
- **THEN** <!-- 预期行为、状态变化或返回结果 -->

#### Scenario: 异常路径 - <!-- 参数非法 / 状态冲突 / 权限不足 / 依赖失败 -->
- **GIVEN** <!-- 异常触发前提 -->
- **WHEN** <!-- 触发动作 -->
- **THEN** <!-- 预期拦截、错误码或回滚表现 -->

#### Scenario: 边界路径 - <!-- 空列表 / 极值 / 并发重复提交 -->
- **GIVEN** <!-- 边界条件 -->
- **WHEN** <!-- 触发动作 -->
- **THEN** <!-- 预期空数组 []、限流/幂等或空态表现 -->

<!-- 变更已有能力时改用 ## MODIFIED / REMOVED / RENAMED Requirements：
     MODIFIED 必须包含完整更新内容；REMOVED 必须包含 **Reason** 与 **Migration**；
     RENAMED 使用 FROM:/TO: 格式。每项 Requirement 至少一个 #### Scenario:（恰好 4 个 #）。 -->
