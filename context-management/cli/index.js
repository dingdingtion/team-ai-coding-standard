'use strict';

/** Context Management V1.0 编程式入口（CJS；插件侧用 createRequire 引入）。 */
const stageStatus = require('./stage-status');
const trace = require('./trace');
const handoff = require('./handoff');
const persist = require('./persist');
const session = require('./session');

const NEXT_ARTIFACT = { proposal: 'specs', specs: 'design', design: 'tasks', tasks: 'apply', apply: 'verification' };

function nextEntryFor(stage, changeId) {
  if (stage === 'requirement') {
    return '人工确认评审结论后派单 spec Agent（team-change-classify → openspec new change → proposal）';
  }
  const next = NEXT_ARTIFACT[stage];
  if (!next) return 'N/A';
  if (stage === 'tasks') return 'openspec instructions apply --change "' + changeId + '" --json';
  return 'openspec instructions ' + next + ' --change "' + changeId + '" --json';
}

/**
 * 阶段完成事件的高层编排：权威判定 → Handoff → 持久化 → 策略计划。
 * 不直接调用 OpenCode API；插件拿到 plan 后自行执行 ctx.session.*。
 */
function runStageCompletion(input) {
  const projectRoot = require('path').resolve(input.projectRoot || process.cwd());
  // 追溯锚默认从权威工件现场解析；仅当四项全部显式给出时才跳过解析（人工复现/脚本覆盖）
  const explicit = Boolean(input.reqId && input.changeId && input.confluenceUrl && input.confluenceVersion);
  let resolved = null;
  if (!explicit) {
    resolved = trace.resolveTrace({
      projectRoot,
      options: {
        reqId: input.reqId, changeId: input.changeId,
        confluenceUrl: input.confluenceUrl, confluenceVersion: input.confluenceVersion,
        decisionSection: input.decisionSection, level: input.level, evidenceFile: input.evidenceFile
      }
    });
    if (resolved.conclusion !== 'PASS') {
      return { conclusion: 'BLOCKED', trace: resolved, reason: '追溯锚解析失败：' + resolved.reasons.join('；') };
    }
  }
  const reqId = explicit ? input.reqId : resolved.reqId;
  const changeId = explicit ? input.changeId : resolved.changeId;
  const level = input.level || (resolved && resolved.level) || 'L2';

  const status = stageStatus.stageStatus({
    projectRoot, change: changeId, stage: input.stage,
    level, evidenceFile: input.evidenceFile
  });
  if (status.conclusion !== 'PASS') {
    return { conclusion: status.conclusion, stageStatus: status, trace: resolved, reason: '阶段完成检查未通过，不触发交接与 Session 管理' };
  }

  const decision = session.decideStrategy(input.strategyOptions || {});
  const artifactHashes = persist.artifactHashesFromStatus(projectRoot, status);
  const key = stageStatus.eventKey({
    reqId, change: changeId, stage: input.stage,
    artifactFingerprint: status.artifactFingerprint
  });

  const text = handoff.buildHandoff({
    reqId,
    confluenceUrl: explicit ? input.confluenceUrl : resolved.confluenceUrl,
    confluenceVersion: explicit ? input.confluenceVersion : resolved.confluenceVersion,
    decisionSection: explicit ? input.decisionSection : resolved.decisionSection,
    changeId,
    schema: input.schema || 'team-spec-driven',
    level,
    stage: input.stage,
    fromStage: input.stage,
    toStage: NEXT_ARTIFACT[input.stage] || 'N/A',
    strategy: decision.strategy,
    sessionRef: input.sessionRef,
    artifactPaths: input.artifactPaths || Object.keys(status.artifactPaths || {}),
    artifactHashes,
    commitIds: input.commitIds || [],
    mrRefs: input.mrRefs || [],
    ciStatus: input.ciStatus,
    rules: input.rules || [],
    confirmedDecisions: input.confirmedDecisions || [],
    pendingClarifications: input.pendingClarifications || [],
    completed: input.completed || [input.stage],
    todo: input.todo || [],
    workspaceChanges: input.workspaceChanges,
    recentStatus: input.recentStatus,
    scope: input.scope,
    forbidden: input.forbidden,
    nextEntry: input.nextEntry || nextEntryFor(input.stage, changeId),
    sources: (status.sources || []).concat(resolved ? resolved.sources : [], input.sources || []),
    conclusion: 'PASS',
    note: '本交接产物由权威来源确定性生成；压缩或摘要不得改写第 1 / 2 节。'
  });

  const check = handoff.validateHandoff(text);
  if (check.conclusion !== 'PASS') {
    return { conclusion: 'BLOCKED', stageStatus: status, trace: resolved, issues: check.issues, reason: 'Handoff 自检失败，禁止交接与换会话' };
  }

  const saved = persist.persistStage({
    projectRoot, reqId, changeId, stage: input.stage,
    handoffText: text, stageStatus: status, strategy: decision.strategy,
    sessionRef: input.sessionRef, eventKey: key,
    ruleAnchorHash: handoff.ruleAnchorHash(input.rules || []),
    artifactHashes, rules: input.rules || [],
    sources: status.sources, session: input.session || null
  });

  const plan = decision.strategy === 'compaction'
    ? session.compactionPlan({ handoffText: text })
    : session.newSessionPlan({ handoffText: text });

  return {
    conclusion: plan.conclusion,
    stageStatus: status,
    eventKey: key,
    strategy: decision.strategy,
    strategyReason: decision.reason,
    handoffFile: saved.handoffFile,
    recordFile: saved.recordFile,
    handoffText: text,
    plan,
    issues: plan.issues || []
  };
}

module.exports = {
  version: '1.0',
  stageStatus, trace, handoff, persist, session,
  nextEntryFor, runStageCompletion
};
