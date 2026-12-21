#!/bin/sh
# 生成 OpenSpec 项目级配置（不覆盖已有配置，除非 --force）
# 用法：sh .ai-standard/openspec/scripts/build-config.sh [--force] [--context <file>] [--project <root>]
# 由 @team/ai-dev-standard 分发；仅依赖 node（npm 包运行环境已具备）。
set -e

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
TEMPLATE="$SCRIPT_DIR/../config.yaml"

node - "$TEMPLATE" "$@" <<'NODE'
const fs = require('fs');
const path = require('path');
const template = process.argv[2];
const args = process.argv.slice(3);

const opts = { force: false, context: null, project: process.cwd() };
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--force') opts.force = true;
  else if (args[i] === '--context') opts.context = args[++i];
  else if (args[i] === '--project') opts.project = args[++i];
}
const root = path.resolve(opts.project);
const dest = path.join(root, 'openspec', 'config.yaml');
const marker = '# 项目上下文由 build-config.sh 注入到 context 末尾';

if (fs.existsSync(dest) && !opts.force) {
  console.log('[build-config] 已存在 openspec/config.yaml，保留项目现有配置（--force 可重建）');
  process.exit(0);
}

let text = fs.readFileSync(template, 'utf8');
const contextFile = opts.context
  ? path.resolve(opts.context)
  : path.join(root, '.ai-standard', 'local', 'context.md');

// 锚点只在头部注释里，不进入 context；项目上下文追加到 context 块末尾（rules: 之前）
if (fs.existsSync(contextFile) && text.includes(marker)) {
  const lines = fs.readFileSync(contextFile, 'utf8')
    .trimEnd()
    .split('\n')
    .map((l) => '  ' + l.trimEnd())
    .join('\n');
  text = text.replace(/^rules:/m, lines + '\n\nrules:');
  console.log('[build-config] 已注入项目上下文：' + path.relative(root, contextFile));
}

fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, text, 'utf8');
console.log('[build-config] 已生成 ' + path.relative(root, dest) + '（schema: team-spec-driven）');
NODE
