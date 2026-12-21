'use strict';

const path = require('path');
const fs = require('fs');
const paths = require('./paths');
const u = require('./utils');
const agents = require('./agents');

const STATE_FILE = 'INSTALLED.json';
const OVERLAY_DIR = 'local';
// 外部基线：不落在 .ai-standard/，而按工具约定安装到项目根目录的对应位置
// 1) OpenCode Agent 定义 → .opencode/agents/（扁平）
// 2) 项目本地 OpenSpec schema → openspec/schemas/<name>/（保留目录结构，原生 CLI 只认该路径）
const EXTERNAL_PREFIX = 'opencode/agents/';
const EXTERNAL_DEST_DIR = '.opencode/agents/';
const SCHEMA_PREFIX = 'openspec/schemas/';
const SCHEMA_DEST_PREFIX = 'openspec/schemas/';

function baselineFiles() {
  return u.walk(paths.baselineDir());
}

function isExternal(rel) {
  return rel.startsWith(EXTERNAL_PREFIX) || rel.startsWith(SCHEMA_PREFIX);
}

/** 外部基线文件在业务项目中的相对路径 */
function destOfExternal(rel) {
  if (rel.startsWith(SCHEMA_PREFIX)) return SCHEMA_DEST_PREFIX + rel.slice(SCHEMA_PREFIX.length);
  return EXTERNAL_DEST_DIR + path.basename(rel);
}

function externalBaselineFiles() {
  return baselineFiles().filter(isExternal);
}

/** 项目本地 OpenSpec schema 的基线文件（schema.yaml + 4 份模板） */
function schemaBaselineFiles() {
  return baselineFiles().filter((rel) => rel.startsWith(SCHEMA_PREFIX));
}

/** 把定制 schema 安装到 <project>/openspec/schemas/，返回项目相对路径列表 */
function installExternalSchemas(projectRoot) {
  const out = [];
  for (const rel of schemaBaselineFiles()) {
    const dest = destOfExternal(rel);
    u.copyFile(path.join(paths.baselineDir(), rel), path.join(projectRoot, dest));
    out.push(dest);
  }
  return out;
}

/** 安装到 .ai-standard/ 的基线文件（AGENTS.md 与外部 OpenCode Agent 另行处理） */
function installedBaselineFiles() {
  return baselineFiles().filter((f) => f !== 'AGENTS.md' && !isExternal(f));
}

function baselineManifest() {
  const files = {};
  for (const rel of baselineFiles()) {
    files[rel] = u.sha256File(path.join(paths.baselineDir(), rel));
  }
  return {
    package: paths.packageJson().name,
    version: paths.version(),
    specDocVersion: paths.meta().specDocVersion,
    generatedAt: new Date().toISOString(),
    files
  };
}

function agentsHash() {
  return agents.blockSha();
}

/** 外部基线当前的清单（键为项目相对路径） */
function externalManifest() {
  const manifest = baselineManifest();
  const files = {};
  for (const rel of externalBaselineFiles()) files[destOfExternal(rel)] = manifest.files[rel];
  return files;
}

function buildState() {
  const manifest = baselineManifest();
  const files = {};
  for (const rel of installedBaselineFiles()) files[rel] = manifest.files[rel];
  return {
    package: manifest.package,
    version: manifest.version,
    specDocVersion: manifest.specDocVersion,
    installedAt: new Date().toISOString(),
    targetDir: paths.meta().targetDir,
    agentsHash: agentsHash(),
    agentsFile: paths.meta().agentsFile,
    files,
    externalFiles: externalManifest()
  };
}

function writeState(projectRoot, state) {
  u.writeJson(paths.installedStateFile(projectRoot), state);
  return state;
}

function readState(projectRoot) {
  return u.readJsonIfExists(paths.installedStateFile(projectRoot));
}

/** 允许存在于 .ai-standard/ 但不纳入基线校验的文件 */
function isIgnored(rel) {
  return rel === STATE_FILE ||
    rel === '.DS_Store' ||
    rel.startsWith(OVERLAY_DIR + '/') ||
    rel.startsWith('.tmp/');
}

/**
 * 对比项目内已安装基线与 INSTALLED.json，识别项目对公共基线的直接修改。
 * 返回 { missing, modified, extra, scanned }
 * missing/modified 中外部基线使用项目相对路径；.ai-standard/ 内文件使用相对 .ai-standard/ 的路径。
 */
function checkInstalled(projectRoot, state) {
  const target = paths.targetDir(projectRoot);
  const scanned = u.walk(target).filter((f) => !isIgnored(f));
  const scannedSet = new Set(scanned);
  const missing = [];
  const modified = [];
  const extra = [];
  for (const [rel, hash] of Object.entries(state.files || {})) {
    const abs = path.join(target, rel);
    if (!fs.existsSync(abs)) missing.push(rel);
    else if (u.sha256File(abs) !== hash) modified.push(rel);
  }
  for (const [rel, hash] of Object.entries(state.externalFiles || {})) {
    const abs = path.join(projectRoot, rel);
    if (!fs.existsSync(abs)) missing.push(rel);
    else if (u.sha256File(abs) !== hash) modified.push(rel);
  }
  // .opencode/agents/ 允许项目新增自己的 Agent，只校验基线文件本身
  for (const rel of scanned) if (!Object.prototype.hasOwnProperty.call(state.files || {}, rel)) extra.push(rel);
  return { missing, modified, extra, scanned: scannedSet };
}

/** 对比已安装版本与当前 npm 包版本，识别可升级的基线差异 */
function checkUpgrade(state) {
  const current = baselineManifest();
  const changed = [];
  const added = [];
  const removed = [];
  for (const [rel, hash] of Object.entries(current.files)) {
    if (rel === 'AGENTS.md' || isExternal(rel)) continue;
    if (!(rel in state.files)) added.push(rel);
    else if (state.files[rel] !== hash) changed.push(rel);
  }
  for (const rel of Object.keys(state.files)) if (!(rel in current.files)) removed.push(rel);

  const currentExternal = externalManifest();
  const installedExternal = state.externalFiles || {};
  const externalChanged = [];
  const externalAdded = [];
  const externalRemoved = [];
  for (const [rel, hash] of Object.entries(currentExternal)) {
    if (!(rel in installedExternal)) externalAdded.push(rel);
    else if (installedExternal[rel] !== hash) externalChanged.push(rel);
  }
  for (const rel of Object.keys(installedExternal)) if (!(rel in currentExternal)) externalRemoved.push(rel);

  const agentsChanged = state.agentsHash !== agents.blockSha();
  const diffCount = changed.length + added.length + removed.length +
    externalChanged.length + externalAdded.length + externalRemoved.length;
  return {
    upgradeAvailable: state.version !== current.version || diffCount > 0 || agentsChanged,
    changed, added, removed, agentsChanged,
    externalChanged, externalAdded, externalRemoved
  };
}

module.exports = {
  STATE_FILE,
  OVERLAY_DIR,
  EXTERNAL_PREFIX,
  EXTERNAL_DEST_DIR,
  SCHEMA_PREFIX,
  SCHEMA_DEST_PREFIX,
  baselineFiles,
  isExternal,
  destOfExternal,
  externalBaselineFiles,
  schemaBaselineFiles,
  installExternalSchemas,
  externalManifest,
  installedBaselineFiles,
  baselineManifest,
  agentsHash,
  buildState,
  writeState,
  readState,
  isIgnored,
  checkInstalled,
  checkUpgrade
};
