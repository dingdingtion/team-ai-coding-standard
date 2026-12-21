'use strict';

const path = require('path');
const paths = require('../paths');
const u = require('../utils');
const manifest = require('../manifest');
const check = require('./check');

function run(opts) {
  const projectRoot = path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
  const state = manifest.readState(projectRoot);
  const cfg = u.readJsonIfExists(paths.configFile(projectRoot));
  const result = check.collect(projectRoot);
  const up = state ? manifest.checkUpgrade(state) : null;

  const data = {
    projectRoot,
    package: paths.packageJson().name,
    packageVersion: paths.version(),
    specDocVersion: paths.meta().specDocVersion,
    installed: !!state,
    installedVersion: state ? state.version : null,
    installedAt: state ? state.installedAt : null,
    baselineFiles: state ? Object.keys(state.files).length : 0,
    drift: state ? (function () {
      const d = manifest.checkInstalled(projectRoot, state);
      return { missing: d.missing, modified: d.modified, extra: d.extra };
    }()) : null,
    upgrade: up,
    config: cfg,
    conclusion: result.conclusion
  };

  if (opts.json) { u.log(JSON.stringify(data, null, 2)); return; }

  u.title('团队规范接入状态');
  u.log('  业务项目      ' + projectRoot);
  u.log('  npm 包        ' + data.package + '@' + data.packageVersion + '（规范文档 ' + data.specDocVersion + '）');
  u.log('  已安装版本    ' + (data.installedVersion || '未安装'));
  if (state) {
    u.log('  安装时间      ' + data.installedAt);
    u.log('  基线文件      ' + data.baselineFiles + ' 个');
    const d = data.drift;
    u.log('  基线漂移      ' + (d.missing.length + d.modified.length + d.extra.length === 0 ? '无' : [].concat(d.missing, d.modified, d.extra).join(', ')));
    u.log('  可升级        ' + (up.upgradeAvailable ? '是（变更 ' + up.changed.length + '，新增 ' + up.added.length + '，移除 ' + up.removed.length + '）' : '否'));
    u.log('  接入检查      ' + result.conclusion);
  } else {
    u.dim('尚未安装，执行：npx ai-dev-standard init');
  }
}

module.exports = { run };
