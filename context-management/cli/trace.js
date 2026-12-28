'use strict';

/**
 * 运行时追溯锚解析（Context Management V1.1 / 2.10.1）。
 *
 * REQ ID、Confluence URL/版本、OpenSpec Change 都是研发流程的产物，
 * 不是 OpenCode 启动时的静态配置。本模块在每次阶段完成事件现场解析：
 *   - changeId：来自 `openspec list --json` 的活跃 Change（权威 CLI 事实）；
 *   - reqId / confluenceUrl / confluenceVersion：来自对应 Change 的
 *     `proposal.md`「追溯与需求信息」必填行（与 requirement-fetch 的输出同源）；
 *   - options 仅作显式覆盖与多 Change 消歧，不作为常规必需输入。
 *
 * 0 个活跃 Change → 若存在 requirement 阶段的可追溯结论产物（PASS 且追溯字段齐全），
 *   从该产物解析追溯锚（changeId 为 null，流程尚未进入 Proposal）；否则 BLOCKED
 *   （静默等待，不猜、不回溯已归档变更）；
 * 多个活跃 Change → 需 options.changeId 或 options.reqId 唯一匹配，否则 BLOCKED。
 * 不调 Confluence MCP、不调模型、不读聊天记录/会话摘要、不用 mtime 猜目录。
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const REQ_PATTERN = /REQ-\d{8}-\d{3}/;
const REQUIRED = ['reqId', 'changeId', 'confluenceUrl', 'confluenceVersion'];
const PROPOSAL_FIELDS = ['reqId', 'confluenceUrl', 'confluenceVersion'];

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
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

function fieldLine(text, key) {
  const re = new RegExp('^- \\*\\*' + key + '\\*\\*[：:]\\s*(.+)$', 'm');
  const m = text.match(re);
  return m ? m[1].trim() : null;
}

function parseReqId(line) {
  if (!line) return null;
  const m = line.match(REQ_PATTERN);
  return m ? m[0] : null;
}

function parseConfluence(line) {
  if (!line) return { url: null, version: null };
  const u = line.match(/https?:\/\/[^\s｜|]+/);
  const url = u ? u[0].replace(/[，,、）)]+$/, '') : null;
  const tail = line.split(/[｜|]/).slice(1).join('|') || line;
  const v = tail.match(/(?:^|[^\w])(v\d+(?:\.\d+)*)\b/i);
  return { url, version: v ? v[1] : null };
}

function parseLevel(text) {
  const m = text.match(/^- \*\*变更分级\*\*[：:].*\b(L1|L2)\b/m);
  return m ? m[1] : null;
}

function proposalPath(projectRoot, changeId) {
  return path.join(projectRoot, 'openspec', 'changes', String(changeId), 'proposal.md');
}

function readProposal(projectRoot, changeId) {
  const file = proposalPath(projectRoot, changeId);
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  return { file, text, sha256: sha256(text), rel: path.relative(projectRoot, file).split(path.sep).join('/') };
}

/** requirement 阶段早于 OpenSpec Change 创建：追溯锚来自 Main 收录的评审结论产物 */
function readRequirementEvidence(projectRoot, evidenceFile) {
  const candidates = evidenceFile
    ? [path.resolve(projectRoot, evidenceFile)]
    : [
        path.join(projectRoot, '.ai-standard', 'local', 'context', 'evidence', 'requirement.json'),
        path.join(projectRoot, '.ai-standard', 'local', 'context', 'evidence', 'requirement.md')
      ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    let data = {};
    if (file.endsWith('.json')) {
      try { data = JSON.parse(text) || {}; } catch (_) { data = {}; }
    }
    const field = (key) => {
      if (data[key]) return String(data[key]).trim();
      const m = text.match(new RegExp('^- \\*\\*' + key + '\\*\\*[：:]\\s*(.+)$', 'm'));
      return m ? m[1].trim() : null;
    };
    const conclusion = field('conclusion')
      || (text.match(/(?:结论|conclusion)\s*[:：]\s*(PASS|FAIL|NEEDS_HUMAN_REVIEW|BLOCKED)/) || [])[1]
      || null;
    return {
      file, text, sha256: sha256(text),
      rel: path.relative(projectRoot, file).split(path.sep).join('/'),
      conclusion,
      reqId: parseReqId(field('reqId') || field('REQ ID')),
      confluenceLine: field('confluenceUrl') || field('Confluence PRD 链接与版本'),
      confluenceVersion: field('confluenceVersion'),
      decisionSection: field('decisionSection'),
      level: field('level')
    };
  }
  return null;
}

/** options 仅作显式覆盖与消歧，不成为常规必需输入 */
function applyOverrides(trace, options, sources) {
  const overridden = [];
  for (const key of ['reqId', 'confluenceUrl', 'confluenceVersion', 'decisionSection', 'level']) {
    if (options[key]) {
      trace[key] = options[key];
      overridden.push(key);
    }
  }
  if (overridden.length) sources.push('options 显式覆盖：' + overridden.join(', '));
  return trace;
}

function result(conclusion, reasons, extra) {
  return Object.assign({
    conclusion,
    reasons,
    reqId: null,
    changeId: null,
    confluenceUrl: null,
    confluenceVersion: null,
    decisionSection: null,
    level: null,
    activeChanges: [],
    proposalFile: null,
    proposalSha256: null,
    sources: [],
    sourceDetails: {}
  }, extra || {});
}

/** 流程尚未进入 Proposal（或 openspec CLI 尚不可用）时，仅从 requirement 结论产物解析追溯锚 */
function traceFromRequirementEvidence(projectRoot, options, sources, sourceDetails, activeChanges) {
  if (options.changeId) return null;
  const ev = readRequirementEvidence(projectRoot, options.evidenceFile);
  if (!ev || ev.conclusion !== 'PASS') return null;
  const conf = parseConfluence(ev.confluenceLine);
  const trace = applyOverrides({
    reqId: ev.reqId,
    confluenceUrl: conf.url || (ev.confluenceLine && /^https?:\/\//.test(ev.confluenceLine) ? ev.confluenceLine : null),
    confluenceVersion: ev.confluenceVersion || conf.version,
    decisionSection: ev.decisionSection,
    level: ev.level || 'L2'
  }, options, sources);
  const absent = PROPOSAL_FIELDS.filter((k) => !trace[k]);
  if (absent.length) {
    return result('BLOCKED', ['requirement 结论产物追溯字段缺失：' + absent.join(', ') + '（不得编造）'],
      { activeChanges, sources });
  }
  sources.push(ev.rel + '@sha256:' + ev.sha256.slice(0, 16));
  sourceDetails.requirementEvidence = { path: ev.rel, sha256: ev.sha256, conclusion: ev.conclusion };
  return result('PASS', [], Object.assign({
    activeChanges, changeId: null, changeStatus: 'not-created-before-proposal',
    sources, sourceDetails
  }, trace));
}

/**
 * 现场解析当前权威追溯锚。
 * @param {object} input { projectRoot, options }
 * @returns {object} 标准结论对象 + 追溯锚字段 + 出处清单
 */
function resolveTrace(input) {
  const projectRoot = path.resolve((input && input.projectRoot) || process.cwd());
  const options = (input && input.options) || {};
  const sources = [];
  const sourceDetails = {};

  const listed = runOpenSpec(projectRoot, ['list', '--json']);
  if (!listed.ok) {
    return traceFromRequirementEvidence(projectRoot, options, sources, sourceDetails, [])
      || result('BLOCKED', ['openspec list --json 不可用：' + listed.error]);
  }
  const data = parseJson(listed.out);
  if (!data || !Array.isArray(data.changes)) {
    return traceFromRequirementEvidence(projectRoot, options, sources, sourceDetails, [])
      || result('BLOCKED', ['openspec list --json 未返回 changes 列表']);
  }
  const activeChanges = data.changes.filter((c) => c && c.name && !c.archived);
  sources.push('openspec list --json（活跃 Change：' + (activeChanges.map((c) => c.name).join(', ') || '无') + '）');
  sourceDetails.openspecList = { command: 'openspec list --json', changes: activeChanges.map((c) => c.name) };

  if (activeChanges.length === 0) {
    return traceFromRequirementEvidence(projectRoot, options, sources, sourceDetails, activeChanges)
      || result('BLOCKED', ['无活跃 OpenSpec Change（流程尚未进入 Proposal 或已归档，静默等待，不猜测）'],
        { activeChanges, sources });
  }

  let changeId = null;
  if (options.changeId) {
    const hit = activeChanges.find((c) => c.name === options.changeId);
    if (!hit) {
      return result('BLOCKED', ['options.changeId 不在活跃 Change 列表中：' + options.changeId],
        { activeChanges, sources });
    }
    changeId = hit.name;
    sources.push('options.changeId 指定活跃 Change：' + changeId);
  } else if (activeChanges.length === 1) {
    changeId = activeChanges[0].name;
  } else {
    // 多个活跃 Change（例如跨仓 -fe / -be）：按 proposal.md 的必填 REQ ID 唯一匹配，
    // 不按 mtime / 目录顺序猜测。
    const candidates = [];
    for (const c of activeChanges) {
      const p = readProposal(projectRoot, c.name);
      const req = p ? parseReqId(fieldLine(p.text, 'REQ ID')) : null;
      candidates.push({ name: c.name, reqId: req, proposal: p });
    }
    const matched = options.reqId
      ? candidates.filter((c) => c.reqId === options.reqId)
      : candidates.filter((c) => c.reqId);
    if (matched.length !== 1) {
      return result('BLOCKED', [
        '存在 ' + activeChanges.length + ' 个活跃 Change，无法唯一确定当前 Change；'
        + '请显式指定 options.changeId 或 options.reqId（不按修改时间猜测）'
      ], { activeChanges, sources });
    }
    changeId = matched[0].name;
    sources.push('多活跃 Change 消歧：' + changeId + '（proposal.md REQ ID 唯一匹配）');
  }

  const proposal = readProposal(projectRoot, changeId);
  if (!proposal) {
    return result('BLOCKED', ['缺少权威工件 proposal.md：' + proposalPath(projectRoot, changeId)],
      { activeChanges, changeId, sources });
  }
  sources.push(proposal.rel + '@sha256:' + proposal.sha256.slice(0, 16));
  sourceDetails.proposal = { path: proposal.rel, sha256: proposal.sha256, fields: ['REQ ID', 'Confluence PRD 链接与版本'] };

  const reqLine = fieldLine(proposal.text, 'REQ ID');
  const confLine = fieldLine(proposal.text, 'Confluence PRD 链接与版本');
  const conf = parseConfluence(confLine);
  const trace = {
    reqId: parseReqId(reqLine),
    confluenceUrl: conf.url,
    confluenceVersion: conf.version,
    decisionSection: null,
    level: parseLevel(proposal.text) || 'L2'
  };
  const missing = [];
  if (!trace.reqId) missing.push('proposal.md 的 **REQ ID** 无法解析');
  if (!trace.confluenceUrl) missing.push('proposal.md 的 **Confluence PRD 链接与版本** 缺少 URL');
  if (!trace.confluenceVersion) missing.push('proposal.md 的 **Confluence PRD 链接与版本** 缺少版本');
  if (missing.length) {
    return result('BLOCKED', missing, {
      activeChanges, changeId, proposalFile: proposal.file, proposalSha256: proposal.sha256,
      sources, sourceDetails
    });
  }

  applyOverrides(trace, options, sources);

  const absent = PROPOSAL_FIELDS.filter((k) => !trace[k]);
  if (absent.length) {
    return result('BLOCKED', ['追溯锚缺失：' + absent.join(', ') + '（不得编造）'], {
      activeChanges, changeId, proposalFile: proposal.file, proposalSha256: proposal.sha256,
      sources, sourceDetails
    });
  }

  return result('PASS', [], Object.assign({
    activeChanges, changeId, proposalFile: proposal.file, proposalSha256: proposal.sha256,
    sources, sourceDetails
  }, trace));
}

module.exports = {
  REQ_PATTERN, REQUIRED, sha256, runOpenSpec, parseJson,
  fieldLine, parseReqId, parseConfluence, parseLevel, readRequirementEvidence, resolveTrace
};
