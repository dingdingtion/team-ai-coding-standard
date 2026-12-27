'use strict';

/**
 * ai-dev-standard context <action>：Context Management V1.0 的人工/脚本复现入口。
 * 只读判定、确定性生成交接产物与执行计划；不直接操作 OpenCode Session，
 * 也不修改 standard/ 基线、OpenSpec Schema 或 opencode.jsonc 团队配置项。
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
  u.log('  status     阶段完成检查（openspec status --json 权威事实）');
  u.log('  handoff    生成并持久化 Stage Context Handoff');
  u.log('  validate   校验 Handoff 的追溯锚、规则锚与双哈希');
  u.log('  plan       输出 New Session / Compaction 执行计划（不执行）');
  u.log('');
  u.log('常用选项：');
  u.log('  --project <path>        业务项目目录（默认向上查找）');
  u.log('  --change <id>           OpenSpec Change');
  u.log('  --stage <stage>         proposal|specs|design|tasks|apply|verification|review|archive');
  u.log('  --req <REQ-ID>          REQ ID（handoff 必填）');
  u.log('  --confluence-url <url>  Confluence 正式需求 URL（handoff 必填）');
  u.log('  --confluence-version <v> 实际读取的 Confluence 版本（handoff 必填）');
  u.log('  --file <path>           validate / plan 的 Handoff 文件');
  u.log('  --strategy <name>       new-session（默认）| compaction');
  u.log('  --evidence <path>       verification / review 的可追溯结论产物');
  u.log('  --level <L1|L2>         默认 L2；L1 只做简化边界');
  u.log('  --json                  输出结构化 JSON');
  u.log('');
}

function projectRoot(opts) {
  return path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
}

function emit(opts, value, lines) {
  if (opts.json) { u.log(JSON.stringify(value, null, 2)); return; }
  for (const l of lines) u.log(l);
}

function status(opts) {
  const root = projectRoot(opts);
  const r = cm.stageStatus.stageStatus({
    projectRoot: root, change: opts.change, stage: opts.stage,
    level: opts.level, evidenceFile: opts.evidence
  });
  emit(opts, r, [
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
  if (!opts.req || !opts['confluence-url'] || !opts['confluence-version'] || !opts.stage || !opts.change) {
    u.die('handoff 需 --req / --change / --stage / --confluence-url / --confluence-version（追溯锚必填，不得编造）');
  }
  const r = cm.runStageCompletion({
    projectRoot: root, reqId: opts.req, changeId: opts.change, stage: opts.stage,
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
  const map = { status, handoff, validate, plan };
  if (!map[action]) { u.log('未知 action：' + action); help(); process.exitCode = 1; return; }
  map[action](opts);
}

module.exports = { run, help };
