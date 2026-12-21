'use strict';

const path = require('path');
const crypto = require('crypto');
const paths = require('./paths');
const u = require('./utils');

const BEGIN = '<!-- ai-dev-standard:begin -->';
const END = '<!-- ai-dev-standard:end -->';

/**
 * 生成写入业务项目 AGENTS.md 的托管区块。
 * 项目自身的规则写在区块之外，不得削弱区块内的团队强制规则。
 */
function blockContent() {
  const body = u.readText(paths.baselineAgentsFile()).trim();
  const note = [
    '> 以下区块由 @team/ai-dev-standard 自动生成并维护，请勿手工编辑。',
    '> 升级方式：npm install -D @team/ai-dev-standard@latest && npx ai-dev-standard sync',
    '> 项目自定义约束请写在本区块之外，且不得削弱团队强制规则。'
  ].join('\n');
  return BEGIN + '\n' + note + '\n\n' + body + '\n' + END;
}

function blockSha() {
  return crypto.createHash('sha256').update(blockContent()).digest('hex');
}

function readProjectAgents(projectRoot) {
  const file = paths.agentsFile(projectRoot);
  return u.exists(file) ? u.readText(file) : null;
}

function extractBlock(content) {
  if (!content) return null;
  const start = content.indexOf(BEGIN);
  const end = content.indexOf(END);
  if (start === -1 || end === -1 || end < start) return null;
  return content.slice(start, end + END.length);
}

function inject(projectRoot) {
  const file = paths.agentsFile(projectRoot);
  const block = blockContent();
  const current = readProjectAgents(projectRoot);
  if (current == null) {
    u.writeText(file, block + '\n');
    return 'created';
  }
  const existing = extractBlock(current);
  if (existing == null) {
    // 保留项目原有内容，把团队区块置于最前面（优先级更高）
    u.writeText(file, block + '\n\n' + current.trim() + '\n');
    return 'appended';
  }
  if (existing === block) return 'unchanged';
  u.writeText(file, current.replace(existing, block));
  return 'updated';
}

function check(projectRoot) {
  const current = readProjectAgents(projectRoot);
  const block = extractBlock(current);
  return {
    present: block != null,
    matches: block === blockContent(),
    file: paths.agentsFile(projectRoot)
  };
}

module.exports = { BEGIN, END, blockContent, blockSha, inject, extractBlock, check, readProjectAgents };
