'use strict';

const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const paths = require('../paths');
const u = require('../utils');

const MARKER = '# managed by @team/ai-dev-standard';

function hookDir(projectRoot) {
  try {
    const out = execFileSync('git', ['-C', projectRoot, 'rev-parse', '--git-path', 'hooks'], { encoding: 'utf8' }).trim();
    if (out) return path.isAbsolute(out) ? out : path.join(projectRoot, out);
  } catch (_) { /* 非 git 仓库 */ }
  return path.join(projectRoot, '.git', 'hooks');
}

function hookBody(strict) {
  return [
    '#!/bin/sh',
    MARKER,
    '# 校验 Commit 是否关联 REQ ID / 项目既有 User Story ID',
    'msg_file="$1"',
    'if [ -x "./node_modules/.bin/ai-dev-standard" ]; then',
    strict
      ? '  exec ./node_modules/.bin/ai-dev-standard check-commit "$msg_file"'
      : '  ./node_modules/.bin/ai-dev-standard check-commit "$msg_file" || exit $?',
    'elif command -v ai-dev-standard >/dev/null 2>&1; then',
    strict
      ? '  exec ai-dev-standard check-commit "$msg_file"'
      : '  ai-dev-standard check-commit "$msg_file" || exit $?',
    'else',
    '  echo "[ai-dev-standard] 未找到 CLI，跳过 commit-msg 校验（建议执行 npm install）" >&2',
    'fi',
    'exit 0',
    ''
  ].join('\n');
}

function run(opts) {
  const projectRoot = path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
  const cfg = u.readJsonIfExists(paths.configFile(projectRoot));
  if (!cfg) u.die('尚未安装团队规范，请先执行：npx ai-dev-standard init');
  const dir = hookDir(projectRoot);
  const file = path.join(dir, 'commit-msg');

  if (u.exists(file)) {
    const current = u.readText(file);
    if (!current.includes(MARKER) && !opts.force) {
      u.die('已存在非本包管理的 ' + file + '；如需接管请加 --force，或把校验命令手工加入现有 Hook（需接入 husky / lefthook 等 Hook 管理器）。');
    }
  }

  u.ensureDir(dir);
  u.writeText(file, hookBody(!!(cfg.git && cfg.git.strict)));
  fs.chmodSync(file, 0o755);
  cfg.git = cfg.git || {};
  cfg.git.hook = true;
  u.writeJson(paths.configFile(projectRoot), cfg);

  u.title('commit-msg Hook 已安装');
  u.ok('路径：' + file);
  u.dim('提交示例：git commit -m "feat: 优化登录校验 REQ-20261215-001"');
  u.dim('若项目使用 husky / lefthook，请在对应 Hook 中配置：ai-dev-standard check-commit "$1"');
}

module.exports = { run, hookDir, MARKER };
