'use strict';

/**
 * ai-dev-standard context <action>：Context Management V1.0 的人工/脚本复现入口。
 * 只读判定、确定性生成交接产物与执行计划；不直接操作 OpenCode Session，
 * 也不修改 standard/ 基线、OpenSpec Schema 或 opencode.jsonc 团队配置项。
 *
 * reqId / changeId / confluenceUrl / confluenceVersion 默认从权威工件现场解析
 * （openspec list --json + proposal.md；requirement 阶段早于 Change 创建时取
 * .ai-standard/local/context/evidence/requirement.json|md），CLI 参数仅作显式覆盖与消歧。
 */
const fs = require('fs');
const path = require('path');
const paths = require('../paths');
const u = require('../utils');
const cm = require('../../context-management/cli');

function help() {
  u.log('');
  u.log('用法：npx ai-dev-standard context <action> [options]');
  u.log('');
  u.log('action：');
  u.log('  trace      现场解析追溯锚（openspec list --json + proposal.md；requirement 阶段取结论产物）');
  u.log('  status     阶段完成检查（openspec status --json 权威事实）');
  u.log('  handoff    生成并持久化 Stage Context Handoff');
  u.log('  validate   校验 Handoff 的追溯锚、规则锚与双哈希');
  u.log('  plan       输出 New Session / Compaction 执行计划（不执行）');
  u.log('');
  u.log('常用选项：');
  u.log('  --project <path>        业务项目目录（默认向上查找）');
  u.log('  --stage <stage>         requirement|proposal|specs|design|tasks|apply|verification|review|archive');
  u.log('  --change <id>           OpenSpec Change（可选；默认取唯一活跃 Change）');
  u.log('  --req <REQ-ID>          REQ ID（可选显式覆盖 / 多 Change 消歧）');
  u.log('  --confluence-url <url>  Confluence URL（可选显式覆盖）');
  u.log('  --confluence-version <v> Confluence 版本（可选显式覆盖）');
  u.log('  --file <path>           validate / plan 的 Handoff 文件');
  u.log('  --strategy <name>       new-session（默认）| compaction');
  u.log('  --evidence <path>       requirement / verification / review 的可追溯结论产物');
  u.log('  --level <L1|L2>         默认从 proposal.md 读取，未标明时 L2');
  u.log('  --json                  输出结构化 JSON');
  u.log('');
}

function projectRoot(opts) {
  return path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
}

function traceOptions(opts) {
  const o = {};
  if (opts.change) o.changeId = opts.change;
  if (opts.req) o.reqId = opts.req;
  if (opts['confluence-url']) o.confluenceUrl = opts['confluence-url'];
  if (opts['confluence-version']) o.confluenceVersion = opts['confluence-version'];
  if (opts['decision-section']) o.decisionSection = opts['decision-section'];
  if (opts.evidence) o.evidenceFile = opts.evidence;
  if (opts.level) o.level = opts.level;
  return o;
}

function emit(opts, value, lines) {
  if (opts.json) { u.log(JSON.stringify(value, null, 2)); return; }
  for (const l of lines) u.log(l);
}

function trace(opts) {
  const root = projectRoot(opts);
  const r = cm.trace.resolveTrace({ projectRoot: root, options: traceOptions(opts) });
  emit(opts, r, [
    '追溯锚解析：' + r.conclusion,
    '  REQ：' + (r.reqId || 'N/A') + '  Change：' + (r.changeId || 'N/A')
      + '  Confluence：' + (r.confluenceUrl || 'N/A') + ' @ ' + (r.confluenceVersion || 'N/A'),
    '  出处：' + (r.sources.join(' ; ') || '无'),
    '  说明：' + (r.reasons.join('；') || '权威工件解析成功')
  ]);
  if (r.conclusion !== 'PASS') process.exitCode = 1;
}

function status(opts) {
  const root = projectRoot(opts);
  const t = cm.trace.resolveTrace({ projectRoot: root, options: traceOptions(opts) });
  if (!opts.change && t.conclusion !== 'PASS') {
    emit(opts, { conclusion: 'BLOCKED', trace: t, reason: '追溯锚解析失败：' + t.reasons.join('；') }, [
      '阶段完成检查：BLOCKED',
      '  说明：' + t.reasons.join('；')
    ]);
    process.exitCode = 1;
    return;
  }
  const change = opts.change || t.changeId;
  const r = cm.stageStatus.stageStatus({
    projectRoot: root, change, stage: opts.stage,
    level: opts.level || t.level, evidenceFile: opts.evidence
  });
  emit(opts, Object.assign({ trace: t }, r), [
    '阶段完成检查：' + r.conclusion,
    '  阶段：' + r.stage + '  Change：' + (r.change || 'N/A') + '  级别：' + r.level,
    '  依据：' + (r.sources.join(' ; ') || '无'),
    '  说明：' + (r.reasons.join('；') || '权威事实满足'),
    '  工件指纹：' + (r.artifactFingerprint || 'N/A')
  ]);
  if (r.conclusion !== 'PASS') process.exitCode = 1;
}

function handoff(opts) {
  const root = projectRoot(opts);
  if (!opts.stage) u.die('handoff 需 --stage；追溯锚默认从活跃 Change 的 proposal.md 自动解析，不得编造');
  const r = cm.runStageCompletion({
    projectRoot: root,
    reqId: opts.req, changeId: opts.change, stage: opts.stage,
    level: opts.level, confluenceUrl: opts['confluence-url'],
    confluenceVersion: opts['confluence-version'], decisionSection: opts['decision-section'],
    evidenceFile: opts.evidence,
    strategyOptions: { defaultStrategy: opts.strategy === 'compaction' ? 'compaction' : 'new-session' }
  });
  const value = {
    conclusion: r.conclusion, strategy: r.strategy, strategyReason: r.strategyReason,
    eventKey: r.eventKey, handoffFile: r.handoffFile, recordFile: r.recordFile,
    issues: r.issues, reason: r.reason, stageStatus: r.stageStatus,
    plan: r.plan ? { conclusion: r.plan.conclusion, strategy: r.plan.strategy } : null
  };
  emit(opts, value, [
    '阶段交接：' + r.conclusion + '（' + (r.strategy || 'N/A') + '）',
    ...(r.handoffFile ? ['  Handoff：' + u.rel(root, r.handoffFile), '  Stage Record：' + u.rel(root, r.recordFile)] : []),
    '  说明：' + (r.reason || (r.issues || []).join('；') || r.strategyReason || '已按权威来源确定性生成并校验')
  ]);
  if (r.conclusion !== 'PASS') process.exitCode = 1;
}

function fileText(opts) {
  const file = opts.file ? path.resolve(opts.file) : null;
  if (!file || !fs.existsSync(file)) u.die('请用 --file 指定已存在的 Handoff 文件');
  return { file, text: fs.readFileSync(file, 'utf8') };
}

function validate(opts) {
  const { file, text } = fileText(opts);
  const r = cm.handoff.validateHandoff(text);
  emit(opts, { file, ...r }, [
    'Handoff 校验：' + r.conclusion,
    '  文件：' + file,
    '  规则锚：' + r.rules.length + ' 条',
    '  追溯锚：REQ=' + r.trace.reqId + ' / 版本=' + r.trace.confluenceVersion + ' / Change=' + r.trace.changeId,
    '  问题：' + (r.issues.join('；') || '无')
  ]);
  if (r.conclusion !== 'PASS') process.exitCode = 1;
}

function plan(opts) {
  const { text } = fileText(opts);
  const strategy = opts.strategy === 'compaction' ? 'compaction' : 'new-session';
  const r = strategy === 'compaction'
    ? cm.session.compactionPlan({ handoffText: text })
    : cm.session.newSessionPlan({ handoffText: text });
  emit(opts, r, ['执行计划：' + r.conclusion + '（' + strategy + '）', ...(r.issues || []).map((i) => '  问题：' + i)]);
  if (r.conclusion !== 'PASS') process.exitCode = 1;
}

function run(opts, positional) {
  const action = positional && positional[0];
  if (!action || opts.help) { help(); return; }
  const map = { trace, status, handoff, validate, plan };
  if (!map[action]) { u.log('未知 action：' + action); help(); process.exitCode = 1; return; }
  map[action](opts);
}

module.exports = { run, help };
