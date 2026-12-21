'use strict';

/**
 * 编程式入口：便于业务项目在自定义脚本 / postinstall 中调用。
 *   const standard = require('@team/ai-dev-standard');
 *   standard.install({ project: process.cwd() });
 */
const paths = require('./paths');
const check = require('./commands/check');
const init = require('./commands/init');
const sync = require('./commands/sync');
const manifest = require('./manifest');

module.exports = {
  version: paths.version,
  meta: paths.meta,
  baselineDir: paths.baselineDir,
  install: (opts) => init.run(opts || {}),
  sync: (opts) => sync.run(opts || {}),
  check: (projectRoot) => check.collect(path.resolve(projectRoot || process.cwd())),
  status: (projectRoot) => manifest.readState(path.resolve(projectRoot || process.cwd()))
};
