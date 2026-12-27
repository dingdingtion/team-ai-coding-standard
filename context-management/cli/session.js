'use strict';

/**
 * Session 管理策略与执行计划（Context Management V1.0）。
 *
 * 默认 New Session 为主、Compaction 兜底：
 *  - new-session：ctx.session.create + instructions.entry.put 注入最小集；不设 parentID、不 fork、不 import transcript；
 *  - compaction：仅在阶段内长会话需继续或平台已触发压缩时兜底，
 *    通过 ctx.session.hook("compaction") 的 event.result 提供确定性摘要，跳过模型压缩。
 *
 * 本模块只产出计划（纯数据），由 OpenCode 插件负责调用 ctx.* 执行，
 * 便于 CLI 复现与单元测试，也保证未启用插件时对运行时零影响。
 */
const handoff = require('./handoff');

const DEFAULT_STRATEGY = 'new-session';
const HANDOFF_KEY = 'team/stage-handoff';

/**
 * @param {object} input { defaultStrategy, allowStageCompaction, compactionSignal, explicit }
 * @returns {object} { strategy, reason }
 */
function decideStrategy(input) {
  const opts = input || {};
  if (opts.explicit === 'new-session' || opts.explicit === 'compaction') {
    return { strategy: opts.explicit, reason: '显式指定策略' };
  }
  if (opts.compactionSignal === true) {
    return { strategy: 'compaction', reason: 'Compaction 兜底：平台已触发压缩或阶段内长会话需继续' };
  }
  if (opts.allowStageCompaction === true && opts.withinStageLongSession === true) {
    return { strategy: 'compaction', reason: 'Compaction 兜底：阶段内长会话且项目允许阶段内压缩' };
  }
  if (opts.defaultStrategy && opts.defaultStrategy !== DEFAULT_STRATEGY) {
    return { strategy: opts.defaultStrategy, reason: '项目配置覆盖默认策略' };
  }
  return { strategy: DEFAULT_STRATEGY, reason: '默认策略：阶段完成即开新会话，只注入交接最小集' };
}

/** 新会话执行计划：不复制历史、不继承父会话结论 */
function newSessionPlan(input) {
  const text = input.handoffText;
  const check = handoff.validateHandoff(text);
  if (check.conclusion !== 'PASS') {
    return { conclusion: 'BLOCKED', issues: check.issues, reason: 'Handoff 校验未通过，禁止开新会话' };
  }
  const injection = handoff.minimalInjection(text);
  const next = handoff.parseField(text, '下一阶段入口');
  const plan = {
    conclusion: 'PASS',
    strategy: 'new-session',
    create: {
      title: input.title || ('[' + (handoff.parseField(text, 'reqId') || 'REQ') + '] ' + (handoff.parseField(text, 'toStage') || 'stage') + ' 阶段交接'),
      agent: 'main',
      metadata: {
        'team/context-management': '1.0',
        reqId: handoff.parseField(text, 'reqId'),
        changeId: handoff.parseField(text, 'changeId'),
        stage: handoff.parseField(text, 'stage'),
        handoffHash: handoff.parseField(text, 'handoffHash')
      }
    },
    instructions: [{ sessionKey: HANDOFF_KEY, value: injection }],
    prompt: next && next !== 'N/A' ? { text: next } : null,
    forbidden: ['parentID', 'fork', 'import transcript', '整段历史输出']
  };
  return plan;
}

/** Compaction 兜底执行计划：确定性摘要，不经模型改写业务规则 */
function compactionPlan(input) {
  const text = input.handoffText;
  const check = handoff.validateHandoff(text);
  if (check.conclusion !== 'PASS') {
    return { conclusion: 'BLOCKED', issues: check.issues, reason: 'Handoff 校验未通过，禁止压缩' };
  }
  const anchor = [
    '<context key="team/immutable-rules">',
    '已确认业务规则为 IMMUTABLE 只读引用区，压缩/摘要不得改写、归纳、合并或删除。',
    '规则锚哈希：' + handoff.parseField(text, 'ruleAnchorHash'),
    '权威出处：' + handoff.parseField(text, 'confluenceUrl') + ' @ ' + handoff.parseField(text, 'confluenceVersion'),
    '</context>'
  ].join('\n');
  return {
    conclusion: 'PASS',
    strategy: 'compaction',
    systemAnchor: anchor,
    result: { summary: handoff.deterministicSummary(text) },
    compact: { delivery: 'steer' },
    note: 'event.system.push({ type: "text", text: systemAnchor }) 后设 event.result = result 跳过模型压缩'
  };
}

/**
 * 平台自行压缩后的摘要一致性校验（用于 session.compaction.ended 的 data.text）。
 * 规则锚逐条包含 + 追溯锚字段齐全才 PASS，否则 BLOCKED 并回退独立 New Session。
 */
function validateCompactionSummary(summaryText, handoffText) {
  const issues = [];
  const rules = handoff.parseRules(handoffText);
  for (const r of rules) {
    if (r.ruleId === 'N/A' || r.source === 'N/A') continue;
    if (!summaryText.includes(r.ruleId) || !summaryText.includes(r.version)) {
      issues.push('压缩摘要缺少规则锚：' + r.ruleId + '@' + r.version);
    }
  }
  for (const key of ['reqId', 'confluenceUrl', 'confluenceVersion']) {
    const value = handoff.parseField(handoffText, key);
    if (value && value !== 'N/A' && !summaryText.includes(value)) issues.push('压缩摘要缺少追溯锚：' + key);
  }
  return { conclusion: issues.length ? 'BLOCKED' : 'PASS', issues };
}

module.exports = {
  DEFAULT_STRATEGY, HANDOFF_KEY, decideStrategy, newSessionPlan, compactionPlan, validateCompactionSummary
};
