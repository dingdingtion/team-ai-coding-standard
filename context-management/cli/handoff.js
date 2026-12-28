'use strict';

/**
 * 统一 Stage Context Handoff 模板 V1.0 的渲染、解析与校验。
 *
 * 硬约束（需求 8）：已确认业务规则以「不可变只读引用」形式承载，
 * 只记录规则 ID + Confluence 权威出处 + 版本 + 精确指针 + 确认状态，
 * 不写规则的改写/归纳/推断文本；压缩与摘要不得改动该区域，
 * 一致性由 ruleAnchorHash 与 handoffHash 双重校验。
 */
const crypto = require('crypto');

const TEMPLATE_VERSION = '1.0';
const SECTIONS = [
  '## 0. 交接标识',
  '## 1. 追溯锚（不可变、必填、逐项带出处）',
  '## 2. 已确认业务规则（IMMUTABLE 只读引用区）',
  '## 3. 已确认决策与未确认事项',
  '## 4. 当前状态与下一步',
  '## 5. 来源与结论口径',
  '## 6. 校验'
];
const REQUIRED_TRACE = ['reqId', 'confluenceUrl', 'confluenceVersion', 'changeId', 'schema', 'level', 'stage'];
const CONCLUSIONS = ['PASS', 'FAIL', 'NEEDS_HUMAN_REVIEW', 'BLOCKED'];
// requirement 阶段早于 openspec new change；changeId 必须显式说明未创建，不得留空或编造
const PENDING_CHANGE_TEXT = 'N/A（尚未创建 Change，进入 Proposal 阶段时由 openspec new change 创建）';
const PRE_PROPOSAL_STAGES = ['requirement'];

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/** 规范化规则数组：只取五个只读引用字段，排序后哈希 */
function normalizeRules(rules) {
  return (rules || []).map((r) => ({
    ruleId: String(r.ruleId || ''),
    source: String(r.source || ''),
    version: String(r.version || ''),
    pointer: String(r.pointer || ''),
    confirmed: String(r.confirmed || '人工确认')
  })).sort((a, b) => a.ruleId.localeCompare(b.ruleId));
}

function ruleAnchorHash(rules) {
  return sha256(JSON.stringify(normalizeRules(rules)));
}

function parseField(text, key) {
  const re = new RegExp('^- \\*\\*' + key + '\\*\\*[：:]\\s*(.*)$', 'm');
  const m = text.match(re);
  return m ? m[1].trim() : null;
}

function section(text, index) {
  const head = SECTIONS[index];
  const start = text.indexOf(head);
  if (start === -1) return '';
  const next = SECTIONS.slice(index + 1).map((h) => text.indexOf(h, start + head.length)).filter((i) => i > start);
  const end = next.length ? Math.min(...next) : text.length;
  return text.slice(start, end);
}

/** 校验哈希只覆盖 0–5 节正文，第 6 节可填入哈希值而不影响重算 */
function bodyForHash(text) {
  return text.slice(0, text.indexOf(SECTIONS[6]) === -1 ? text.length : text.indexOf(SECTIONS[6])).trim();
}

function handoffHash(text) {
  return sha256(bodyForHash(text));
}

/** 解析规则锚区（- <ruleId> | <source> | <version> | <pointer> | <confirmed>） */
function parseRules(text) {
  const sec = section(text, 2);
  const rules = [];
  for (const line of sec.split('\n')) {
    const m = line.match(/^-\s+`?([^`|\s][^`|]*?)`?\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*$/);
    if (m) rules.push({ ruleId: m[1].trim(), source: m[2].trim(), version: m[3].trim(), pointer: m[4].trim(), confirmed: m[5].trim() });
  }
  return rules;
}

function listItems(text) {
  return text.split('\n').filter((l) => /^\s*-\s+\S/.test(l)).map((l) => l.replace(/^\s*-\s+/, '').trim());
}

function line(key, value) {
  return '- **' + key + '**：' + (value == null || value === '' ? 'N/A' : String(value));
}

/**
 * 生成 Handoff 文本（确定性渲染，不调用模型）。
 * @param {object} input { reqId, confluenceUrl, confluenceVersion, decisionSection, changeId, schema,
 *   level, stage, fromStage, toStage, strategy, artifactPaths, artifactHashes, commitIds, mrRefs, ciStatus,
 *   rules, confirmedDecisions, pendingClarifications, completed, todo, scope, forbidden, nextEntry,
 *   sources, conclusion, note }
 */
function buildHandoff(input) {
  const now = input.createdAt || new Date().toISOString();
  const rules = normalizeRules(input.rules);
  const trace = input.trace || {};
  const out = [];
  out.push('# Stage Context Handoff (V1.0)', '');
  out.push(SECTIONS[0], '');
  out.push(line('handoffId', input.handoffId || 'hdo-' + sha256(JSON.stringify({ reqId: input.reqId, changeId: input.changeId, stage: input.stage, now })).slice(0, 16)));
  out.push(line('templateVersion', TEMPLATE_VERSION));
  out.push(line('createdAt', now));
  out.push(line('fromStage', input.fromStage || input.stage));
  out.push(line('toStage', input.toStage || 'N/A'));
  out.push(line('strategy', input.strategy || 'new-session'));
  out.push(line('sessionRef', input.sessionRef || 'N/A（不继承上一会话历史）'));
  out.push('');
  out.push(SECTIONS[1], '');
  out.push(line('reqId', input.reqId));
  out.push(line('confluenceUrl', input.confluenceUrl));
  out.push(line('confluenceVersion', input.confluenceVersion));
  out.push(line('decisionSection', input.decisionSection || '需求评审与决策记录 5.1–5.4'));
  out.push(line('changeId', input.changeId || PENDING_CHANGE_TEXT));
  out.push(line('schema', input.schema || 'team-spec-driven'));
  out.push(line('level', input.level || 'L2'));
  out.push(line('stage', input.stage));
  out.push(line('artifactPaths', (input.artifactPaths || []).join(' ; ') || 'N/A'));
  out.push(line('artifactHashes', (input.artifactHashes || []).join(' ; ') || 'N/A'));
  out.push(line('commitIds', (input.commitIds || []).join(' ; ') || 'N/A'));
  out.push(line('mrRefs', (input.mrRefs || []).join(' ; ') || 'N/A'));
  out.push(line('ciStatus', input.ciStatus || 'N/A'));
  out.push('');
  out.push(SECTIONS[2], '');
  out.push('> 只读引用区：不得改写、归纳、合并、推断或删除；只记录权威出处 + 版本 + 精确指针。压缩/摘要须原样保留本区并校验 ruleAnchorHash。', '');
  if (rules.length) {
    for (const r of rules) out.push('- ' + r.ruleId + ' | ' + r.source + ' | ' + r.version + ' | ' + r.pointer + ' | ' + r.confirmed);
  } else {
    out.push('- N/A（无已确认业务规则；不得据此推测规则）');
  }
  out.push('');
  out.push(SECTIONS[3], '');
  out.push('**已确认决策**', '');
  for (const d of (input.confirmedDecisions || [])) out.push('- ' + d);
  if (!(input.confirmedDecisions || []).length) out.push('- N/A');
  out.push('', '**未确认事项**', '');
  for (const p of (input.pendingClarifications || [])) out.push('- ' + p);
  if (!(input.pendingClarifications || []).length) out.push('- N/A');
  out.push('');
  out.push(SECTIONS[4], '');
  out.push(line('已完成', (input.completed || []).join(' ; ') || 'N/A'));
  out.push(line('待办', (input.todo || []).join(' ; ') || 'N/A'));
  out.push(line('工作区改动', input.workspaceChanges || 'N/A'));
  out.push(line('最近提交 / CI', input.recentStatus || input.ciStatus || 'N/A'));
  out.push(line('本次范围', input.scope || 'N/A'));
  out.push(line('禁止事项', input.forbidden || '不得自行确定/修改业务规则；不得继承上一会话历史'));
  out.push(line('下一阶段入口', input.nextEntry || 'N/A'));
  out.push('');
  out.push(SECTIONS[5], '');
  for (const s of (input.sources || ['openspec status --json'])) out.push('- ' + s);
  out.push(line('conclusion', CONCLUSIONS.includes(input.conclusion) ? input.conclusion : 'NEEDS_HUMAN_REVIEW'));
  out.push('- 聊天记录、上一轮会话摘要、AI 推测、历史实现、落盘日志与临时产物仅作线索，行动前须回权威来源核验（§8.1 / §8.3）。');
  if (input.note) out.push('- ' + input.note);
  const bodyHash = sha256(out.join('\n').trim());
  out.push('');
  out.push(SECTIONS[6], '');
  out.push(line('handoffHash', bodyHash));
  out.push(line('ruleAnchorHash', ruleAnchorHash(rules)));
  out.push(line('templateVersion', TEMPLATE_VERSION));
  out.push('- 校验命令：`npx ai-dev-standard context validate --file <handoff.md>`；不一致即 `BLOCKED`，停止换会话。');
  out.push('');
  return out.join('\n');
}

/** 校验 Handoff：必填字段、章节、结论口径与两个哈希 */
function validateHandoff(text) {
  const issues = [];
  for (let i = 0; i < SECTIONS.length; i++) {
    if (!text.includes(SECTIONS[i])) issues.push('缺少章节：' + SECTIONS[i]);
  }
  const version = parseField(text, 'templateVersion');
  if (version !== TEMPLATE_VERSION) issues.push('templateVersion 不是 ' + TEMPLATE_VERSION);
  for (const key of REQUIRED_TRACE) {
    const value = parseField(text, key);
    if (!value || value === 'N/A') issues.push('追溯锚缺失：' + key);
  }
  const stage = parseField(text, 'stage');
  const changeId = parseField(text, 'changeId');
  if (changeId && changeId.startsWith('N/A（') && !PRE_PROPOSAL_STAGES.includes(stage)) {
    issues.push('changeId 未创建说明仅允许 ' + PRE_PROPOSAL_STAGES.join(' / ') + ' 阶段');
  }
  const conclusion = parseField(text, 'conclusion');
  if (!CONCLUSIONS.includes(conclusion)) issues.push('结论口径非法：' + conclusion);
  const rules = parseRules(text);
  const anchor = parseField(text, 'ruleAnchorHash');
  if (anchor !== ruleAnchorHash(rules)) issues.push('ruleAnchorHash 不一致：已确认业务规则可能被改写');
  const hash = parseField(text, 'handoffHash');
  if (hash !== handoffHash(text)) issues.push('handoffHash 不一致：交接产物被修改');
  return { conclusion: issues.length ? 'BLOCKED' : 'PASS', issues, rules, trace: Object.fromEntries(REQUIRED_TRACE.map((k) => [k, parseField(text, k)])) };
}

/** 新 Session 注入最小集：0–5 节，去掉校验区与任何历史输出，并显式声明不继承历史 */
function minimalInjection(text) {
  const idx = text.indexOf(SECTIONS[6]);
  const body = (idx === -1 ? text : text.slice(0, idx)).trim();
  return body + '\n\n> 本会话只接收上述阶段交接最小集，不继承之前 Session 的完整历史；先读交接产物，再按 §8.1 回权威来源逐项核验。\n';
}

/** Compaction 的确定性摘要：由已校验 Handoff 机械生成，不经过模型，不改写规则锚 */
function deterministicSummary(text) {
  const check = validateHandoff(text);
  if (check.conclusion !== 'PASS') throw new Error('Handoff 校验未通过，禁止生成压缩摘要：' + check.issues.join('；'));
  const trace = REQUIRED_TRACE.map((k) => k + '=' + parseField(text, k)).join(' | ');
  const rules = parseRules(text).map((r) => r.ruleId + '@' + r.source + '@' + r.version + '@' + r.pointer).join('\n');
  return [
    '【阶段交接确定性摘要（Context Management V1.0）】',
    '本摘要由持久化 Stage Context Handoff 逐字段生成，不经过模型改写；已确认业务规则以只读引用原样保留。',
    '追溯锚：' + trace,
    '已确认业务规则（IMMUTABLE 只读引用）：',
    rules || 'N/A',
    '结论口径：' + parseField(text, 'conclusion'),
    '状态与下一步：见持久化交接产物；聊天记录与历史输出不得作为依据。'
  ].join('\n');
}

module.exports = {
  TEMPLATE_VERSION, SECTIONS, REQUIRED_TRACE, CONCLUSIONS, PENDING_CHANGE_TEXT, PRE_PROPOSAL_STAGES,
  sha256, normalizeRules, ruleAnchorHash, parseField, section, parseRules, listItems,
  bodyForHash, handoffHash, buildHandoff, validateHandoff, minimalInjection, deterministicSummary
};
