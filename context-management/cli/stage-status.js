'use strict';

/**
 * 阶段完成检查机制（Context Management V1.0）。
 *
 * 判定分两层：
 *  1. 运行时候选信号由 OpenCode 插件通过 event.subscribe 捕获，本模块不监听事件；
 *  2. 是否「阶段完成」只看权威事实：openspec status --json 的 artifact 状态与依赖，
 *     以及非 OpenSpec 阶段的可追溯结论产物。绝不靠聊天记录、会话摘要或 AI 推测判定。
 *
 * 本模块只读，不修改 OpenSpec Schema / 阶段依赖 / 工件，也不调用模型。
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const OPEN_SPEC_STAGES = ['proposal', 'specs', 'design', 'tasks', 'apply'];
// 非 OpenSpec 阶段：以可追溯结论产物判据；requirement 早于 OpenSpec Change 创建
const EVIDENCE_STAGES = ['requirement', 'verification', 'review'];
const STAGES = ['requirement'].concat(OPEN_SPEC_STAGES, ['verification', 'review', 'archive']);
const CONCLUSIONS = ['PASS', 'FAIL', 'NEEDS_HUMAN_REVIEW', 'BLOCKED'];

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** 幂等事件键：同一 REQ / Change / 阶段 / 工件指纹只触发一次交接 */
function eventKey(input) {
  return sha256([
    input.reqId || 'no-req', input.change || 'no-change', input.stage || 'no-stage',
    input.artifactFingerprint || 'no-fingerprint'
  ].join('\u0001')).slice(0, 24);
}

function runOpenSpec(projectRoot, args) {
  try {
    const out = execFileSync('openspec', args, {
      cwd: projectRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000
    });
    return { ok: true, out };
  } catch (e) {
    return { ok: false, error: (e.stderr || e.message || String(e)).toString().trim().slice(0, 400) };
  }
}

function parseJson(out) {
  const start = out.indexOf('{');
  if (start === -1) return null;
  try { return JSON.parse(out.slice(start)); } catch (_) { return null; }
}

/** 读取 openspec status --json；CLI 不可用时返回 BLOCKED 而不是猜测 */
function readStatus(projectRoot, change) {
  const args = ['status', '--json'];
  if (change) args.push('--change', change);
  const r = runOpenSpec(projectRoot, args);
  if (!r.ok) return { conclusion: 'BLOCKED', reasons: ['openspec status 不可用：' + r.error] };
  const data = parseJson(r.out);
  if (!data || !Array.isArray(data.artifacts)) {
    return { conclusion: 'BLOCKED', reasons: ['openspec status --json 未返回 artifacts'] };
  }
  return { conclusion: 'PASS', data };
}

function artifactMap(status) {
  const map = {};
  for (const a of status.artifacts) map[a.id] = a;
  return map;
}

/** 工件指纹：路径 + 内容哈希，保证「文件改了」才算新事件 */
function artifactFingerprint(projectRoot, status) {
  const parts = [];
  const paths = status.artifactPaths || {};
  for (const id of Object.keys(paths).sort()) {
    const entry = paths[id] || {};
    for (const file of (entry.existingOutputPaths || []).sort()) {
      let hash = 'missing';
      try { hash = sha256(fs.readFileSync(file)); } catch (_) { /* 不可读时保留标记 */ }
      parts.push(id + ':' + path.relative(projectRoot, file).split(path.sep).join('/') + ':' + hash);
    }
  }
  return sha256(parts.join('\n')).slice(0, 24);
}

/** 非 OpenSpec 阶段：只读可追溯结论产物，缺证据即 BLOCKED / NEEDS_HUMAN_REVIEW */
function readEvidence(projectRoot, stage, evidenceFile) {
  const candidates = evidenceFile
    ? [path.resolve(projectRoot, evidenceFile)]
    : [
        path.join(projectRoot, '.ai-standard', 'local', 'context', 'evidence', stage + '.json'),
        path.join(projectRoot, '.ai-standard', 'local', 'context', 'evidence', stage + '.md')
      ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    let conclusion = null;
    let data = null;
    if (file.endsWith('.json')) {
      try {
        data = JSON.parse(text);
        conclusion = data.conclusion || null;
      } catch (_) { /* 落到文本判定 */ }
    }
    if (!conclusion) {
      const m = text.match(/(?:结论|conclusion)\s*[:：]\s*(PASS|FAIL|NEEDS_HUMAN_REVIEW|BLOCKED)/);
      conclusion = m ? m[1] : null;
    }
    return { file, conclusion: conclusion || 'NEEDS_HUMAN_REVIEW', text, data, fingerprint: sha256(text).slice(0, 24) };
  }
  return { conclusion: 'BLOCKED', reasons: ['缺少可追溯结论产物：' + stage] };
}

/**
 * 判定单个阶段是否完成。
 * @param {object} input { projectRoot, change, stage, level, evidenceFile, statusJson }
 * @returns {object} 标准结论对象，供 handoff / plugin / CLI 共用
 */
function stageStatus(input) {
  const projectRoot = path.resolve(input.projectRoot || process.cwd());
  const stage = input.stage;
  const change = input.change || null;
  const result = {
    conclusion: 'BLOCKED',
    stage,
    change,
    level: input.level || 'L2',
    reasons: [],
    sources: [],
    artifacts: {},
    artifactPaths: {},
    artifactFingerprint: null
  };

  if (!STAGES.includes(stage)) {
    result.reasons.push('未知阶段：' + stage + '（V1.0 支持 ' + STAGES.join(' / ') + '）');
    return result;
  }

  if (EVIDENCE_STAGES.includes(stage)) {
    const ev = readEvidence(projectRoot, stage, input.evidenceFile);
    result.conclusion = ev.file ? (CONCLUSIONS.includes(ev.conclusion) ? ev.conclusion : 'NEEDS_HUMAN_REVIEW') : ev.conclusion;
    result.reasons = ev.reasons || [];
    if (ev.file) {
      result.sources.push(ev.file);
      // 证据内容变化即视为新事件，避免 eventKey 恒为 no-fingerprint 导致证据更新被去重吞掉
      result.artifactFingerprint = ev.fingerprint;
    }
    if (ev.conclusion === 'PASS') result.sources.push('可追溯结论产物 ' + stage);
    return result;
  }

  const read = input.statusJson ? { conclusion: 'PASS', data: input.statusJson } : readStatus(projectRoot, change);
  if (read.conclusion !== 'PASS') {
    result.conclusion = read.conclusion;
    result.reasons = read.reasons;
    return result;
  }
  const status = read.data;
  const map = artifactMap(status);
  result.artifacts = Object.fromEntries(Object.entries(map).map(([k, v]) => [k, v.status]));
  result.artifactPaths = status.artifactPaths || {};
  result.artifactFingerprint = artifactFingerprint(projectRoot, status);
  result.sources.push('openspec status --json' + (change ? ' --change ' + change : ''));

  if (stage === 'archive') {
    result.conclusion = status.isComplete ? 'PASS' : 'BLOCKED';
    if (!status.isComplete) result.reasons.push('变更未完成，不可归档交接');
    return result;
  }

  if (stage === 'apply') {
    const required = status.applyRequires || ['tasks'];
    const missing = required.filter((id) => !map[id] || map[id].status !== 'done');
    result.conclusion = missing.length ? 'BLOCKED' : 'PASS';
    if (missing.length) result.reasons.push('apply 前置工件未完成：' + missing.join(', '));
    return result;
  }

  const artifact = map[stage];
  if (!artifact) {
    result.conclusion = 'BLOCKED';
    result.reasons.push('Schema 中不存在工件 ' + stage);
    return result;
  }
  if (artifact.status !== 'done') {
    result.conclusion = 'BLOCKED';
    result.reasons.push('工件 ' + stage + ' 状态为 ' + artifact.status);
    return result;
  }
  const reqs = artifact.requires || [];
  const unmet = reqs.filter((id) => !map[id] || map[id].status !== 'done');
  if (unmet.length) {
    result.conclusion = 'NEEDS_HUMAN_REVIEW';
    result.reasons.push('依赖工件未完成：' + unmet.join(', '));
    return result;
  }
  const outputs = (status.artifactPaths && status.artifactPaths[stage] || {}).existingOutputPaths || [];
  if (!outputs.length) {
    result.conclusion = 'NEEDS_HUMAN_REVIEW';
    result.reasons.push('工件状态为 done 但无落盘产物');
    return result;
  }
  result.conclusion = 'PASS';
  result.reasons.push('工件 ' + stage + ' 已完成且依赖满足');
  return result;
}

/** 扫描所有阶段，返回本轮新完成的阶段（供插件在回合结束事件上批量判定） */
function completedStages(input) {
  const out = [];
  for (const stage of STAGES) {
    const r = stageStatus({ ...input, stage });
    if (r.conclusion === 'PASS') out.push(r);
  }
  return out;
}

/** L1 简化口径：只保留结论产物边界（含需求与评审），不做 OpenSpec 工件判定 */
function stagesForLevel(level) {
  return level === 'L1' ? EVIDENCE_STAGES.slice() : STAGES.filter((s) => s !== 'archive');
}

module.exports = {
  STAGES, OPEN_SPEC_STAGES, EVIDENCE_STAGES, CONCLUSIONS,
  sha256, eventKey, readStatus, readEvidence, artifactFingerprint, stageStatus, completedStages, stagesForLevel
};
