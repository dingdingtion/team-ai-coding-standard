'use strict';

const paths = require('./paths');
const u = require('./utils');

const COMMANDS = {
  init: { file: 'init', desc: '把团队规范安装到当前业务项目' },
  sync: { file: 'sync', desc: '同步/升级到当前 npm 包版本的公共基线' },
  check: { file: 'check', desc: '校验安装完整性、基线漂移与接入配置（doctor）' },
  doctor: { file: 'check', desc: 'check 的别名' },
  status: { file: 'status', desc: '查看接入版本与基线状态' },
  context: { file: 'context', desc: 'Context Management V1.0：阶段完成检查与交接产物' },
  hooks: { file: 'hooks', desc: '安装 commit-msg Git Hook（REQ ID 关联门禁）' },
  'check-commit': { file: 'check-commit', desc: '校验提交信息是否关联 REQ ID（供 Hook 调用）' },
  help: { file: null, desc: '显示帮助' },
  version: { file: null, desc: '显示版本' }
};

function help() {
  const pkg = paths.packageJson();
  u.log('');
  u.log(u.paint('bold', pkg.name) + '  ' + pkg.version + '  (规范文档 ' + pkg.aiDevStandard.specDocVersion + ')');
  u.log('团队 AI 研发规范公共基线，通过 npm 包分发到业务项目。');
  u.log('');
  u.log('用法：');
  u.log('  npx ai-dev-standard <command> [options]');
  u.log('');
  u.log('命令：');
  for (const [name, meta] of Object.entries(COMMANDS)) {
    u.log('  ' + name.padEnd(15) + meta.desc);
  }
  u.log('');
  u.log('常用选项：');
  u.log('  --project <path>   指定业务项目目录（默认：向上查找 package.json/.git）');
  u.log('  --force            覆盖已安装基线 / 强制覆盖已有 Hook');
  u.log('  --yes              非交互模式（CI 使用）');
  u.log('  --hooks            init 时同时安装 commit-msg Hook');
  u.log('  --no-scripts       init 时不写入 package.json scripts');
  u.log('  --no-install       init 时只写 OpenSpec 依赖声明，不执行 npm install（检测到已有 openspec CLI 时同样自动跳过）');
  u.log('  --json             check/status 输出 JSON');
  u.log('');
  u.log('业务项目接入：');
  u.log('  npm install -D ' + pkg.name);
  u.log('  npx ai-dev-standard init');
  u.log('  npx ai-dev-standard check');
  u.log('');
}

function run(argv) {
  const { opts, positional } = u.parseArgs(argv);
  const cmd = positional[0] || 'help';
  if (cmd === '--version' || cmd === '-v' || opts.version === true || cmd === 'version') {
    u.log(paths.version());
    return;
  }
  const entry = COMMANDS[cmd];
  if (!entry) {
    u.log('未知命令：' + cmd);
    help();
    process.exitCode = 1;
    return;
  }
  if (!entry.file) { help(); return; }
  const command = require('./commands/' + entry.file);
  command.run(opts, positional.slice(1));
}

module.exports = { run, help, COMMANDS };
