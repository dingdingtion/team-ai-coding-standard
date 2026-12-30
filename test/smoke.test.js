'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CLI = path.join(ROOT, 'bin', 'ai-dev-standard.js');

// 端到端用例只验证声明与配置，不真正拉 npm 依赖（真实安装由发布后验证流程覆盖）
process.env.AI_STANDARD_NO_INSTALL = '1';

function cli(args, cwd, opts) {
  return spawnSync(process.execPath, [CLI].concat(args), {
    cwd: cwd || ROOT, encoding: 'utf8', ...(opts || {})
  });
}

function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-standard-test-'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'demo-app', version: '1.0.0', private: true }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# 项目自定义规则\n\n使用 pnpm。\n');
  spawnSync('git', ['init', '-q'], { cwd: dir });
  return dir;
}

function rmrf(dir) { fs.rmSync(dir, { recursive: true, force: true }); }

test('version 与 help 可用', () => {
  const v = cli(['version']);
  assert.equal(v.status, 0);
  assert.equal(v.stdout.trim(), require('../package.json').version);
  const h = cli(['help']);
  assert.equal(h.status, 0);
  assert.match(h.stdout, /npx ai-dev-standard init/);
});

test('init 安装完整基线并保留项目原有 AGENTS.md 内容', () => {
  const dir = project();
  try {
    const r = cli(['init', '--project', dir]);
    assert.equal(r.status, 0, r.stderr);
    for (const f of [
      '.ai-standard/INSTALLED.json', '.ai-standard/INDEX.md', '.ai-standard/README.md',
      '.ai-standard/agents-rules.md', '.ai-standard/local/README.md', '.ai-standard/openspec/config.yaml',
      '.ai-standard/openspec/scripts/check-schema.sh',
      '.ai-standard/common/rules/06-cross-repository-collaboration.md',
      '.ai-standard/skills/requirement-fetch/SKILL.md',
      '.ai-standard/skills/grill-me/SKILL.md',
      '.ai-standard/skills/grill-me/UPSTREAM-LICENSE.md',
      '.ai-standard/skills/team-change-classify/SKILL.md',
      '.ai-standard/skills/doc-sync/SKILL.md',
      '.ai-standard/skills/git-workflow-guard/SKILL.md',
      'AGENTS.md', 'ai-standard.config.json', 'openspec/config.yaml',
      'openspec/schemas/team-spec-driven/schema.yaml',
      'openspec/schemas/team-spec-driven/templates/proposal.md',
      'openspec/schemas/team-spec-driven/templates/spec.md',
      'openspec/schemas/team-spec-driven/templates/design.md',
      'openspec/schemas/team-spec-driven/templates/tasks.md',
      'opencode.jsonc',
      '.opencode/agents/main.md', '.opencode/agents/requirement.md', '.opencode/agents/spec.md',
      '.opencode/agents/coder.md', '.opencode/agents/review.md'
    ]) assert.ok(fs.existsSync(path.join(dir, f)), '缺少 ' + f);

    const agents = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
    assert.ok(agents.includes('<!-- ai-dev-standard:begin -->'));
    assert.ok(agents.includes('<!-- ai-dev-standard:end -->'));
    assert.ok(agents.includes('使用 pnpm。'), '项目原有内容必须保留');
    assert.match(agents, /AI 行为约束 · 摘要/);
    assert.match(agents, /\.ai-standard\/agents-rules\.md/, '摘要必须指向自动加载的完整规范');
    assert.match(agents, /大结果先落盘再切片/, '摘要必须包含工具结果纪律红线');
    assert.match(agents, /会话上下文只从 Confluence/, '摘要必须包含会话交接纪律红线');
    assert.doesNotMatch(agents, /^## 3\. 统一研发流程$/m, '完整流程正文不得进入项目根 AGENTS.md');

    const rules = fs.readFileSync(path.join(dir, '.ai-standard', 'agents-rules.md'), 'utf8');
    assert.match(rules, /^## 3\. 统一研发流程$/m);
    assert.match(rules, /^## 5\. 交付门禁（缺一不可）$/m);
    assert.match(rules, /^## 7\. 工具结果纪律（强制）$/m);
    assert.match(rules, /^## 8\. 会话与上下文交接纪律（强制）$/m);
    assert.match(rules, /长度侧累积/);
    assert.match(rules, /输入侧污染/);
    assert.match(rules, /不得把命令输出、文件读取、外部检索与 Skill 大结果直接灌入上下文/);
    assert.match(rules, /不得把聊天记录、历史会话推测或过期结论当作正式依据带入会话/);
    assert.match(rules, /完整测试仍须执行/);
    assert.match(rules, /代码实现与 Code Review 必须分离/);

    const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'ai-standard.config.json'), 'utf8'));
    assert.equal(cfg.version, require('../package.json').version);
    assert.equal(cfg.openspec.schema, 'team-spec-driven');
    assert.match(fs.readFileSync(path.join(dir, 'openspec', 'config.yaml'), 'utf8'), /^schema:\s*team-spec-driven\s*$/m);

    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    assert.ok(pkg.scripts['standard:check']);

    const grill = fs.readFileSync(path.join(dir, '.ai-standard', 'skills', 'grill-me', 'SKILL.md'), 'utf8');
    assert.match(grill, /design tree/i);
    assert.match(grill, /frontier/i);
    assert.match(grill, /一次聚焦一个关键问题/);
    assert.match(grill, /MIT License/);
    const license = fs.readFileSync(path.join(dir, '.ai-standard', 'skills', 'grill-me', 'UPSTREAM-LICENSE.md'), 'utf8');
    assert.match(license, /Copyright \(c\) 2026 Matt Pocock/);

    const crossRepo = fs.readFileSync(path.join(dir, '.ai-standard', 'common', 'rules', '06-cross-repository-collaboration.md'), 'utf8');
    assert.match(crossRepo, /同一父目录下/);
    assert.match(crossRepo, /单仓库项目（含 monorepo）不适用本规则/);
    assert.match(crossRepo, /分别进入各仓库根目录/);

    const mainAgent = fs.readFileSync(path.join(dir, '.opencode', 'agents', 'main.md'), 'utf8');
    assert.match(mainAgent, /mode: primary/);
    assert.match(mainAgent, /effect: allow/);
    const coderAgent = fs.readFileSync(path.join(dir, '.opencode', 'agents', 'coder.md'), 'utf8');
    assert.match(coderAgent, /mode: subagent/);
    assert.match(coderAgent, /action: subagent[\s\S]*effect: deny/);
    const reviewAgent = fs.readFileSync(path.join(dir, '.opencode', 'agents', 'review.md'), 'utf8');
    assert.match(reviewAgent, /mode: subagent/);
    assert.match(reviewAgent, /action: edit[\s\S]*effect: deny/);
    const ocText = fs.readFileSync(path.join(dir, 'opencode.jsonc'), 'utf8');
    assert.match(ocText, /"default_agent": "main"/);
    assert.match(ocText, /"skills"\s*:\s*\[\s*"\.\/\.ai-standard\/skills"\s*\]/);
    assert.match(ocText, /"instructions"\s*:\s*\[\s*"\.\/\.ai-standard\/agents-rules\.md"\s*\]/);
    assert.match(ocText, /"tool_output"\s*:\s*\{[\s\S]*?"max_lines": 1200[\s\S]*?"max_bytes": 40960/);
    assert.match(ocText, /"atlassian"\s*:\s*\{[\s\S]*?"url": "https:\/\/mcp\.atlassian\.com\/v2\/mcp"/);
    const bizPkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    assert.equal(bizPkg.devDependencies['@fission-ai/openspec'], '2.4.1');

    const state = JSON.parse(fs.readFileSync(path.join(dir, '.ai-standard', 'INSTALLED.json'), 'utf8'));
    assert.equal(Object.keys(state.files).length, 29);
    assert.equal(Object.keys(state.externalFiles).length, 10); // 5 个 Agent + 5 个定制 Schema 文件
  } finally { rmrf(dir); }
});

test('check / status 通过，基线漂移被检出且 sync --force 可恢复', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);
    assert.match(cli(['status', '--project', dir]).stdout, /可升级\s+否/);

    const baseline = path.join(dir, '.ai-standard', 'common', 'rules', '00-core-principles.md');
    fs.appendFileSync(baseline, '\n// 项目私自修改\n');
    assert.equal(cli(['check', '--project', dir]).status, 1);
    assert.equal(cli(['sync', '--project', dir]).status, 1);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);
    assert.doesNotMatch(fs.readFileSync(baseline, 'utf8'), /项目私自修改/);
  } finally { rmrf(dir); }
});

test('check-commit 校验 REQ ID / User Story ID / commitPattern', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    assert.equal(cli(['check-commit', '--project', dir, '--message', 'feat: 登录优化 REQ-20261215-001']).status, 0);
    assert.equal(cli(['check-commit', '--project', dir, '--message', 'fix: 随手改一下']).status, 1);

    const cfgFile = path.join(dir, 'ai-standard.config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    cfg.userStoryIdPattern = 'US-[0-9]+';
    cfg.commitPattern = '^(feat|fix): .+';
    fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');
    assert.equal(cli(['check-commit', '--project', dir, '--message', 'feat: 登录优化 US-8891']).status, 0);
    assert.equal(cli(['check-commit', '--project', dir, '--message', '随手写 REQ-20261215-001']).status, 1);
  } finally { rmrf(dir); }
});

test('hooks 安装 commit-msg 门禁', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const r = cli(['hooks', '--project', dir]);
    assert.equal(r.status, 0, r.stderr);
    const hook = path.join(dir, '.git', 'hooks', 'commit-msg');
    assert.ok(fs.existsSync(hook));
    assert.match(fs.readFileSync(hook, 'utf8'), /ai-dev-standard check-commit/);
    const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'ai-standard.config.json'), 'utf8'));
    assert.equal(cfg.git.hook, true);
  } finally { rmrf(dir); }
});

test('check-schema.sh 委托原生 openspec validate --strict 校验工件', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const script = path.join(dir, '.ai-standard', 'openspec', 'scripts', 'check-schema.sh');
    const base = spawnSync('sh', [script, '--project', dir], { encoding: 'utf8' });
    assert.equal(base.status, 0, base.stdout + base.stderr);
    assert.match(base.stdout, /schema: team-spec-driven/);
    assert.match(base.stdout, /定制 Schema：team-spec-driven 结构与 4 份模板有效/);

    // 原生 CLI 由项目侧提供；未安装时只校验 config，跳过工件用例
    if (spawnSync('openspec', ['--version'], { encoding: 'utf8' }).status !== 0) return;

    const change = path.join(dir, 'openspec', 'changes', 'demo-change');
    fs.mkdirSync(path.join(change, 'specs', 'demo'), { recursive: true });
    fs.writeFileSync(path.join(change, 'proposal.md'), [
      '# Proposal', '', '## Why', '', 'Test the native schema.',
      '', '## What Changes', '', '- Add demo capability',
      '', '## Capabilities', '', '### New Capabilities', '', '- `demo`: Demo capability',
      '', '### Modified Capabilities', '', '- None', '', '## Impact', '', '- none', ''
    ].join('\n'));
    fs.writeFileSync(path.join(change, 'specs', 'demo', 'spec.md'), [
      '# Spec Delta', '', '## Purpose', '',
      'Provides a demo capability for validating the native spec-driven workflow end to end.',
      '', '## ADDED Requirements', '', '### Requirement: Demo works', '',
      'The system SHALL provide a demo behavior.', '', '#### Scenario: Happy path', '',
      '- **WHEN** the demo runs', '- **THEN** it succeeds', ''
    ].join('\n'));
    fs.writeFileSync(path.join(change, 'tasks.md'), [
      '# Tasks', '', '## 1. Implementation', '',
      '- [ ] 1.1 Implement demo and verify the demo test passes', ''
    ].join('\n'));

    const ok = spawnSync('sh', [script, '--project', dir, '--change', 'demo-change'], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /结论：PASS/);

    // 破坏原生 spec 格式（缺少 #### Scenario）后，strict 校验必须判 FAIL
    fs.writeFileSync(path.join(change, 'specs', 'demo', 'spec.md'),
      '# Spec Delta\n\n## ADDED Requirements\n\n### Requirement: Demo works\n\nNo scenario here.\n');
    const bad = spawnSync('sh', [script, '--project', dir, '--change', 'demo-change'], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /结论：FAIL/);
  } finally { rmrf(dir); }
});

test('OpenCode Agent 定义与 default_agent 受基线校验保护', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);

    // 修改基线 Agent 定义 → check FAIL，sync --force 可恢复
    const review = path.join(dir, '.opencode', 'agents', 'review.md');
    fs.appendFileSync(review, '\n// 项目私自修改\n');
    const failed = cli(['check', '--project', dir]);
    assert.equal(failed.status, 1);
    assert.match(failed.stdout, /OpenCode Agents/);
    assert.equal(cli(['sync', '--project', dir]).status, 1);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);
    assert.doesNotMatch(fs.readFileSync(review, 'utf8'), /项目私自修改/);

    // 项目自定义 Agent 文件允许存在（不计为基线漂移）
    fs.writeFileSync(path.join(dir, '.opencode', 'agents', 'my-agent.md'), '# custom\n');
    assert.equal(cli(['check', '--project', dir]).status, 0);

    // default_agent 改为非 main 时必须报错
    const ocFile = path.join(dir, 'opencode.jsonc');
    fs.writeFileSync(ocFile, fs.readFileSync(ocFile, 'utf8').replace('"main"', '"build"'));
    const badAgent = cli(['check', '--project', dir]);
    assert.equal(badAgent.status, 1);
    assert.match(badAgent.stdout, /default_agent=build/);
  } finally { rmrf(dir); }
});

test('团队 Skill 通过 opencode.jsonc 的 skills 注册并被 check 保护', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const ocFile = path.join(dir, 'opencode.jsonc');
    const oc = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    assert.deepEqual(oc.skills, ['./.ai-standard/skills']);

    // 项目已有的 skills 条目必须保留，团队源追加在后面
    fs.writeFileSync(ocFile, JSON.stringify({
      $schema: 'https://opencode.ai/config.json',
      default_agent: 'main',
      skills: ['./team-skills']
    }, null, 2) + '\n');
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    const merged = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    assert.deepEqual(merged.skills, ['./team-skills', './.ai-standard/skills']);

    // 删掉注册后 check 必须 FAIL
    fs.writeFileSync(ocFile, JSON.stringify({ default_agent: 'main' }, null, 2) + '\n');
    const bad = cli(['check', '--project', dir]);
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /OpenCode Skill 注册/);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);
  } finally { rmrf(dir); }
});

test('团队规范正文通过 opencode.jsonc 的 instructions 自动加载并被 check 保护', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const ocFile = path.join(dir, 'opencode.jsonc');
    const oc = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    assert.deepEqual(oc.instructions, ['./.ai-standard/agents-rules.md']);
    assert.equal(cli(['check', '--project', dir]).status, 0);

    // 项目已有的 instructions 条目必须保留，团队源追加在后面
    fs.writeFileSync(ocFile, JSON.stringify({
      $schema: 'https://opencode.ai/config.json',
      default_agent: 'main',
      instructions: ['./docs/project-notes.md']
    }, null, 2) + '\n');
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    const merged = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    assert.deepEqual(merged.instructions, ['./docs/project-notes.md', './.ai-standard/agents-rules.md']);

    // 删掉注册后 check 必须 FAIL：AGENTS.md 内的引用不会被 OpenCode 自动解析
    fs.writeFileSync(ocFile, JSON.stringify({ default_agent: 'main' }, null, 2) + '\n');
    const bad = cli(['check', '--project', dir]);
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /OpenCode 规范指令/);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);
  } finally { rmrf(dir); }
});

test('tool_output 兜底上限由 init/sync 维护并被 check 保护', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const ocFile = path.join(dir, 'opencode.jsonc');
    const oc = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    assert.deepEqual(oc.tool_output, { max_lines: 1200, max_bytes: 40960 });
    assert.equal(cli(['check', '--project', dir]).status, 0);

    // 项目自定义的上限必须保留，不被 sync 覆盖；check 只校验存在性
    oc.tool_output = { max_lines: 500, max_bytes: 20000 };
    fs.writeFileSync(ocFile, JSON.stringify(oc, null, 2) + '\n');
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(ocFile, 'utf8')).tool_output, { max_lines: 500, max_bytes: 20000 });
    assert.equal(cli(['check', '--project', dir]).status, 0);

    // 删掉兜底配置后 check FAIL，sync 可补齐
    const cfg = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    delete cfg.tool_output;
    fs.writeFileSync(ocFile, JSON.stringify(cfg, null, 2) + '\n');
    const bad = cli(['check', '--project', dir]);
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /OpenCode 工具输出上限/);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(ocFile, 'utf8')).tool_output, { max_lines: 1200, max_bytes: 40960 });
    assert.equal(cli(['check', '--project', dir]).status, 0);
  } finally { rmrf(dir); }
});

test('§8 会话与上下文交接纪律随基线注入、与 §7 并列且不新增 check 项', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);

    const rules = fs.readFileSync(path.join(dir, '.ai-standard', 'agents-rules.md'), 'utf8');
    const s7 = rules.indexOf('## 7. 工具结果纪律（强制）');
    const s8 = rules.indexOf('## 8. 会话与上下文交接纪律（强制）');
    assert.ok(s7 > 0 && s8 > s7, '§8 必须作为独立章节排在 §7 之后');
    for (const h of ['8.1 上下文只从权威来源重建', '8.2 交接最小集与落点', '8.3 禁止跨会话继承的污染', '8.4 Agent 派单与子会话', '8.5 生效方式']) {
      assert.ok(rules.includes('**' + h + '**'), '缺少小节：' + h);
    }
    assert.match(rules, /Confluence 正式需求（REQ ID）/);
    assert.match(rules, /NEEDS_HUMAN_REVIEW.*BLOCKED/);
    assert.match(rules, /不得只留在聊天记录里/);
    assert.match(rules, /落盘切片不能净化被污染的来源/);

    const agents = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
    assert.match(agents, /§7/);
    assert.match(agents, /§8/);

    // §8 与 §7 共用 instructions 注入链路，不新增 check 项：仍是 16 PASS / 0 FAIL
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
    assert.equal(checked.summary.warn, 0);

    // 随包宣贯文档只分发不安装，npm 包 57 → 58 文件
    assert.ok(fs.existsSync(path.join(ROOT, 'docs', 'team-context-handoff-discipline.md')));
    assert.ok(!fs.existsSync(path.join(dir, 'docs')), 'docs/ 不安装到业务项目');
    const packed = spawnSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
    });
    assert.equal(packed.status, 0, packed.stderr);
    const entries = JSON.parse(packed.stdout)[0].files.map((f) => f.path);
    assert.equal(entries.length, 79);
    for (const doc of ['docs/team-training-6.1-agent-roles.md', 'docs/team-shell-output-discipline.md', 'docs/team-context-handoff-discipline.md']) {
      assert.ok(entries.includes(doc), '随包文档缺失：' + doc);
    }
  } finally { rmrf(dir); }
});

test('§8.4 子会话回传契约、review 输出口径与 tool_output 边界随基线生效', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);

    const rules = fs.readFileSync(path.join(dir, '.ai-standard', 'agents-rules.md'), 'utf8');
    assert.ok(rules.includes('**8.4 Agent 派单与子会话**'), '§8.4 小节标题保持不变');
    assert.match(rules, /回传契约/);
    assert.match(rules, /单次完整文本/);
    assert.match(rules, /落点收口/);
    assert.match(rules, /空回传处理/);
    assert.match(rules, /不重新派单/);
    assert.match(rules, /只作用于\*\*单次工具结果\*\*/);

    const agents = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
    assert.match(agents, /续接原会话追加一次输出请求/);

    const review = fs.readFileSync(path.join(dir, '.opencode', 'agents', 'review.md'), 'utf8');
    assert.match(review, /唯一出口是会话最后一条回复/);
    assert.match(review, /不拆分片/);
    assert.match(review, /仍须输出完整报告框架/);
    const standard = fs.readFileSync(path.join(dir, '.ai-standard', 'common', 'standards', '03-independent-review.md'), 'utf8');
    assert.match(standard, /回传契约见规范 §8\.4/);

    // 回传契约不新增 check 项：仍是 16 PASS / 0 FAIL
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
  } finally { rmrf(dir); }
});

test('Confluence MCP 与 OpenSpec 依赖受 check 保护且保留项目已有 MCP 配置', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const ocFile = path.join(dir, 'opencode.jsonc');
    fs.writeFileSync(ocFile, JSON.stringify({
      default_agent: 'main',
      skills: ['./.ai-standard/skills'],
      mcp: { servers: { custom: { type: 'local', command: ['npx', 'custom-mcp'] } } }
    }, null, 2) + '\n');

    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    const merged = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    assert.ok(merged.mcp.servers.custom, '项目已有 MCP server 必须保留');
    assert.equal(merged.mcp.servers.atlassian.url, 'https://mcp.atlassian.com/v2/mcp');

    delete merged.mcp.servers.atlassian;
    fs.writeFileSync(ocFile, JSON.stringify(merged, null, 2) + '\n');
    const badMcp = cli(['check', '--project', dir]);
    assert.equal(badMcp.status, 1);
    assert.match(badMcp.stdout, /Confluence MCP/);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);

    const pkgFile = path.join(dir, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
    delete pkg.devDependencies['@fission-ai/openspec'];
    fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');
    const badDep = cli(['check', '--project', dir]);
    assert.equal(badDep.status, 1);
    assert.match(badDep.stdout, /OpenSpec CLI 依赖/);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.equal(cli(['check', '--project', dir]).status, 0);
  } finally { rmrf(dir); }
});

test('init 检测到已安装 openspec CLI 时跳过 npm install，不生成 node_modules', () => {
  const dir = project();
  const fakeBin = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-standard-fake-bin-'));
  try {
    // 伪造 PATH 中的 openspec 命令，避免用例依赖本机是否全局安装
    const fake = path.join(fakeBin, 'openspec');
    fs.writeFileSync(fake, '#!/bin/sh\necho 9.9.9\n');
    fs.chmodSync(fake, 0o755);
    const env = { ...process.env, PATH: fakeBin + path.delimiter + process.env.PATH };
    delete env.AI_STANDARD_NO_INSTALL;

    const r = cli(['init', '--project', dir], ROOT, { env });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /跳过 npm install/);
    assert.match(r.stdout, /9\.9\.9/);
    assert.match(r.stdout, /锁定版本 2\.4\.1/);
    assert.ok(!fs.existsSync(path.join(dir, 'node_modules')), '不应生成 node_modules');
    assert.ok(!fs.existsSync(path.join(dir, 'package-lock.json')), '不应生成 package-lock.json');

    // 声明与 check 口径不变：仍锁定 2.4.1，check 保持 16 PASS
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    assert.equal(pkg.devDependencies['@fission-ai/openspec'], '2.4.1');
    assert.equal(cli(['check', '--project', dir]).status, 0);
  } finally { rmrf(dir); rmrf(fakeBin); }
});

test('detectOpenSpecCli 覆盖无 CLI 与项目本地 CLI 两种情形', () => {
  const dir = project();
  const emptyBin = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-standard-empty-bin-'));
  try {
    const init = require('../lib/commands/init');
    const env = { ...process.env, PATH: emptyBin };
    const missing = init.detectOpenSpecCli(dir, env);
    assert.equal(missing.available, false);

    const localBin = process.platform === 'win32' ? 'openspec.cmd' : 'openspec';
    fs.mkdirSync(path.join(dir, 'node_modules', '.bin'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'node_modules', '.bin', localBin), '');
    const local = init.detectOpenSpecCli(dir, env);
    assert.equal(local.available, true);
    assert.equal(local.source, 'project');
  } finally { rmrf(dir); rmrf(emptyBin); }
});

test('旧 2.0.3 项目升级 sync 自动迁移到 team-spec-driven 并补齐定制 Schema', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);

    const cfgFile = path.join(dir, 'ai-standard.config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    cfg.version = '2.0.3';
    cfg.openspec.schema = 'spec-driven';
    delete cfg.openspec.schemaFile;
    // 模拟旧版 Agent 名单，sync 应同步为当前包的 3 个基线定义
    cfg.opencode.agents = ['main', 'frontend', 'backend', 'review'];
    fs.writeFileSync(cfgFile, JSON.stringify(cfg, null, 2) + '\n');

    const stateFile = path.join(dir, '.ai-standard', 'INSTALLED.json');
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    state.version = '2.0.3';
    // 模拟 2.0.3：externalFiles 只有 4 个 Agent，没有定制 Schema
    for (const key of Object.keys(state.externalFiles)) {
      if (key.startsWith('openspec/schemas/')) delete state.externalFiles[key];
    }
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + '\n');
    fs.rmSync(path.join(dir, 'openspec', 'schemas'), { recursive: true, force: true });

    const osCfg = path.join(dir, 'openspec', 'config.yaml');
    fs.writeFileSync(osCfg,
      fs.readFileSync(osCfg, 'utf8').replace(/^schema:.*$/m, 'schema: spec-driven') +
      '\n# 项目自定义内容（迁移后应保留）\n');

    const r = cli(['sync', '--project', dir]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /schema 迁移为 team-spec-driven/);

    const after = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    assert.equal(after.openspec.schema, 'team-spec-driven');
    assert.deepEqual(after.opencode.agents, ['main', 'coder', 'requirement', 'review', 'spec']);
    const osText = fs.readFileSync(osCfg, 'utf8');
    assert.match(osText, /^schema:\s*team-spec-driven\s*$/m);
    assert.match(osText, /项目自定义内容/);
    assert.ok(fs.existsSync(path.join(dir, 'openspec', 'schemas', 'team-spec-driven', 'templates', 'spec.md')));
    assert.equal(cli(['check', '--project', dir]).status, 0);
  } finally { rmrf(dir); }
});

test('定制 Schema 被原生 CLI 解析，团队扩展模板生效且 strict 校验可用', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    if (spawnSync('openspec', ['--version'], { encoding: 'utf8' }).status !== 0) return;

    const which = spawnSync('openspec', ['schema', 'which', 'team-spec-driven'], { cwd: dir, encoding: 'utf8' });
    assert.equal(which.status, 0, which.stdout + which.stderr);
    assert.match(which.stdout, /Source: project/);

    const tpl = spawnSync('openspec', ['templates', '--schema', 'team-spec-driven', '--json'], { cwd: dir, encoding: 'utf8' });
    assert.equal(tpl.status, 0, tpl.stdout + tpl.stderr);
    const resolved = JSON.parse(tpl.stdout.slice(tpl.stdout.indexOf('{')));
    assert.equal(Object.keys(resolved).length, 4);
    for (const [id, info] of Object.entries(resolved)) {
      assert.equal(info.source, 'project', id + ' 必须解析到项目本地模板');
      assert.ok(info.path.startsWith(fs.realpathSync(dir)), id + ' 模板路径应在项目内');
    }

    const change = path.join(dir, 'openspec', 'changes', 'team-change');
    fs.mkdirSync(change, { recursive: true });
    const ins = spawnSync('openspec', ['instructions', 'specs', '--change', 'team-change'], { cwd: dir, encoding: 'utf8' });
    assert.equal(ins.status, 0, ins.stdout + ins.stderr);
    assert.match(ins.stdout, /schema="team-spec-driven"/);
    for (const marker of ['关联 REQ ID', '正常核心路径', '异常路径', '边界路径']) {
      assert.ok(ins.stdout.includes(marker), '团队模板内容应注入 instructions：' + marker);
    }

    // 按团队模板格式（Purpose 段内元信息 + 三类 GIVEN/WHEN/THEN 场景）填写真实 delta
    fs.mkdirSync(path.join(change, 'specs', 'demo'), { recursive: true });
    fs.writeFileSync(path.join(change, 'proposal.md'), [
      '# Proposal', '', '## Why', '', '模板兼容性验证', '',
      '## What Changes', '', '- add demo', '', '## Capabilities', '',
      '### New Capabilities', '', '- `demo`: Demo capability', '',
      '### Modified Capabilities', '', '- None', '', '## Impact', '', '- none', ''
    ].join('\n'));
    fs.writeFileSync(path.join(change, 'specs', 'demo', 'spec.md'), [
      '# Spec Delta', '', '## Purpose', '',
      '提供用于验证团队定制模板与原生 strict 校验兼容性的示例能力，覆盖正常、异常与边界场景的完整规格描述。', '',
      '- **关联 REQ ID**：REQ-20261215-001', '- **关联 Design 章节**：§3 / §4', '',
      '## ADDED Requirements', '', '### Requirement: Demo works', '',
      '系统 SHALL 提供示例行为。', '',
      '#### Scenario: 正常核心路径 - 正常提交', '',
      '- **GIVEN** 前置条件', '- **WHEN** 触发动作', '- **THEN** 预期结果', '',
      '#### Scenario: 异常路径 - 参数非法', '',
      '- **GIVEN** 异常前提', '- **WHEN** 触发动作', '- **THEN** 预期拦截', '',
      '#### Scenario: 边界路径 - 空列表', '',
      '- **GIVEN** 边界条件', '- **WHEN** 触发动作', '- **THEN** 预期空数组 []', ''
    ].join('\n'));
    fs.writeFileSync(path.join(change, 'tasks.md'), [
      '# Tasks', '', '## 1. Implementation', '', '- [ ] 1.1 Implement demo and verify test passes', ''
    ].join('\n'));

    const script = path.join(dir, '.ai-standard', 'openspec', 'scripts', 'check-schema.sh');
    const ok = spawnSync('sh', [script, '--project', dir, '--change', 'team-change'], { encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /结论：PASS/);

    // 破坏原生 #### Scenario 格式后 strict 必须 FAIL
    fs.writeFileSync(path.join(change, 'specs', 'demo', 'spec.md'),
      fs.readFileSync(path.join(change, 'specs', 'demo', 'spec.md'), 'utf8')
        .replace(/#### Scenario:/g, '### Scenario:'));
    const bad = spawnSync('sh', [script, '--project', dir, '--change', 'team-change'], { encoding: 'utf8' });
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /结论：FAIL/);
  } finally { rmrf(dir); }
});

test('npm 发布包不携带工作区内部目录', () => {
  const r = spawnSync('npm', ['pack', '--dry-run', '--json'], {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
  });
  assert.equal(r.status, 0, r.stderr);
  const entries = JSON.parse(r.stdout)[0].files.map((f) => f.path);
  assert.ok(entries.length > 0, '发布包不应为空');
  for (const p of entries) {
    assert.ok(!p.startsWith('.workbuddy/'), '发布包不应包含 .workbuddy/：' + p);
    assert.ok(!p.startsWith('test/'), '发布包不应包含测试目录：' + p);
    assert.ok(!p.startsWith('examples/'), '发布包不应包含示例工程：' + p);
  }
});

test('L1 快速通道口径随基线落盘、分级顺序与红线不变且不新增 check 项', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');

    // §6 统一收口：评审深度 / doc-sync / 追溯链 / Review / 门禁 / 升级动作 / 禁止事项
    const cls = read('.ai-standard/common/rules/03-change-classification.md');
    assert.match(cls, /## 6\. L1 快速通道/);
    for (const h of ['6.1 评审阶段深度', '6.2 doc-sync 深度', '6.3 追溯链', '6.4 独立 Review 与 CI', '6.5 Confluence 同步与交付门禁', '6.6 L1 → L2 升级动作', '6.7 禁止事项']) {
      assert.ok(cls.includes('### ' + h), '缺少小节：' + h);
    }
    assert.match(cls, /L1 不减少流程顺序与强制红线/);
    assert.match(cls, /逐维信号识别与评审维度重合|分级仍必须在评审与人工确认之后进行/);
    assert.match(cls, /把分级前移到评审与人工确认之前/);
    assert.match(cls, /L1 → L2 升级动作/);

    // 分级仍在评审与人工确认之后（顺序不变）
    const classify = read('.ai-standard/skills/team-change-classify/SKILL.md');
    assert.match(classify, /前置条件：决策未确认时必须\*\*暂停分级\*\*/);
    assert.match(classify, /L1 输出样例/);
    assert.match(classify, /fastTrack: true/);
    assert.match(classify, /artifacts: \[\]/);
    assert.match(classify, /waivers:/);
    assert.match(read('.ai-standard/common/rules/02-decision-and-review.md'), /## 6\. 评审阶段 L1 \/ L2 深度/);
    assert.match(read('.ai-standard/skills/grill-me/SKILL.md'), /L1 深度/);

    // doc-sync 只交付前一次、无工件维度 N/A、追溯链按级别分支
    assert.match(read('.ai-standard/skills/doc-sync/SKILL.md'), /L1 只在 `pre-delivery` 执行一次轻量检查/);
    assert.match(read('.ai-standard/common/standards/04-doc-sync.md'), /N\/A/);
    assert.match(read('.ai-standard/common/rules/04-git-and-traceability.md'), /L1：REQ ID → Confluence → Commit → MR → CI/);
    assert.match(read('.ai-standard/skills/git-workflow-guard/SKILL.md'), /## L1 口径/);

    // 独立 Review 与 CI 必须保留，且承担分级正确性兜底
    assert.match(read('.ai-standard/common/standards/03-independent-review.md'), /L1 轻量审查清单/);
    assert.match(read('.ai-standard/common/standards/03-independent-review.md'), /分级正确性兜底/);
    assert.match(read('.opencode/agents/review.md'), /分级正确性兜底/);
    assert.match(read('.ai-standard/common/rules/05-quality-gates.md'), /L1 按需/);
    assert.match(read('AGENTS.md'), /分级必须在评审与人工确认之后/);
    assert.match(read('.ai-standard/agents-rules.md'), /L1 快速通道/);

    // 不新增阶段/工件/门禁/check 项，仍是 16 PASS / 0 FAIL
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
    assert.equal(checked.summary.warn, 0);
    assert.equal(JSON.parse(read('ai-standard.config.json')).version, require('../package.json').version);
  } finally { rmrf(dir); }
});

test('§7 工具结果纪律扩面与 §8.2 会话收口触发随基线生效且不新增 check 项', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
    const rules = read('.ai-standard/agents-rules.md');

    // §7 从命令输出扩到文件读取、外部检索与 Skill 结果，章节编号与 §8 分工不变
    const s7 = rules.indexOf('## 7. 工具结果纪律（强制）');
    const s8 = rules.indexOf('## 8. 会话与上下文交接纪律（强制）');
    assert.ok(s7 > 0 && s8 > s7, '§8 仍作为独立章节排在 §7 之后');
    for (const h of ['7.1 大结果一律先落盘、再切片', '7.2 禁止裸跑', '7.3 与交付门禁的关系', '7.4 生效方式']) {
      assert.ok(rules.includes('**' + h + '**'), '缺少小节：' + h);
    }
    assert.match(rules, /文件读取、外部检索、Skill 结果/);
    assert.match(rules, /同一区间不重复读/);
    assert.match(rules, /禁止不分段读大文件、重复读取同一区间/);
    assert.match(rules, /只作用于\*\*单次工具结果\*\*/);
    assert.match(rules, /也不保护文件读取与外部检索结果/);

    // §8 小节结构不变，收口触发并入 8.2，用事件型条件而非固定阈值
    for (const h of ['8.1 上下文只从权威来源重建', '8.2 交接最小集与落点', '8.3 禁止跨会话继承的污染', '8.4 Agent 派单与子会话', '8.5 生效方式']) {
      assert.ok(rules.includes('**' + h + '**'), '缺少小节：' + h);
    }
    assert.match(rules, /\*\*会话收口触发\*\*/);
    assert.match(rules, /并开启新会话/);
    assert.match(rules, /不得逐源重扫/);
    assert.match(rules, /触发条件为事件型，不设固定阈值/);

    // 摘要与主 Agent 定义同步收敛，随包 docs 不安装、包文件数不变
    assert.match(read('AGENTS.md'), /文件读取、外部检索与 Skill 大结果/);
    assert.match(read('AGENTS.md'), /§8\.2 收口换会话/);
    assert.match(read('.opencode/agents/main.md'), /交接产物/);
    assert.ok(!fs.existsSync(path.join(dir, 'docs')), 'docs/ 不安装到业务项目');
    const packed = spawnSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
    });
    assert.equal(packed.status, 0, packed.stderr);
    assert.equal(JSON.parse(packed.stdout)[0].files.length, 79);

    // 仍是 16 PASS / 0 FAIL，未新增 check 项
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
    assert.equal(checked.summary.warn, 0);
  } finally { rmrf(dir); }
});

test('tool_output 上限值被放宽或填坏时 check 判 FAIL，项目更严的值仍 PASS 且 sync 不覆盖', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const ocFile = path.join(dir, 'opencode.jsonc');
    const cfg = JSON.parse(fs.readFileSync(ocFile, 'utf8'));
    const setOutput = (v) => {
      if (v === null) delete cfg.tool_output;
      else cfg.tool_output = v;
      fs.writeFileSync(ocFile, JSON.stringify(cfg, null, 2) + '\n');
    };

    // 超过团队默认上限：仅校验存在性会放过，加严后必须 FAIL，且 sync 不覆盖自定义值
    setOutput({ max_lines: 99999, max_bytes: 99999999 });
    const loose = cli(['check', '--project', dir]);
    assert.equal(loose.status, 1);
    assert.match(loose.stdout, /OpenCode 工具输出上限/);
    assert.match(loose.stdout, /值不合法/);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(ocFile, 'utf8')).tool_output, { max_lines: 99999, max_bytes: 99999999 });

    // 非法 / 缺字段同样 FAIL
    setOutput({ max_lines: 0 });
    assert.equal(cli(['check', '--project', dir]).status, 1);

    // 项目自定义得更严：PASS 且不被 sync 覆盖
    setOutput({ max_lines: 500, max_bytes: 20000 });
    assert.equal(cli(['check', '--project', dir]).status, 0);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(ocFile, 'utf8')).tool_output, { max_lines: 500, max_bytes: 20000 });

    // 删掉配置后 FAIL，sync 补齐团队默认
    setOutput(null);
    assert.equal(cli(['check', '--project', dir]).status, 1);
    assert.equal(cli(['sync', '--project', dir, '--force']).status, 0);
    assert.deepEqual(JSON.parse(fs.readFileSync(ocFile, 'utf8')).tool_output, { max_lines: 1200, max_bytes: 40960 });
    assert.equal(cli(['check', '--project', dir]).status, 0);
  } finally { rmrf(dir); }
});

test('Optimization 独立分发：随包但不进公共基线、不注册团队 Skill、不影响 16 PASS', () => {
  const dir = project();
  try {
    const opt = path.join(ROOT, 'optimization');
    const skillFile = path.join(ROOT, 'skills', 'team-optimization', 'SKILL.md');
    const files = [
      'optimization/README.md',
      'optimization/methods/token-analysis.md',
      'optimization/methods/context-audit.md',
      'optimization/templates/optimization-report.md',
      'skills/team-optimization/SKILL.md'
    ];
    for (const rel of files) assert.ok(fs.existsSync(path.join(ROOT, rel)), '缺少：' + rel);

    // 只在 files 白名单中分发，不落在 standard/ 内，也不注册为第 6 个团队 Skill
    const meta = require('../package.json');
    assert.ok(meta.files.includes('optimization/') && meta.files.includes('skills/'));
    assert.equal(meta.aiDevStandard.skills.length, 5);
    assert.ok(!meta.aiDevStandard.skills.includes('team-optimization'));
    assert.ok(!fs.existsSync(path.join(ROOT, 'standard', 'optimization')));
    assert.ok(!fs.existsSync(path.join(ROOT, 'standard', 'skills', 'team-optimization')));

    // 随包分发：npm 包 58 → 63 文件（2.9.0），2.10.0 为 76 文件、2.10.1 为 77 文件（2.11.0 为 79 文件，新增 2 个 Agent 定义）
    const packed = spawnSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
    });
    assert.equal(packed.status, 0, packed.stderr);
    const entries = JSON.parse(packed.stdout)[0].files.map((f) => f.path);
    assert.equal(entries.length, 79);
    for (const rel of files) assert.ok(entries.includes(rel), '发布包缺少：' + rel);

    // 方法 / 模板 / Skill 的关键口径
    const token = fs.readFileSync(path.join(opt, 'methods', 'token-analysis.md'), 'utf8');
    assert.match(token, /只读原则/);
    assert.match(token, /Cache Read/);
    assert.match(token, /估算/);
    assert.match(token, /不允许推测/);
    assert.match(token, /前缀乘积模型/);
    const audit = fs.readFileSync(path.join(opt, 'methods', 'context-audit.md'), 'utf8');
    assert.match(audit, /七类上下文来源/);
    assert.match(audit, /按会话切分/);
    assert.match(audit, /不能仅凭内容重复就认定为浪费/);
    assert.match(audit, /所有优化建议需要人工确认后才能实施/);
    const tpl = fs.readFileSync(path.join(opt, 'templates', 'optimization-report.md'), 'utf8');
    for (const h of ['## 1. 基本信息', '## 2. Token 消耗统计', '## 3. 上下文来源分析', '## 4. 问题清单', '## 5. 优化建议', '## 6. 优化验证']) {
      assert.ok(tpl.includes(h), '报告模板缺少：' + h);
    }
    assert.match(tpl, /数据口径与可用性声明/);
    assert.match(tpl, /人工确认门禁/);
    const sk = fs.readFileSync(skillFile, 'utf8');
    assert.match(sk, /name: team-optimization/);
    assert.match(sk, /不是新的 SDD 开发阶段/);
    assert.match(sk, /主动触发/);
    assert.match(sk, /不允许自动修改正式团队规范/);
    assert.match(sk, /所有优化建议需要人工确认后才能实施/);

    // init 不安装到业务项目，基线哈希清单与 opencode.jsonc 不受影响
    assert.equal(cli(['init', '--project', dir]).status, 0);
    assert.ok(!fs.existsSync(path.join(dir, 'optimization')), 'optimization/ 不安装到业务项目');
    assert.ok(!fs.existsSync(path.join(dir, 'skills')), 'skills/ 不安装到业务项目');
    const state = JSON.parse(fs.readFileSync(path.join(dir, '.ai-standard', 'INSTALLED.json'), 'utf8'));
    assert.equal(Object.keys(state.files).length, 29, '基线文件数不变');
    for (const rel of Object.keys(state.files)) {
      assert.ok(!rel.startsWith('optimization/') && !rel.startsWith('skills/team-optimization'), '基线清单不该含：' + rel);
    }
    for (const s of meta.aiDevStandard.skills) {
      assert.ok(state.files['skills/' + s + '/SKILL.md'], '团队 Skill 仍在基线清单：' + s);
    }
    assert.ok(!fs.readFileSync(path.join(dir, 'opencode.jsonc'), 'utf8').includes('team-optimization'));

    // 不新增 check 项：仍是 16 PASS / 0 FAIL
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
    assert.equal(checked.summary.warn, 0);
  } finally { rmrf(dir); }
});

test('Context Management V1.0 独立分发、opt-in 插件与阶段交接口径', () => {
  const dir = project();
  try {
    const cm = require('../context-management/cli');
    const files = [
      'context-management/README.md',
      'context-management/templates/stage-handoff.md',
      'context-management/methods/stage-completion.md',
      'context-management/methods/new-session-policy.md',
      'context-management/methods/compaction-policy.md',
      'context-management/cli/stage-status.js',
      'context-management/cli/trace.js',
      'context-management/cli/handoff.js',
      'context-management/cli/persist.js',
      'context-management/cli/session.js',
      'context-management/cli/index.js',
      'context-management/plugin/package.json',
      'context-management/plugin/index.js',
      'lib/commands/context.js'
    ];
    for (const rel of files) assert.ok(fs.existsSync(path.join(ROOT, rel)), '缺少：' + rel);

    // 随包分发但不进公共基线；仍是 5 个团队 Skill
    const meta = require('../package.json');
    assert.ok(meta.files.includes('context-management/'));
    assert.equal(meta.aiDevStandard.skills.length, 5);
    assert.ok(!fs.existsSync(path.join(ROOT, 'standard', 'context-management')));
    assert.ok(!meta.aiDevStandard.skills.includes('team-optimization'));
    const packed = spawnSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
    });
    assert.equal(packed.status, 0, packed.stderr);
    const entries = JSON.parse(packed.stdout)[0].files.map((f) => f.path);
    assert.equal(entries.length, 79);
    for (const rel of files) assert.ok(entries.includes(rel), '发布包缺少：' + rel);

    // 插件是 OpenCode V2 opt-in 形态，不改 opencode.jsonc 团队项、不新增 check 项
    const plugin = fs.readFileSync(path.join(ROOT, 'context-management', 'plugin', 'index.js'), 'utf8');
    for (const marker of ['Plugin.define', 'ctx.event.subscribe', '"compaction"', 'event.result = plan.result',
      'ctx.session.create', 'instructions.entry.put', 'ctx.session.compact', 'ctx.storage.get']) {
      assert.ok(plugin.includes(marker), '插件缺少 V2 API 口径：' + marker);
    }
    assert.ok(plugin.includes('item.sessionKey'), '插件应通过 Handoff 最小集的 keyed context 注入新会话');
    assert.ok(plugin.includes('cm.trace.resolveTrace'), '插件应现场解析追溯锚而非要求手配');
    assert.ok(!plugin.includes('detectChange'), '不应保留按 mtime 猜 Change 的启发式');
    const pluginPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'context-management', 'plugin', 'package.json'), 'utf8'));
    assert.ok(pluginPkg.peerDependencies['@opencode/plugin']);
    assert.equal(pluginPkg.peerDependenciesMeta['@opencode/plugin'].optional, true, '插件自包含，SDK 可选');
    assert.ok(plugin.includes('await import("@opencode/plugin")'), '插件需支持 SDK 不可解析时的自包含降级');
    assert.ok(pluginPkg.private, '插件不作为独立 npm 包发布');
    const cmReadme = fs.readFileSync(path.join(ROOT, 'context-management', 'README.md'), 'utf8');
    for (const m of ['默认 new-session', 'compaction 兜底', '不设 `parentID`', 'IMMUTABLE 只读引用区',
      '16 PASS', '零需求配置', 'openspec list --json', 'opencode service restart']) {
      assert.ok(cmReadme.includes(m), 'README 缺少口径：' + m);
    }

    assert.equal(cli(['init', '--project', dir]).status, 0);
    assert.ok(!fs.existsSync(path.join(dir, 'context-management')), 'context-management/ 不安装到业务项目');
    assert.doesNotMatch(fs.readFileSync(path.join(dir, 'opencode.jsonc'), 'utf8'), /context-management/);
    const state = JSON.parse(fs.readFileSync(path.join(dir, '.ai-standard', 'INSTALLED.json'), 'utf8'));
    assert.equal(Object.keys(state.files).length, 29);
    assert.equal(Object.keys(state.externalFiles).length, 10);
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
    assert.match(cli(['help']).stdout, /Context Management V1\.0/);

    // 阶段完成检查：只读权威事实，缺证据 BLOCKED，不靠会话内容推测
    const artifact = path.join(dir, 'proposal.md');
    fs.writeFileSync(artifact, '# Proposal\n');
    const statusJson = {
      artifacts: [
        { id: 'proposal', status: 'done', requires: [] },
        { id: 'specs', status: 'ready', requires: ['proposal'] },
        { id: 'design', status: 'ready', requires: ['proposal'] },
        { id: 'tasks', status: 'blocked', requires: ['specs', 'design'] }
      ],
      artifactPaths: { proposal: { existingOutputPaths: [artifact] } },
      applyRequires: ['tasks'], isComplete: false
    };
    const ok = cm.stageStatus.stageStatus({ projectRoot: dir, change: 'demo', stage: 'proposal', statusJson });
    assert.equal(ok.conclusion, 'PASS');
    assert.match(ok.sources[0], /openspec status --json/);
    assert.equal(cm.stageStatus.stageStatus({ projectRoot: dir, stage: 'design', statusJson }).conclusion, 'BLOCKED');
    assert.equal(cm.stageStatus.stageStatus({ projectRoot: dir, stage: 'review' }).conclusion, 'BLOCKED');
    assert.equal(cm.stageStatus.stagesForLevel('L1').join(','), 'requirement,verification,review');
    const noCli = cm.stageStatus.stageStatus({ projectRoot: dir, stage: 'proposal', statusJson: null });
    assert.ok(['PASS', 'BLOCKED', 'NEEDS_HUMAN_REVIEW'].includes(noCli.conclusion));

    // Handoff 模板：追溯锚 / 规则只读引用 / 双哈希 / 最小集 / 确定性摘要
    const rules = [{ ruleId: 'R-01', source: 'https://example.atlassian.net/wiki/REQ-001', version: 'v3', pointer: '§5.2' }];
    const text = cm.handoff.buildHandoff({
      reqId: 'REQ-20261227-001', confluenceUrl: 'https://example.atlassian.net/wiki/REQ-001',
      confluenceVersion: 'v3', changeId: 'demo', stage: 'proposal', strategy: 'new-session',
      rules, confirmedDecisions: ['决策 D-01（人工确认）'], conclusion: 'PASS'
    });
    assert.equal(cm.handoff.validateHandoff(text).conclusion, 'PASS');
    for (const h of cm.handoff.SECTIONS) assert.ok(text.includes(h), '模板缺少：' + h);
    assert.match(text, /R-01 \| https:\/\/example.atlassian.net\/wiki\/REQ-001 \| v3/);
    assert.equal(cm.handoff.ruleAnchorHash(rules), cm.handoff.ruleAnchorHash([...rules].reverse()));
    assert.equal(cm.handoff.validateHandoff(text.replace('R-01', 'R-99')).conclusion, 'BLOCKED', '规则锚被改写必须 BLOCKED');
    assert.equal(cm.handoff.validateHandoff(text.replace('v3', 'v9')).issues.length > 0, true, '版本被改写必须 FAIL');
    const injection = cm.handoff.minimalInjection(text);
    assert.ok(!injection.includes('## 6. 校验'), '新会话不注入校验区');
    assert.match(injection, /REQ-20261227-001/);
    assert.match(injection, /不继承之前 Session 的完整历史/);
    assert.match(cm.handoff.deterministicSummary(text), /R-01@v3|R-01/);

    // 策略：默认 New Session，Compaction 仅兜底且摘要确定性
    assert.equal(cm.session.decideStrategy({}).strategy, 'new-session');
    assert.equal(cm.session.decideStrategy({ compactionSignal: true }).strategy, 'compaction');
    const ns = cm.session.newSessionPlan({ handoffText: text });
    assert.equal(ns.conclusion, 'PASS');
    assert.ok(ns.forbidden.includes('parentID') && ns.forbidden.includes('fork'));
    assert.equal(ns.create.agent, 'main');
    assert.equal(ns.instructions[0].sessionKey, 'team/stage-handoff');
    const cp = cm.session.compactionPlan({ handoffText: text });
    assert.equal(cp.conclusion, 'PASS');
    assert.match(cp.result.summary, /R-01/);
    assert.match(cp.systemAnchor, /team\/immutable-rules/);
    assert.equal(cm.session.validateCompactionSummary(cp.result.summary, text).conclusion, 'PASS');
    assert.equal(cm.session.validateCompactionSummary('无任何锚点', text).conclusion, 'BLOCKED');

    // 阶段产物持久化落在项目级 overlay，不进基线哈希；CLI 子命令可复现
    const saved = cm.persist.persistStage({
      projectRoot: dir, reqId: 'REQ-20261227-001', changeId: 'demo', stage: 'proposal',
      handoffText: text, strategy: 'new-session'
    });
    assert.ok(saved.handoffFile.includes(path.join('.ai-standard', 'local', 'context')));
    assert.equal(cm.persist.listStages(dir).length, 1);
    assert.equal(cm.persist.readLatestHandoff(dir).text, text);
    assert.equal(cli(['context', 'validate', '--project', dir, '--file', saved.handoffFile]).status, 0);
    assert.equal(cli(['context', 'plan', '--project', dir, '--file', saved.handoffFile, '--strategy', 'compaction']).status, 0);
    const blocked = cli(['context', 'status', '--project', dir, '--change', 'missing', '--stage', 'proposal', '--json']);
    assert.match(blocked.stdout, /BLOCKED/);
  } finally { rmrf(dir); }
});

test('Context Management 零配置追溯锚现场解析（2.10.1）', () => {
  const dir = project();
  try {
    const cm = require('../context-management/cli');
    fs.mkdirSync(path.join(dir, 'openspec'), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'standard', 'openspec', 'config.yaml'), path.join(dir, 'openspec', 'config.yaml'));
    // 无活跃 Change：静默 BLOCKED，不猜测、不回溯
    const empty = cm.trace.resolveTrace({ projectRoot: dir, options: {} });
    assert.equal(empty.conclusion, 'BLOCKED');
    assert.match(empty.reasons.join('；'), /无活跃 OpenSpec Change/);
    assert.equal(cli(['context', 'trace', '--project', dir, '--json']).status, 1);

    // 构造与业务项目同构的活跃 Change + proposal 必填追溯行
    const changeId = '2026-12-27-req-20261227-002-be';
    const changeDir = path.join(dir, 'openspec', 'changes', changeId);
    fs.mkdirSync(changeDir, { recursive: true });
    fs.mkdirSync(path.join(dir, 'openspec', 'schemas'), { recursive: true });
    fs.cpSync(path.join(ROOT, 'standard', 'openspec', 'schemas', 'team-spec-driven'),
      path.join(dir, 'openspec', 'schemas', 'team-spec-driven'), { recursive: true });
    const proposal = path.join(changeDir, 'proposal.md');
    const proposeText = '# Proposal\n\n## 追溯与需求信息（团队扩展）\n\n'
      + '- **REQ ID**：REQ-20261227-002\n'
      + '- **Confluence PRD 链接与版本**：https://example.atlassian.net/wiki/REQ-20261227-002 ｜ v1（2026-12-27T10:23:11Z）\n'
      + '- **变更分级**：`L2`（完整变更）\n\n'
      + '## Why\n\nx\n\n## What Changes\n\n- x\n\n## Capabilities\n\n'
      + '### New Capabilities\n- `user-auth`: demo\n\n### Modified Capabilities\n\n## Impact\n\nnone\n';
    fs.writeFileSync(proposal, proposeText);

    const r = cm.trace.resolveTrace({ projectRoot: dir, options: {} });
    assert.equal(r.conclusion, 'PASS');
    assert.equal(r.reqId, 'REQ-20261227-002');
    assert.equal(r.changeId, changeId);
    assert.equal(r.confluenceVersion, 'v1');
    assert.match(r.confluenceUrl, /REQ-20261227-002$/);
    assert.equal(r.level, 'L2');
    assert.ok(r.sources.some((s) => s.includes('proposal.md@sha256:')));
    assert.equal(cli(['context', 'trace', '--project', dir, '--json']).status, 0);
    const traced = JSON.parse(cli(['context', 'trace', '--project', dir, '--json']).stdout);
    assert.equal(traced.reqId, 'REQ-20261227-002');

    // status 默认解析活跃 Change；退出码与权威判定一致，且追溯锚零配置解析成功
    const st = cli(['context', 'status', '--project', dir, '--stage', 'proposal', '--json']);
    const parsed = JSON.parse(st.stdout);
    assert.equal(parsed.stage, 'proposal');
    assert.equal(parsed.trace.conclusion, 'PASS');
    assert.equal(parsed.trace.changeId, changeId);
    assert.equal(st.status, parsed.conclusion === 'PASS' ? 0 : 1);

    // options 仅作显式覆盖与消歧；非法 changeId 拒绝（不把归档当活跃）
    assert.equal(cm.trace.resolveTrace({ projectRoot: dir, options: { confluenceVersion: 'v3' } }).confluenceVersion, 'v3');
    assert.equal(cm.trace.resolveTrace({ projectRoot: dir, options: { changeId: 'archived-xyz' } }).conclusion, 'BLOCKED');

    // 多活跃 Change：按 proposal.md 的 REQ ID 唯一消歧，否则 BLOCKED
    const second = path.join(dir, 'openspec', 'changes', '2026-12-27-req-20261227-003-be');
    fs.mkdirSync(second, { recursive: true });
    fs.writeFileSync(path.join(second, 'proposal.md'), proposeText.replaceAll('REQ-20261227-002', 'REQ-20261227-003'));
    assert.equal(cm.trace.resolveTrace({ projectRoot: dir, options: {} }).conclusion, 'BLOCKED');
    assert.equal(cm.trace.resolveTrace({ projectRoot: dir, options: { reqId: 'REQ-20261227-003' } }).changeId,
      '2026-12-27-req-20261227-003-be');
    assert.equal(cm.trace.resolveTrace({ projectRoot: dir, options: { changeId } }).changeId, changeId);
  } finally { rmrf(dir); }
});

test('Main 编排化与 requirement / spec 两个内容型子 Agent 随基线生效（2.11.0）', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const read = (p) => fs.readFileSync(path.join(dir, p), 'utf8');
    const agentDir = path.join(dir, '.opencode', 'agents');

    // 5 个基线 Agent 定义落盘且纳入外部基线哈希；.ai-standard/ 内基线文件数不变
    assert.deepEqual(fs.readdirSync(agentDir).sort(),
      ['coder.md', 'main.md', 'requirement.md', 'review.md', 'spec.md']);
    const state = JSON.parse(read('.ai-standard/INSTALLED.json'));
    assert.equal(Object.keys(state.externalFiles).length, 10);
    assert.equal(Object.keys(state.files).length, 29);
    assert.equal(state.version, '2.13.0');

    // Main 只保留流程运转：白名单放行 4 个子 Agent，自身不写实现与工件
    const main = read('.opencode/agents/main.md');
    assert.match(main, /mode: primary/);
    assert.match(main, /只保留流程运转/);
    assert.match(main, /不整理文档差异/);
    for (const n of ['requirement', 'spec', 'coder', 'review']) {
      assert.ok(new RegExp('resource: "' + n + '"[\\s\\S]*?effect: allow').test(main), '白名单缺少 ' + n);
    }
    assert.match(main, /派单与收口纪律/);
    assert.match(main, /交接产物/);

    // 分支、审批、文档同步与合并归档节点贯通：基于当前分支，MR 合并后 Archive
    assert.match(main, /基于\*\*当前分支\*\*创建本次需求的独立分支/);
    assert.match(main, /合并审批 → MR 合并/);
    assert.match(main, /不得沿用修改前结论/);
    assert.match(read('.ai-standard/common/rules/04-git-and-traceability.md'), /一个需求一个分支/);
    assert.match(read('.ai-standard/skills/git-workflow-guard/SKILL.md'), /AI 未绕过 MR 直接合并/);
    assert.match(read('.ai-standard/agents-rules.md'), /MR 已合并.*执行 OpenSpec Archive/);

    // 两个新 Agent：subagent + 禁止递归派单 + 输入白名单 + 回传契约 + 人工确认归 Main
    for (const [name, skill] of [
      ['requirement', /requirement-fetch[\s\S]*grill-me/],
      ['spec', /team-change-classify[\s\S]*team-spec-driven/]
    ]) {
      const text = read('.opencode/agents/' + name + '.md');
      assert.match(text, /mode: subagent/);
      assert.match(text, /action: subagent[\s\S]*effect: deny/);
      assert.match(text, /派单输入白名单/);
      assert.match(text, /单次完整文本/);
      assert.match(text, /结论最小集/);
      assert.match(text, /人工确认/);
      assert.match(text, /不回传/);
      assert.match(text, skill);
    }

    // 规范正文与摘要同步为 5 Agent，check 仍 16 PASS 且名单由 agentNames() 动态给出
    const rules = read('.ai-standard/agents-rules.md');
    assert.match(rules, /5 个 Agent 的\*\*可执行定义\*\*/);
    assert.match(rules, /只放行 `requirement` \/ `spec` \/ `coder` \/ `review`/);
    assert.match(rules, /\*\*8\.4 Agent 派单与子会话\*\*/);
    assert.match(read('AGENTS.md'), /5 个定义位于/);
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
    assert.match(checked.items.find((i) => i.name === 'OpenCode Agents').detail,
      /5 个定义就绪（main \/ coder \/ requirement \/ review \/ spec）/);

    // 团队 Skill 仍 5 个、opencode.jsonc 团队项不变、包 79 文件
    const cfg = JSON.parse(read('ai-standard.config.json'));
    assert.equal(cfg.version, '2.13.0');
    assert.deepEqual(cfg.opencode.agents, ['main', 'coder', 'requirement', 'review', 'spec']);
    assert.equal(require('../package.json').aiDevStandard.skills.length, 5);
    const oc = read('opencode.jsonc');
    assert.match(oc, /"default_agent": "main"/);
    assert.doesNotMatch(oc, /context-management/);
    const packed = spawnSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
    });
    assert.equal(packed.status, 0, packed.stderr);
    assert.equal(JSON.parse(packed.stdout)[0].files.length, 79);
  } finally { rmrf(dir); }
});

test('Context Management 判定表覆盖 requirement 阶段与非 OpenSpec 结论产物（2.12.0）', () => {
  const dir = project();
  try {
    assert.equal(cli(['init', '--project', dir]).status, 0);
    const cm = require('../context-management/cli');
    const evDir = path.join(dir, '.ai-standard', 'local', 'context', 'evidence');
    fs.mkdirSync(evDir, { recursive: true });
    const evFile = path.join(evDir, 'requirement.json');

    // 判定表与 L1 / L2 阶段列表覆盖 requirement
    assert.ok(cm.stageStatus.EVIDENCE_STAGES.includes('requirement'));
    assert.ok(cm.stageStatus.STAGES.includes('requirement'));
    assert.equal(cm.stageStatus.stagesForLevel('L1').join(','), 'requirement,verification,review');
    assert.equal(cm.stageStatus.stagesForLevel('L2')[0], 'requirement');
    // 无证据：BLOCKED；无活跃 Change 时追溯锚仍静默 BLOCKED，不猜测
    assert.equal(cm.stageStatus.stageStatus({ projectRoot: dir, stage: 'requirement' }).conclusion, 'BLOCKED');
    assert.equal(cm.trace.resolveTrace({ projectRoot: dir, options: {} }).conclusion, 'BLOCKED');

    const base = {
      stage: 'requirement', reqId: 'REQ-20261228-001',
      confluenceUrl: 'https://example.atlassian.net/wiki/REQ-20261228-001',
      confluenceVersion: 'v1', decisionSection: '需求评审与决策记录 5.1–5.4',
      level: 'L2', confirmedDecisions: [], pendingClarifications: ['待人工确认']
    };
    // 未人工确认：NEEDS_HUMAN_REVIEW，不触发交接
    fs.writeFileSync(evFile, JSON.stringify({ ...base, conclusion: 'NEEDS_HUMAN_REVIEW' }, null, 2));
    assert.equal(cm.stageStatus.stageStatus({ projectRoot: dir, stage: 'requirement' }).conclusion, 'NEEDS_HUMAN_REVIEW');
    assert.equal(cm.runStageCompletion({ projectRoot: dir, stage: 'requirement' }).conclusion, 'BLOCKED',
      '未人工确认不得通过追溯锚解析与交接');

    // 人工确认后 PASS：判定 / 追溯锚 / Handoff 端到端（Change 尚未创建，不依赖 openspec CLI）
    fs.writeFileSync(evFile, JSON.stringify({ ...base, conclusion: 'PASS', confirmedDecisions: ['D-01（人工确认）'] }, null, 2));
    const st = cm.stageStatus.stageStatus({ projectRoot: dir, stage: 'requirement' });
    assert.equal(st.conclusion, 'PASS');
    assert.ok(st.artifactFingerprint && st.artifactFingerprint !== 'no-fingerprint', '证据指纹应随内容变化');
    assert.ok(st.sources.some((s) => s.includes('evidence/requirement.json')));

    const trace = cm.trace.resolveTrace({ projectRoot: dir, options: {} });
    assert.equal(trace.conclusion, 'PASS');
    assert.equal(trace.reqId, base.reqId);
    assert.equal(trace.confluenceVersion, 'v1');
    assert.equal(trace.changeId, null, 'requirement 阶段尚未创建 Change，不得编造');
    assert.ok(trace.sources.some((s) => s.includes('requirement.json@sha256:')));

    const run = cm.runStageCompletion({ projectRoot: dir, stage: 'requirement' });
    assert.equal(run.conclusion, 'PASS');
    assert.equal(run.strategy, 'new-session');
    assert.equal(cm.handoff.validateHandoff(run.handoffText).conclusion, 'PASS');
    assert.match(cm.handoff.parseField(run.handoffText, 'changeId'), /尚未创建 Change/);
    assert.match(cm.handoff.parseField(run.handoffText, '下一阶段入口'), /spec Agent/);
    const bad = cm.handoff.buildHandoff({ ...base, stage: 'proposal', conclusion: 'PASS' });
    assert.equal(cm.handoff.validateHandoff(bad).conclusion, 'BLOCKED', '未创建 Change 说明仅允许 requirement 阶段');
    assert.equal(cli(['context', 'status', '--project', dir, '--stage', 'requirement', '--json']).status, 0);
    assert.equal(cli(['context', 'trace', '--project', dir, '--json']).status, 0);

    // 证据内容更新 → 指纹变化 → 新 eventKey，不被 ctx.storage 去重吞掉
    const before = run.eventKey;
    fs.writeFileSync(evFile, JSON.stringify({
      ...base, conclusion: 'PASS', confirmedDecisions: ['D-01（人工确认）', 'D-02（人工确认）']
    }, null, 2));
    const after = cm.stageStatus.stageStatus({ projectRoot: dir, stage: 'requirement' });
    const nextKey = cm.stageStatus.eventKey({
      reqId: base.reqId, change: null, stage: 'requirement', artifactFingerprint: after.artifactFingerprint
    });
    assert.notEqual(nextKey, before, '证据更新应产生新事件键');

    // 判定表文档同步；check 仍 16 PASS，包 79 文件不变
    assert.match(fs.readFileSync(path.join(ROOT, 'context-management', 'methods', 'stage-completion.md'), 'utf8'),
      /\| `requirement` \|/);
    const checked = JSON.parse(cli(['check', '--project', dir, '--json']).stdout);
    assert.equal(checked.summary.pass, 16);
    assert.equal(checked.summary.fail, 0);
    const packed = spawnSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024
    });
    assert.equal(packed.status, 0, packed.stderr);
    assert.equal(JSON.parse(packed.stdout)[0].files.length, 79);
  } finally { rmrf(dir); }
});
