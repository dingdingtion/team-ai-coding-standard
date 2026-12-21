'use strict';

const path = require('path');
const fs = require('fs');
const utils = require('./utils');

const PACKAGE_ROOT = path.resolve(__dirname, '..');

function packageRoot() {
  return PACKAGE_ROOT;
}

function packageJson() {
  return utils.readJson(path.join(PACKAGE_ROOT, 'package.json'));
}

function meta() {
  return packageJson().aiDevStandard || {};
}

function version() {
  return packageJson().version;
}

function baselineDir() {
  return path.join(PACKAGE_ROOT, 'standard');
}

function baselineAgentsFile() {
  return path.join(baselineDir(), 'AGENTS.md');
}

function targetDir(projectRoot) {
  return path.join(projectRoot, meta().targetDir || '.ai-standard');
}

function installedStateFile(projectRoot) {
  return path.join(targetDir(projectRoot), 'INSTALLED.json');
}

function configFile(projectRoot) {
  return path.join(projectRoot, meta().configFile || 'ai-standard.config.json');
}

function agentsFile(projectRoot) {
  return path.join(projectRoot, meta().agentsFile || 'AGENTS.md');
}

function openspecConfigFile(projectRoot) {
  return path.join(projectRoot, 'openspec', 'config.yaml');
}

/** OpenCode 配置文件：优先使用项目已有的，否则默认新建 opencode.jsonc */
function opencodeConfigFile(projectRoot) {
  for (const name of ['opencode.jsonc', 'opencode.json']) {
    const file = path.join(projectRoot, name);
    if (fs.existsSync(file)) return file;
  }
  return path.join(projectRoot, 'opencode.jsonc');
}

/**
 * 从 start 向上查找业务项目根目录：优先 package.json，其次 .git。
 */
function findProjectRoot(start) {
  let dir = path.resolve(start || process.cwd());
  for (;;) {
    if (fs.existsSync(path.join(dir, 'package.json')) || fs.existsSync(path.join(dir, '.git'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return path.resolve(start || process.cwd());
    dir = parent;
  }
}

module.exports = {
  PACKAGE_ROOT,
  packageRoot,
  packageJson,
  meta,
  version,
  baselineDir,
  baselineAgentsFile,
  targetDir,
  installedStateFile,
  configFile,
  agentsFile,
  openspecConfigFile,
  opencodeConfigFile,
  findProjectRoot
};
