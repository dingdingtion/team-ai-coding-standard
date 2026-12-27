'use strict';

/**
 * 阶段产物持久化（Context Management V1.0）。
 *
 * 三类落点，职责互不混用：
 *  - 权威工件（proposal/specs/design/tasks、Confluence 决策记录）：不改动，只引用路径 + 版本 + sha256；
 *  - 可追溯阶段产物：.ai-standard/local/context/<req>/<change>/<stage>/（项目级 overlay，可纳入 Git）；
 *  - 运行时快照：${TMPDIR}/ai-dev-standard/context/（§7.1 临时产物口径，不进 Git）。
 *
 * 不写入 standard/、不进 INSTALLED.json 基线哈希、不由 init/sync 安装。
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const INDEX_VERSION = 1;

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function contextRoot(projectRoot) {
  return path.join(path.resolve(projectRoot), '.ai-standard', 'local', 'context');
}

function stageDir(projectRoot, reqId, changeId, stage) {
  return path.join(contextRoot(projectRoot), String(reqId || 'no-req'), String(changeId || 'no-change'), String(stage));
}

function indexPath(projectRoot) {
  return path.join(contextRoot(projectRoot), 'index.json');
}

function tmpRoot() {
  return path.join(os.tmpdir(), 'ai-dev-standard', 'context');
}

function readIndex(projectRoot) {
  const file = indexPath(projectRoot);
  if (!fs.existsSync(file)) return { version: INDEX_VERSION, updatedAt: null, entries: [] };
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { version: INDEX_VERSION, updatedAt: data.updatedAt || null, entries: Array.isArray(data.entries) ? data.entries : [] };
  } catch (_) {
    return { version: INDEX_VERSION, updatedAt: null, entries: [] };
  }
}

function writeIndex(projectRoot, index) {
  index.version = INDEX_VERSION;
  index.updatedAt = new Date().toISOString();
  fs.mkdirSync(contextRoot(projectRoot), { recursive: true });
  fs.writeFileSync(indexPath(projectRoot), JSON.stringify(index, null, 2) + '\n', 'utf8');
  return index;
}

/** 从 stageStatus 的 artifactPaths 计算「路径:sha256」清单，不修改工件 */
function artifactHashesFromStatus(projectRoot, statusResult) {
  const out = [];
  const paths = (statusResult && statusResult.artifactPaths) || {};
  for (const id of Object.keys(paths).sort()) {
    for (const file of (paths[id].existingOutputPaths || []).sort()) {
      let hash = 'missing';
      try { hash = sha256(fs.readFileSync(file)); } catch (_) { /* 不可读时标记 */ }
      out.push(path.relative(projectRoot, file).split(path.sep).join('/') + ':' + hash);
    }
  }
  return out;
}

/**
 * 落盘一次阶段交接产物，并更新 REQ → Change → Stage → Handoff 追溯索引。
 * @returns {object} { dir, handoffFile, recordFile, entry }
 */
function persistStage(input) {
  const projectRoot = path.resolve(input.projectRoot || process.cwd());
  const reqId = input.reqId || 'no-req';
  const changeId = input.changeId || 'no-change';
  const stage = input.stage;
  const dir = stageDir(projectRoot, reqId, changeId, stage);
  fs.mkdirSync(dir, { recursive: true });

  const handoffText = input.handoffText;
  const handoffFile = path.join(dir, 'handoff.md');
  fs.writeFileSync(handoffFile, handoffText, 'utf8');

  const entry = {
    reqId, changeId, stage,
    strategy: input.strategy || 'new-session',
    conclusion: (input.stageStatus && input.stageStatus.conclusion) || 'NEEDS_HUMAN_REVIEW',
    artifactFingerprint: input.artifactFingerprint || (input.stageStatus && input.stageStatus.artifactFingerprint) || null,
    eventKey: input.eventKey || null,
    sessionRef: input.sessionRef || null,
    handoffHash: sha256(handoffText),
    ruleAnchorHash: input.ruleAnchorHash || null,
    createdAt: new Date().toISOString(),
    handoff: path.relative(projectRoot, handoffFile).split(path.sep).join('/'),
    record: null
  };
  const record = {
    schemaVersion: INDEX_VERSION,
    entry,
    stageStatus: input.stageStatus || null,
    sources: input.sources || [],
    artifactHashes: input.artifactHashes || artifactHashesFromStatus(projectRoot, input.stageStatus),
    rules: input.rules || [],
    session: input.session || null
  };
  const recordFile = path.join(dir, 'stage-record.json');
  fs.writeFileSync(recordFile, JSON.stringify(record, null, 2) + '\n', 'utf8');
  entry.record = path.relative(projectRoot, recordFile).split(path.sep).join('/');

  const index = readIndex(projectRoot);
  const key = [reqId, changeId, stage].join('/');
  index.entries = index.entries.filter((e) => [e.reqId, e.changeId, e.stage].join('/') !== key);
  index.entries.push(entry);
  writeIndex(projectRoot, index);
  return { dir, handoffFile, recordFile, entry };
}

function listStages(projectRoot, reqId, changeId) {
  return readIndex(projectRoot).entries.filter((e) =>
    (!reqId || e.reqId === reqId) && (!changeId || e.changeId === changeId));
}

/** 取最近一次已落盘的 Handoff 文本（Compaction 兜底与核验用） */
function readLatestHandoff(projectRoot, reqId, changeId) {
  const entries = listStages(projectRoot, reqId, changeId);
  if (!entries.length) return null;
  const last = entries[entries.length - 1];
  const file = path.join(path.resolve(projectRoot), last.handoff);
  if (!fs.existsSync(file)) return null;
  return { entry: last, text: fs.readFileSync(file, 'utf8'), file };
}

/** 运行时快照（临时产物，不进 Git） */
function writeRuntimeSnapshot(input) {
  const dir = path.join(tmpRoot(), input.reqId || 'no-req', input.changeId || 'no-change', input.stage || 'no-stage');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, (input.name || 'snapshot') + '.json');
  fs.writeFileSync(file, JSON.stringify(input.data || {}, null, 2) + '\n', 'utf8');
  return file;
}

module.exports = {
  INDEX_VERSION, tmpRoot, contextRoot, stageDir, indexPath, readIndex, writeIndex,
  artifactHashesFromStatus, persistStage, listStages, readLatestHandoff, writeRuntimeSnapshot
};
