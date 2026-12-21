'use strict';

const path = require('path');
const fs = require('fs');
const paths = require('../paths');
const u = require('../utils');

function readMessage(arg) {
  if (arg && fs.existsSync(arg)) return u.readText(arg);
  if (arg) return arg;
  try { return fs.readFileSync(0, 'utf8'); } catch (_) { return ''; }
}

function run(opts, positional) {
  const projectRoot = path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
  const cfg = u.readJsonIfExists(paths.configFile(projectRoot)) || {};
  const reqPattern = cfg.reqIdPattern || paths.meta().reqIdPattern;
  const usPattern = cfg.userStoryIdPattern || null;
  const commitPattern = cfg.commitPattern || null;
  const message = readMessage(positional[0] || opts.message);
  const firstLine = (message.split('\n')[0] || '').trim();

  if (/^Merge\b/.test(firstLine)) {
    u.ok('Merge commit，跳过 REQ ID 校验');
    return;
  }

  const problems = [];
  if (commitPattern) {
    let re;
    try { re = new RegExp(commitPattern); } catch (_) { problems.push('commitPattern 不是合法正则'); }
    if (re && !re.test(firstLine)) problems.push('提交信息不符合项目 commitPattern：' + commitPattern);
  }

  const hasReq = new RegExp(reqPattern).test(message);
  const hasStory = usPattern ? new RegExp(usPattern).test(message) : false;
  if (!hasReq && !hasStory) {
    const hint = usPattern
      ? '缺少 REQ ID（' + reqPattern + '）或项目 User Story ID（' + usPattern + '）'
      : '缺少 REQ ID（' + reqPattern + '）';
    problems.push(hint + '；所有代码变更必须关联 REQ ID');
  }

  if (problems.length) {
    u.fail('git-workflow-guard: FAIL');
    for (const p of problems) u.log('    - ' + p);
    u.dim('示例：git commit -m "feat: 优化登录校验 REQ-20261215-001"');
    process.exitCode = 1;
    return;
  }
  u.ok('git-workflow-guard: PASS  ' + (hasReq ? 'REQ ID' : 'User Story ID') + ' 已关联');
}

module.exports = { run, readMessage };
