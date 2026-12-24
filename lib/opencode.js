'use strict';

/**
 * OpenCode Agent 定义、Skill 注册、Confluence MCP 与 opencode.jsonc 接入。
 * 基线文件位于 standard/opencode/agents/，按 OpenCode 约定安装到项目 .opencode/agents/。
 * 团队 Skill 落在 .ai-standard/skills/（V1.2 §3），OpenCode 不自动发现该目录，
 * 因此通过 opencode.jsonc 的 skills 数组显式注册。
 * Confluence 通过官方 Atlassian Cloud MCP v2 远程端点接入；OAuth 凭据由用户自行授权，不写入项目。
 */
const path = require('path');
const paths = require('./paths');
const u = require('./utils');
const manifest = require('./manifest');

/** 注册给 OpenCode 的团队 Skill 源目录（相对运行 OpenCode 的工作目录） */
const SKILL_SOURCE = './.ai-standard/skills';

/** 注册给 OpenCode 自动加载的团队规范正文；OpenCode 不会解析 AGENTS.md 内的文件引用，必须用 instructions */
const INSTRUCTION_SOURCE = './.ai-standard/agents-rules.md';

/**
 * 平台侧工具输出兜底上限（OpenCode tool_output.max_lines / max_bytes，默认 2000 / 51200）。
 * 仅作偶发失控的安全网，不能替代 agents-rules.md §7 的工具结果纪律。
 */
const TOOL_OUTPUT_LIMITS = { max_lines: 1200, max_bytes: 40960 };

function confluenceMcp() {
  const m = paths.meta().confluenceMcp || {};
  return {
    name: m.name || 'atlassian',
    url: m.url || 'https://mcp.atlassian.com/v2/mcp'
  };
}

function agentFiles() {
  // 外部基线还包含项目本地 OpenSpec schema，这里只取 OpenCode Agent 定义
  return manifest.externalBaselineFiles().filter((rel) => rel.startsWith(manifest.EXTERNAL_PREFIX));
}

/** 基线 Agent 名单（main 优先，其余按字母序），供 init / sync 共用，避免顺序随目录遍历变化 */
function agentNames() {
  const names = agentFiles().map((rel) => path.basename(rel, '.md')).sort();
  return names.includes('main') ? ['main', ...names.filter((n) => n !== 'main')] : names;
}

function installAgents(projectRoot) {
  const copied = [];
  for (const rel of agentFiles()) {
    const dest = manifest.destOfExternal(rel);
    u.copyFile(path.join(paths.baselineDir(), rel), path.join(projectRoot, dest));
    copied.push(dest);
  }
  return copied;
}

/** 跳过字符串与注释，找到与 openIndex 配对的括号位置 */
function findClose(text, openIndex, openChar, closeChar) {
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = openIndex; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (lineComment) { if (ch === '\n') lineComment = false; continue; }
    if (blockComment) { if (ch === '*' && next === '/') { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '/' && next === '/') { lineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { blockComment = true; i++; continue; }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** 在已有 JSONC 的 skills 数组末尾追加团队 Skill 源；保留项目原有条目与注释 */
function appendSkillSource(text) {
  const re = /("skills"\s*:\s*\[)([^\]]*)(\])/;
  const m = re.exec(text);
  if (!m) {
    const idx = text.lastIndexOf('}');
    if (idx === -1) return { text, action: 'unsupported' };
    const trimmed = text.slice(0, idx).trimEnd();
    const last = trimmed[trimmed.length - 1];
    const needsComma = !!last && last !== ',' && last !== '{' && last !== '[';
    return {
      text: trimmed + (needsComma ? ',\n' : '\n') + '  "skills": ["' + SKILL_SOURCE + '"]\n' + text.slice(idx),
      action: 'added'
    };
  }
  if (/\.ai-standard\/skills/.test(m[2])) return { text, action: 'unchanged' };
  const multiline = m[2].includes('\n');
  const base = m[2].trimEnd();
  const comma = base && !base.endsWith(',') ? ',' : '';
  const rebuilt = m[1] + base + comma + (multiline ? '\n    ' : ' ') +
    '"' + SKILL_SOURCE + '"' + (multiline ? '\n  ' : ' ') + m[3];
  return { text: text.slice(0, m.index) + rebuilt + text.slice(m.index + m[0].length), action: 'added' };
}

/** 确保项目配置显式注册 .ai-standard/skills/，供 OpenCode 发现团队 Skill */
function ensureSkillsSource(projectRoot) {
  const file = paths.opencodeConfigFile(projectRoot);
  if (!u.exists(file)) return { action: 'skipped', file };
  const result = appendSkillSource(u.readText(file));
  if (result.action === 'added' || result.action === 'unsupported') u.writeText(file, result.text);
  return { action: result.action, file };
}

/** 在已有 JSONC 的 instructions 数组末尾追加团队规范正文；保留项目原有条目与注释 */
function appendInstruction(text) {
  const re = /("instructions"\s*:\s*\[)([^\]]*)(\])/;
  const m = re.exec(text);
  if (!m) {
    const idx = text.lastIndexOf('}');
    if (idx === -1) return { text, action: 'unsupported' };
    const trimmed = text.slice(0, idx).trimEnd();
    const last = trimmed[trimmed.length - 1];
    const needsComma = !!last && last !== ',' && last !== '{' && last !== '[';
    return {
      text: trimmed + (needsComma ? ',\n' : '\n') + '  "instructions": ["' + INSTRUCTION_SOURCE + '"]\n' + text.slice(idx),
      action: 'added'
    };
  }
  if (/\.ai-standard\/agents-rules\.md/.test(m[2])) return { text, action: 'unchanged' };
  const multiline = m[2].includes('\n');
  const base = m[2].trimEnd();
  const comma = base && !base.endsWith(',') ? ',' : '';
  const rebuilt = m[1] + base + comma + (multiline ? '\n    ' : ' ') +
    '"' + INSTRUCTION_SOURCE + '"' + (multiline ? '\n  ' : ' ') + m[3];
  return { text: text.slice(0, m.index) + rebuilt + text.slice(m.index + m[0].length), action: 'added' };
}

/** 确保项目配置通过 instructions 自动加载团队规范正文，供 OpenCode 作为系统指令注入 */
function ensureInstruction(projectRoot) {
  const file = paths.opencodeConfigFile(projectRoot);
  if (!u.exists(file)) return { action: 'skipped', file };
  const result = appendInstruction(u.readText(file));
  if (result.action === 'added' || result.action === 'unsupported') u.writeText(file, result.text);
  return { action: result.action, file };
}

/** 在已有 JSONC 顶层追加 tool_output 兜底上限；项目已配置时尊重项目自定义值 */
function appendToolOutput(text) {
  if (/"tool_output"\s*:\s*\{/.test(text)) return { text, action: 'unchanged' };
  const idx = text.lastIndexOf('}');
  if (idx === -1) return { text, action: 'unsupported' };
  const trimmed = text.slice(0, idx).trimEnd();
  const last = trimmed[trimmed.length - 1];
  const needsComma = !!last && last !== ',' && last !== '{' && last !== '[';
  const block = '  "tool_output": { "max_lines": ' + TOOL_OUTPUT_LIMITS.max_lines +
    ', "max_bytes": ' + TOOL_OUTPUT_LIMITS.max_bytes + ' }';
  return {
    text: trimmed + (needsComma ? ',\n' : '\n') + block + '\n' + text.slice(idx),
    action: 'added'
  };
}

/** 确保项目配置带工具输出兜底上限；不覆盖项目已有的 tool_output 配置 */
function ensureToolOutput(projectRoot) {
  const file = paths.opencodeConfigFile(projectRoot);
  if (!u.exists(file)) return { action: 'skipped', file };
  const result = appendToolOutput(u.readText(file));
  if (result.action === 'added' || result.action === 'unsupported') u.writeText(file, result.text);
  return { action: result.action, file };
}

/** 返回 opencode.jsonc 中 mcp.servers 的对象体，找不到时返回 null */
function mcpServersBody(text) {
  const mcp = /"mcp"\s*:\s*\{/.exec(text);
  if (!mcp) return null;
  const mcpOpen = text.indexOf('{', mcp.index + mcp[0].length - 1);
  const mcpClose = findClose(text, mcpOpen, '{', '}');
  if (mcpOpen === -1 || mcpClose === -1) return null;
  const sm = /"servers"\s*:\s*\{/.exec(text.slice(mcpOpen, mcpClose + 1));
  if (!sm) return null;
  const serversOpen = mcpOpen + sm.index + sm[0].length - 1;
  const serversClose = findClose(text, serversOpen, '{', '}');
  if (serversClose === -1) return null;
  return { open: serversOpen, close: serversClose, body: text.slice(serversOpen + 1, serversClose) };
}

/** 在无 servers 的 mcp 对象内补上 servers 块；已有 servers 时在末尾追加 Atlassian 远程服务器 */
function appendConfluenceMcp(text) {
  const { name, url } = confluenceMcp();
  const entry = '"' + name + '": {\n        "type": "remote",\n        "url": "' + url + '"\n      }';
  const mcp = /"mcp"\s*:\s*\{/.exec(text);
  if (!mcp) {
    const idx = text.lastIndexOf('}');
    if (idx === -1) return { text, action: 'unsupported' };
    const trimmed = text.slice(0, idx).trimEnd();
    const last = trimmed[trimmed.length - 1];
    const needsComma = !!last && last !== ',' && last !== '{' && last !== '[';
    const block = '  "mcp": {\n    "servers": {\n      ' + entry + '\n    }\n  }';
    return { text: trimmed + (needsComma ? ',\n' : '\n') + block + '\n' + text.slice(idx), action: 'added' };
  }

  const mcpOpen = text.indexOf('{', mcp.index + mcp[0].length - 1);
  const mcpClose = findClose(text, mcpOpen, '{', '}');
  if (mcpOpen === -1 || mcpClose === -1) return { text, action: 'unsupported' };
  const sm = /"servers"\s*:\s*\{/.exec(text.slice(mcpOpen, mcpClose + 1));
  if (!sm) {
    const inner = text.slice(mcpOpen + 1, mcpClose).trimEnd();
    const comma = inner && !inner.endsWith(',') ? ',' : '';
    const body = inner + comma + '\n    "servers": {\n      ' + entry + '\n    }\n  ';
    return { text: text.slice(0, mcpOpen + 1) + body + text.slice(mcpClose), action: 'added' };
  }

  const servers = mcpServersBody(text);
  if (!servers) return { text, action: 'unsupported' };
  if (new RegExp('"' + name + '"\\s*:').test(servers.body)) return { text, action: 'unchanged' };
  const body = servers.body.trimEnd();
  const comma = body && !body.endsWith(',') ? ',' : '';
  const rebuilt = (body ? body + comma : '') + '\n      ' + entry + '\n    ';
  return {
    text: text.slice(0, servers.open + 1) + rebuilt + text.slice(servers.close),
    action: 'added'
  };
}

/** 确保项目配置注册 Confluence MCP；不写任何凭据，OAuth 由用户自行授权 */
function ensureConfluenceMcp(projectRoot) {
  const file = paths.opencodeConfigFile(projectRoot);
  if (!u.exists(file)) return { action: 'skipped', file };
  const result = appendConfluenceMcp(u.readText(file));
  if (result.action === 'added' || result.action === 'unsupported') u.writeText(file, result.text);
  return { action: result.action, file };
}

/** 在不破坏项目已有 JSONC（含注释）的前提下设置 default_agent: main，并注册团队 Skill、规范指令与 Confluence MCP */
function ensureConfig(projectRoot) {
  const file = paths.opencodeConfigFile(projectRoot);
  if (!u.exists(file)) {
    const { name, url } = confluenceMcp();
    u.writeText(file, JSON.stringify({
      $schema: 'https://opencode.ai/config.json',
      default_agent: 'main',
      skills: [SKILL_SOURCE],
      instructions: [INSTRUCTION_SOURCE],
      tool_output: TOOL_OUTPUT_LIMITS,
      mcp: { servers: { [name]: { type: 'remote', url } } }
    }, null, 2) + '\n');
    return { action: 'created', file, skillsAction: 'created', instructionAction: 'created', toolOutputAction: 'created', mcpAction: 'created' };
  }
  let text = u.readText(file);
  const existing = text.match(/"default_agent"\s*:\s*"([^"]+)"/);
  let action;
  if (existing) {
    action = existing[1] === 'main' ? 'unchanged' : 'kept-custom';
  } else {
    const idx = text.lastIndexOf('}');
    if (idx === -1) return { action: 'unsupported', file };
    const trimmed = text.slice(0, idx).trimEnd();
    const last = trimmed[trimmed.length - 1];
    const needsComma = !!last && last !== ',' && last !== '{' && last !== '[';
    text = trimmed + (needsComma ? ',\n' : '\n') + '  "default_agent": "main"\n' + text.slice(idx);
    u.writeText(file, text);
    action = 'updated';
  }
  const skills = ensureSkillsSource(projectRoot);
  const instruction = ensureInstruction(projectRoot);
  const toolOutput = ensureToolOutput(projectRoot);
  const mcp = ensureConfluenceMcp(projectRoot);
  return {
    action, file, value: existing ? existing[1] : 'main',
    skillsAction: skills.action, instructionAction: instruction.action,
    toolOutputAction: toolOutput.action, mcpAction: mcp.action
  };
}

/** 解析项目配置的 tool_output 具体值；只校验存在性会放过被放宽或填坏的上限 */
function parseToolOutput(text) {
  const m = /"tool_output"\s*:\s*\{([^}]*)\}/.exec(text);
  if (!m) return null;
  const lines = /"max_lines"\s*:\s*(\d+)/.exec(m[1]);
  const bytes = /"max_bytes"\s*:\s*(\d+)/.exec(m[1]);
  return {
    max_lines: lines ? Number(lines[1]) : null,
    max_bytes: bytes ? Number(bytes[1]) : null
  };
}

/** 上限须为正整数且不超过团队默认：项目可自定义得更严，不得把安全网关掉 */
function validToolOutput(values) {
  return !!values &&
    Number.isInteger(values.max_lines) && values.max_lines > 0 && values.max_lines <= TOOL_OUTPUT_LIMITS.max_lines &&
    Number.isInteger(values.max_bytes) && values.max_bytes > 0 && values.max_bytes <= TOOL_OUTPUT_LIMITS.max_bytes;
}

function configStatus(projectRoot) {
  const file = paths.opencodeConfigFile(projectRoot);
  if (!u.exists(file)) {
    return { file, present: false, defaultAgent: null, skillsRegistered: false, instructionsRegistered: false, toolOutputConfigured: false, mcpRegistered: false };
  }
  const text = u.readText(file);
  const m = text.match(/"default_agent"\s*:\s*"([^"]+)"/);
  const sm = /"skills"\s*:\s*\[([^\]]*)\]/.exec(text);
  const im = /"instructions"\s*:\s*\[([^\]]*)\]/.exec(text);
  const { name, url } = confluenceMcp();
  const servers = mcpServersBody(text);
  return {
    file,
    present: true,
    defaultAgent: m ? m[1] : null,
    skillsRegistered: !!sm && /\.ai-standard\/skills/.test(sm[1]),
    instructionsRegistered: !!im && /\.ai-standard\/agents-rules\.md/.test(im[1]),
    toolOutputConfigured: /"tool_output"\s*:\s*\{/.test(text),
    toolOutputValues: parseToolOutput(text),
    toolOutputValid: validToolOutput(parseToolOutput(text)),
    mcpRegistered: !!servers &&
      new RegExp('"' + name + '"\\s*:\\s*\\{').test(servers.body) &&
      servers.body.includes(url)
  };
}

module.exports = {
  SKILL_SOURCE,
  INSTRUCTION_SOURCE,
  TOOL_OUTPUT_LIMITS,
  confluenceMcp,
  agentFiles,
  agentNames,
  installAgents,
  ensureSkillsSource,
  ensureInstruction,
  ensureToolOutput,
  ensureConfluenceMcp,
  ensureConfig,
  parseToolOutput,
  validToolOutput,
  configStatus
};
