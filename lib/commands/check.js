'use strict';

const path = require('path');
const paths = require('../paths');
const u = require('../utils');
const manifest = require('../manifest');
const agents = require('../agents');
const opencode = require('../opencode');

/** 收集校验结果，返回 { conclusion, items, summary } */
function collect(projectRoot) {
  const items = [];
  const add = (level, name, detail) => items.push({ level, name, detail });
  const state = manifest.readState(projectRoot);

  if (!state) {
    add('FAIL', '安装状态', '缺少 ' + u.rel(projectRoot, paths.installedStateFile(projectRoot)) + '，请先执行 npx ai-dev-standard init');
    return { conclusion: 'FAIL', items, state: null };
  }

  // 1. 版本一致性
  if (state.version !== paths.version()) {
    add('FAIL', '接入版本', '已安装 ' + state.version + '，npm 包为 ' + paths.version() + '；请执行 npx ai-dev-standard sync');
  } else add('PASS', '接入版本', state.package + '@' + state.version + '（规范文档 ' + state.specDocVersion + '）');

  // 2. 基线完整性 / 漂移
  const drift = manifest.checkInstalled(projectRoot, state);
  const dirtyCount = drift.missing.length + drift.modified.length + drift.extra.length;
  if (dirtyCount === 0) add('PASS', '公共基线', Object.keys(state.files).length + ' 个基线文件与清单一致');
  else {
    const lines = [].concat(
      drift.missing.map((f) => '缺失 ' + f),
      drift.modified.map((f) => '被修改 ' + f),
      drift.extra.map((f) => '非基线文件 ' + f)
    );
    add('FAIL', '公共基线', '项目直接修改了公共基线：' + lines.join('；'));
  }

  // 3. AGENTS.md 托管区块
  const ag = agents.check(projectRoot);
  if (!ag.present) add('FAIL', 'AGENTS.md', '缺少团队托管区块，可执行 npx ai-dev-standard sync');
  else if (!ag.matches) add('FAIL', 'AGENTS.md', '托管区块内容与基线不一致，可执行 npx ai-dev-standard sync');
  else add('PASS', 'AGENTS.md', '托管区块与基线一致');

  // 4. 接入配置
  const cfg = u.readJsonIfExists(paths.configFile(projectRoot));
  if (!cfg) add('FAIL', '接入配置', '缺少 ' + u.rel(projectRoot, paths.configFile(projectRoot)));
  else {
    const problems = [];
    if (cfg.version !== paths.version()) problems.push('version 未同步');
    if (cfg.package !== paths.packageJson().name) problems.push('package 不匹配');
    if (!cfg.reqIdPattern) problems.push('不得删除 reqIdPattern（REQ ID 关联为团队强制规则）');
    if (!cfg.openspec || cfg.openspec.schema !== paths.meta().openspecSchema) problems.push('OpenSpec schema 必须为 ' + paths.meta().openspecSchema);
    if (problems.length) add('FAIL', '接入配置', problems.join('；'));
    else add('PASS', '接入配置', 'schema=' + cfg.openspec.schema + '，REQ ID 门禁已启用');
  }

  // 5. OpenSpec 项目配置
  const wanted = paths.meta().openspecSchema;
  const osCfg = paths.openspecConfigFile(projectRoot);
  if (!u.exists(osCfg)) add('FAIL', 'OpenSpec 配置', '缺少 openspec/config.yaml');
  else {
    const text = u.readText(osCfg);
    if (!new RegExp('^schema:\\s*' + wanted + '\\s*$', 'm').test(text)) add('FAIL', 'OpenSpec 配置', 'schema 未设置为 ' + wanted);
    else add('PASS', 'OpenSpec 配置', 'schema=' + wanted);
  }

  // 5b. 项目本地 OpenSpec 定制 schema（原生 CLI 只解析 <project>/openspec/schemas/<name>/）
  const installedExternal = (state && state.externalFiles) || {};
  const schemaRels = manifest.schemaBaselineFiles().map((rel) => manifest.destOfExternal(rel));
  const badSchema = schemaRels.filter((rel) => {
    const abs = path.join(projectRoot, rel);
    return !u.exists(abs) || u.sha256File(abs) !== installedExternal[rel];
  });
  if (badSchema.length) add('FAIL', 'OpenSpec 定制 Schema', '缺失或被修改：' + badSchema.join(', ') + '；可执行 npx ai-dev-standard sync');
  else add('PASS', 'OpenSpec 定制 Schema', schemaRels.length + ' 个文件就绪（' + wanted + '，基于原生 spec-driven fork）');

  // 6. 团队 Skill 清单
  const skillsDir = path.join(paths.targetDir(projectRoot), 'skills');
  const expected = paths.meta().skills || [];
  const missingSkills = expected.filter((s) => !u.exists(path.join(skillsDir, s, 'SKILL.md')));
  if (missingSkills.length) add('FAIL', '团队 Skill', '缺少 ' + missingSkills.join(', '));
  else add('PASS', '团队 Skill', expected.length + ' 个团队 Skill 就绪');

  // 7. OpenSpec 原生校验脚本
  const checkSchema = path.join(paths.targetDir(projectRoot), 'openspec', 'scripts', 'check-schema.sh');
  if (!u.exists(checkSchema)) add('FAIL', 'OpenSpec 校验脚本', '缺少 check-schema.sh');
  else add('PASS', 'OpenSpec 校验脚本', 'check-schema.sh 就绪（校验定制 Schema + 委托 openspec validate --strict）');

  // 8. OpenCode Agent 定义
  const expectedAgents = opencode.agentFiles().map((rel) => manifest.destOfExternal(rel));
  const badAgents = expectedAgents.filter((rel) => {
    const abs = path.join(projectRoot, rel);
    return !u.exists(abs) || u.sha256File(abs) !== installedExternal[rel];
  });
  if (badAgents.length) add('FAIL', 'OpenCode Agents', '缺失或被修改：' + badAgents.map((f) => path.basename(f)).join(', ') + '；可执行 npx ai-dev-standard sync');
  else add('PASS', 'OpenCode Agents', expectedAgents.length + ' 个定义就绪（' + opencode.agentNames().join(' / ') + '）');

  const oc = opencode.configStatus(projectRoot);
  if (!oc.present) add('FAIL', 'OpenCode 配置', '缺少 default_agent: main，可执行 npx ai-dev-standard sync');
  else if (oc.defaultAgent !== 'main') add('FAIL', 'OpenCode 配置', 'default_agent=' + oc.defaultAgent + '，团队规范要求为 main');
  else add('PASS', 'OpenCode 配置', 'default_agent: main');

  // 8b. OpenCode 必须显式注册团队 Skill 源，否则 5 个 SKILL.md 装了也不会被发现
  if (!oc.skillsRegistered) add('FAIL', 'OpenCode Skill 注册', '未在 ' + u.rel(projectRoot, oc.file) + ' 的 skills 中注册 ' + opencode.SKILL_SOURCE + '；可执行 npx ai-dev-standard sync');
  else add('PASS', 'OpenCode Skill 注册', 'skills 已注册 ' + opencode.SKILL_SOURCE);

  // 8b-2. 团队规范正文必须通过 instructions 自动加载，AGENTS.md 内的文件引用不会被 OpenCode 解析
  if (!oc.instructionsRegistered) add('FAIL', 'OpenCode 规范指令', '未在 ' + u.rel(projectRoot, oc.file) + ' 的 instructions 中注册 ' + opencode.INSTRUCTION_SOURCE + '；团队规范正文不会自动加载，可执行 npx ai-dev-standard sync');
  else add('PASS', 'OpenCode 规范指令', 'instructions 已加载 ' + opencode.INSTRUCTION_SOURCE);

  // 8b-3. 兜底上限须为正整数且不超过团队默认；只校验字段存在会放过被放宽的安全网
  const lim = opencode.TOOL_OUTPUT_LIMITS;
  const vals = oc.toolOutputValues || {};
  if (!oc.toolOutputConfigured) add('FAIL', 'OpenCode 工具输出上限', '未在 ' + u.rel(projectRoot, oc.file) + ' 配置 tool_output（max_lines / max_bytes）；可执行 npx ai-dev-standard sync 补齐。仅兜底，工具结果纪律见 .ai-standard/agents-rules.md §7');
  else if (!oc.toolOutputValid) add('FAIL', 'OpenCode 工具输出上限', '值不合法：max_lines=' + vals.max_lines + ' / max_bytes=' + vals.max_bytes + '，须为正整数且分别不超过 ' + lim.max_lines + ' / ' + lim.max_bytes + '；sync 不覆盖项目自定义值，请手动改回。仅兜底，工具结果纪律见 .ai-standard/agents-rules.md §7');
  else add('PASS', 'OpenCode 工具输出上限', 'tool_output 已配置且有效（' + vals.max_lines + ' 行 / ' + vals.max_bytes + ' 字节，团队默认 ' + lim.max_lines + ' / ' + lim.max_bytes + '，项目可自定义得更严）；仅兜底，工具结果纪律见 .ai-standard/agents-rules.md §7');

  // 8c. Confluence MCP 端点必须注册；OAuth 凭据由用户自行授权，不纳入哈希校验
  const mcp = opencode.confluenceMcp();
  if (!oc.mcpRegistered) add('FAIL', 'Confluence MCP', '未在 ' + u.rel(projectRoot, oc.file) + ' 注册 ' + mcp.name + ' → ' + mcp.url + '；可执行 npx ai-dev-standard sync，授权用 opencode mcp auth ' + mcp.name);
  else add('PASS', 'Confluence MCP', mcp.name + ' → ' + mcp.url + '（授权状态请用 opencode mcp list 确认）');

  // 8d. OpenSpec CLI 由业务项目 devDependency 锁定版本
  const meta = paths.meta();
  const bizPkg = u.readJsonIfExists(path.join(projectRoot, 'package.json')) || {};
  const declared = (bizPkg.devDependencies || {})[meta.openspecPackage];
  if (declared !== meta.openspecVersion) {
    add('FAIL', 'OpenSpec CLI 依赖', '业务项目 devDependencies 缺少 ' + meta.openspecPackage + '@' + meta.openspecVersion + '；可执行 npx ai-dev-standard sync && npm install');
  } else {
    add('PASS', 'OpenSpec CLI 依赖', meta.openspecPackage + '@' + meta.openspecVersion);
  }

  // 9. 项目级扩展目录（提示项）
  const overlay = path.join(paths.targetDir(projectRoot), manifest.OVERLAY_DIR);
  add(u.exists(overlay) ? 'PASS' : 'WARN', '项目级扩展', u.exists(overlay) ? '存在 ' + u.rel(projectRoot, overlay) : '建议创建 ' + u.rel(projectRoot, overlay) + ' 存放项目自定义规范');

  const fails = items.filter((i) => i.level === 'FAIL');
  const warns = items.filter((i) => i.level === 'WARN');
  return {
    conclusion: fails.length ? 'FAIL' : warns.length ? 'NEEDS_HUMAN_REVIEW' : 'PASS',
    items,
    state,
    summary: { total: items.length, pass: items.filter((i) => i.level === 'PASS').length, warn: warns.length, fail: fails.length }
  };
}

function run(opts) {
  const projectRoot = path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
  const result = collect(projectRoot);
  if (opts.json) {
    u.log(JSON.stringify({ projectRoot, conclusion: result.conclusion, summary: result.summary, items: result.items }, null, 2));
  } else {
    u.title('团队规范接入检查');
    u.info('业务项目：' + projectRoot);
    for (const it of result.items) {
      const fn = it.level === 'PASS' ? u.ok : it.level === 'WARN' ? u.warn : u.fail;
      fn(it.name + '：' + it.detail);
    }
    u.title('结论：' + result.conclusion + '  (' + result.summary.pass + ' PASS / ' + result.summary.warn + ' WARN / ' + result.summary.fail + ' FAIL)');
    if (result.conclusion === 'FAIL') u.dim('存在必须解决的问题：修复后重新执行 npx ai-dev-standard check');
  }
  if (result.conclusion === 'FAIL') process.exitCode = 1;
}

module.exports = { run, collect };
