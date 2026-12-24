'use strict';

const path = require('path');
const { spawnSync } = require('child_process');
const paths = require('../paths');
const u = require('../utils');
const manifest = require('../manifest');
const agents = require('../agents');
const opencode = require('../opencode');

/** 把 OpenSpec CLI 声明为业务项目 devDependency，由团队规范锁定版本 */
function ensureOpenSpecDependency(projectRoot) {
  const file = path.join(projectRoot, 'package.json');
  if (!u.exists(file)) return { action: 'skipped' };
  const meta = paths.meta();
  const pkg = u.readJson(file);
  const name = meta.openspecPackage;
  const version = meta.openspecVersion;
  if (!name || !version) return { action: 'skipped' };
  pkg.devDependencies = pkg.devDependencies || {};
  const action = pkg.devDependencies[name] === version ? 'unchanged' : 'updated';
  pkg.devDependencies[name] = version;
  u.writeJson(file, pkg);
  return { action, name, version, file };
}

/** 业务项目依赖安装；失败时终止 init，避免留下“声明了但没装”的假 PASS */
function installDependencies(projectRoot) {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const r = spawnSync(npm, ['install'], { cwd: projectRoot, stdio: 'inherit' });
  if (r.status !== 0) u.die('npm install 失败：请检查网络/registry 后手动执行 npm install，再运行 npx ai-dev-standard check');
}

/**
 * 安装前预检 OpenSpec CLI 是否已装：先看业务项目本地 node_modules/.bin，再看 PATH 中的全局命令。
 * 团队采用「命令可用即跳过」口径，不强制 CLI 版本与锁定版本一致，只在输出中提示版本差异。
 * @param {string} projectRoot 业务项目根目录
 * @param {object} [env] 供测试注入的子进程环境变量
 */
function detectOpenSpecCli(projectRoot, env) {
  const bin = process.platform === 'win32' ? 'openspec.cmd' : 'openspec';
  const local = path.join(projectRoot, 'node_modules', '.bin', bin);
  if (u.exists(local)) return { available: true, source: 'project', version: null };
  const r = spawnSync(bin, ['--version'], { encoding: 'utf8', ...(env ? { env } : {}) });
  if (r.error || r.status !== 0) return { available: false, source: null, version: null };
  const matched = (r.stdout || '').match(/\d+\.\d+\.\d+(?:[-+][\w.]+)?/);
  return { available: true, source: 'global', version: matched ? matched[0] : null };
}

function buildConfig() {
  const meta = paths.meta();
  return {
    $comment: '团队规范接入配置。项目可调整 reqIdPattern / userStoryIdPattern / commitPattern / git.strict 等项目级适配项；不得删除 REQ ID 关联、不得修改 schema。',
    package: paths.packageJson().name,
    version: paths.version(),
    specDocVersion: meta.specDocVersion,
    installedAt: new Date().toISOString(),
    baselineDir: meta.targetDir,
    overlayDir: meta.targetDir + '/' + manifest.OVERLAY_DIR,
    agentsFile: meta.agentsFile,
    skillsDir: meta.targetDir + '/skills',
    openspec: {
      config: 'openspec/config.yaml',
      schema: meta.openspecSchema
    },
    opencode: {
      agentsDir: '.opencode/agents',
      config: 'opencode.jsonc',
      defaultAgent: 'main',
      agents: opencode.agentNames()
    },
    reqIdPattern: meta.reqIdPattern,
    userStoryIdPattern: null,
    commitPattern: null,
    git: { hook: false, strict: false }
  };
}

function addScripts(projectRoot) {
  const file = path.join(projectRoot, 'package.json');
  if (!u.exists(file)) return [];
  const pkg = u.readJson(file);
  pkg.scripts = pkg.scripts || {};
  const wanted = {
    'standard:check': 'ai-dev-standard check',
    'standard:sync': 'ai-dev-standard sync',
    'standard:status': 'ai-dev-standard status'
  };
  const added = [];
  for (const [k, v] of Object.entries(wanted)) {
    if (!pkg.scripts[k]) { pkg.scripts[k] = v; added.push(k); }
  }
  if (added.length) u.writeJson(file, pkg);
  return added;
}

function run(opts) {
  const projectRoot = path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
  const state = manifest.readState(projectRoot);
  if (state && !opts.force) {
    u.die('检测到已安装 ' + state.package + '@' + state.version + '。升级请执行：npx ai-dev-standard sync（重建安装可加 --force）。');
  }

  u.title('安装团队 AI 研发规范 ' + paths.version() + '（规范文档 ' + paths.meta().specDocVersion + '）');
  u.info('业务项目：' + projectRoot);

  const target = paths.targetDir(projectRoot);
  u.ensureDir(target);

  // 1. 公共基线文件（只读基线，项目不得直接修改）
  for (const rel of manifest.installedBaselineFiles()) {
    u.copyFile(path.join(paths.baselineDir(), rel), path.join(target, rel));
  }
  u.ok('公共基线：' + manifest.installedBaselineFiles().length + ' 个文件 → ' + u.rel(projectRoot, target));

  // 2. 项目级扩展目录（不纳入基线校验）
  const overlayReadme = path.join(target, manifest.OVERLAY_DIR, 'README.md');
  if (!u.exists(overlayReadme)) {
    u.writeText(overlayReadme, [
      '# 项目级扩展目录',
      '',
      '本目录用于存放项目自身的技术栈规范、业务领域知识与规则补充。',
      '',
      '- 允许：新增项目自定义内容，适配实际技术栈和业务上下文。',
      '- 禁止：削弱或覆盖 `.ai-standard/` 公共基线中的团队强制规则。',
      '- `sync` 与 `check` 不会改动本目录内容。',
      ''
    ].join('\n'));
  }

  // 3. OpenCode Agent 定义（安装到 .opencode/agents/，纳入基线哈希校验）
  const agentList = opencode.installAgents(projectRoot);
  u.ok('OpenCode Agents：' + agentList.length + ' 个定义 → .opencode/agents (' + agentList.map((f) => path.basename(f, '.md')).join(', ') + ')');
  const oc = opencode.ensureConfig(projectRoot);
  if (oc.action === 'kept-custom') u.warn('已存在 ' + u.rel(projectRoot, oc.file) + ' 的 default_agent=' + oc.value + '，保留项目设置；团队规范要求为 main，请人工确认');
  else u.ok('OpenCode 配置：default_agent: main（' + oc.action + ' → ' + u.rel(projectRoot, oc.file) + '）');
  u.ok('OpenCode Skill 注册：' + opencode.SKILL_SOURCE + '（' + oc.skillsAction + ' → ' + u.rel(projectRoot, oc.file) + '）');
  u.ok('OpenCode 规范指令：' + opencode.INSTRUCTION_SOURCE + '（' + oc.instructionAction + ' → ' + u.rel(projectRoot, oc.file) + '）');
  u.ok('OpenCode 工具输出上限：tool_output（' + oc.toolOutputAction + ' → ' + u.rel(projectRoot, oc.file) + '；仅兜底，工具结果纪律见 .ai-standard/agents-rules.md §7）');
  const mcp = opencode.confluenceMcp();
  u.ok('Confluence MCP：' + mcp.name + ' → ' + mcp.url + '（' + oc.mcpAction + '；OAuth 授权请执行 opencode mcp auth ' + mcp.name + '）');

  // 3b. 项目本地 OpenSpec schema（原生 CLI 只解析 <project>/openspec/schemas/<name>/）
  const schemaFiles = manifest.installExternalSchemas(projectRoot);
  u.ok('OpenSpec 定制 Schema：' + schemaFiles.length + ' 个文件 → openspec/schemas/' + paths.meta().openspecSchema + '/（' + paths.meta().openspecSchema + '）');

  // 4. 安装状态清单（基线哈希）
  manifest.writeState(projectRoot, manifest.buildState());
  u.ok('基线清单：' + u.rel(projectRoot, paths.installedStateFile(projectRoot)));

  // 5. 接入配置（--force 重建时保留项目级适配项）
  const cfgFile = paths.configFile(projectRoot);
  const base = buildConfig();
  const old = u.readJsonIfExists(cfgFile);
  const cfg = old ? Object.assign({}, base, {
    installedAt: base.installedAt,
    reqIdPattern: old.reqIdPattern || base.reqIdPattern,
    userStoryIdPattern: old.userStoryIdPattern || null,
    commitPattern: old.commitPattern || null,
    git: Object.assign({}, base.git, old.git || {})
  }) : base;
  u.writeJson(cfgFile, cfg);
  u.ok('接入配置：' + u.rel(projectRoot, cfgFile));

  // 6. AGENTS.md 托管区块（保留项目原有内容）
  const action = agents.inject(projectRoot);
  u.ok('AGENTS.md 托管区块：' + action + ' → ' + u.rel(projectRoot, paths.agentsFile(projectRoot)));

  // 7. OpenSpec 项目级配置（已存在则绝不覆盖）
  const osCfg = paths.openspecConfigFile(projectRoot);
  if (!u.exists(osCfg)) {
    u.copyFile(path.join(paths.baselineDir(), 'openspec', 'config.yaml'), osCfg);
    u.ok('OpenSpec 项目配置：' + u.rel(projectRoot, osCfg));
  } else {
    u.warn('已存在 ' + u.rel(projectRoot, osCfg) + '，保留项目现有配置；请确认 schema 为 ' + paths.meta().openspecSchema);
  }

  // 8. npm scripts
  if (opts.scripts !== false) {
    const added = addScripts(projectRoot);
    if (added.length) u.ok('package.json scripts：' + added.join(', '));
    else u.dim('package.json scripts 已存在或未找到 package.json，跳过');
  }

  // 8b. OpenSpec CLI 作为业务项目 devDependency 锁定版本；已装 CLI 时不再触发 npm install
  const dep = ensureOpenSpecDependency(projectRoot);
  if (dep.action !== 'skipped') u.ok('OpenSpec CLI 依赖：' + dep.name + '@' + dep.version + '（' + dep.action + ' → package.json devDependencies）');
  const skipInstall = opts.install === false || process.env.AI_STANDARD_NO_INSTALL === '1';
  if (dep.action !== 'skipped' && !skipInstall) {
    const cli = detectOpenSpecCli(projectRoot);
    if (cli.available) {
      u.ok('OpenSpec CLI 预检：已检测到' + (cli.source === 'project' ? '项目本地' : '全局') + '命令' + (cli.version ? ' ' + cli.version : '') + '，跳过 npm install（不生成 node_modules）');
      if (cli.version && cli.version !== dep.version) {
        u.warn('检测到的 CLI 版本与团队锁定版本 ' + dep.version + ' 不一致；若出现 Schema / 命令行为差异，请手动执行 npm install 或升级已装 CLI');
      }
      u.dim('package.json 的 devDependencies 声明保持不变，check 结论不受影响');
    } else {
      u.info('正在安装业务项目依赖（npm install）…');
      installDependencies(projectRoot);
      u.ok('依赖安装完成：openspec CLI 可直接通过 npx / npm scripts 使用');
    }
  } else if (dep.action === 'updated' || dep.action === 'unchanged') {
    u.dim('已跳过 npm install（--no-install / AI_STANDARD_NO_INSTALL）；请手动执行 npm install 后再运行 npx ai-dev-standard check');
  }

  // 9. 可选 Git Hook
  if (opts.hooks) {
    const hooks = require('./hooks');
    const hookCfg = u.readJson(cfgFile);
    hookCfg.git = hookCfg.git || {};
    hookCfg.git.hook = true;
    u.writeJson(cfgFile, hookCfg);
    hooks.run({ force: opts.force, project: projectRoot }, []);
  }

  u.title('安装完成');
  u.log('  下一步：');
  u.log('    npx ai-dev-standard check         # 校验接入完整性');
  u.log('    npx ai-dev-standard hooks         # 可选：安装 commit-msg 门禁');
  u.log('    git add AGENTS.md ai-standard.config.json .ai-standard openspec/config.yaml openspec/schemas .opencode/agents opencode.jsonc package.json package-lock.json');
  u.dim('建议把 .ai-standard/、AGENTS.md、ai-standard.config.json、openspec/config.yaml、openspec/schemas/、.opencode/agents/、opencode.jsonc 纳入版本管理，');
  u.dim('使未执行 npm install 的环境（CI / IDE）也能读取到规范基线。');
}

module.exports = { run, buildConfig, addScripts, ensureOpenSpecDependency, detectOpenSpecCli };
