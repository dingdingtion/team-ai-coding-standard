'use strict';

const path = require('path');
const fs = require('fs');
const paths = require('../paths');
const u = require('../utils');
const manifest = require('../manifest');
const agents = require('../agents');
const opencode = require('../opencode');
const initCmd = require('./init');

function run(opts) {
  const projectRoot = path.resolve(opts.project || paths.findProjectRoot(process.cwd()));
  const state = manifest.readState(projectRoot);
  if (!state) u.die('尚未安装团队规范，请先执行：npx ai-dev-standard init');

  u.title('同步团队规范基线 ' + state.version + ' → ' + paths.version());

  // 1. 项目不得直接修改公共基线
  const drift = manifest.checkInstalled(projectRoot, state);
  const dirty = [].concat(
    drift.missing.map((f) => '缺失 ' + f),
    drift.modified.map((f) => '被修改 ' + f),
    drift.extra.map((f) => '新增 ' + f)
  );
  if (dirty.length && !opts.force) {
    u.fail('检测到项目直接修改了公共基线（团队规范禁止此行为）：');
    u.log(u.bullet(dirty));
    u.log('  项目自定义内容请放入 ' + (state.targetDir || '.ai-standard') + '/' + manifest.OVERLAY_DIR + '/；新增自定义 Agent 请另取文件名放入 .opencode/agents/；定制模板请通过团队规范包升级，不要直接改 openspec/schemas/');
    u.die('可先还原基线（git checkout -- .ai-standard .opencode/agents openspec/schemas）后重试；或加 --force 用包内基线覆盖上述改动。');
  }
  if (dirty.length && opts.force) u.warn('--force 已指定，将用包内基线覆盖 ' + dirty.length + ' 处本地改动');
  else u.ok('公共基线无本地改动');

  // 2. 计算升级差异
  const up = manifest.checkUpgrade(state);
  if (!up.upgradeAvailable && !opts.force) {
    u.ok('已是最新版本 ' + paths.version() + '，无需同步');
    return;
  }
  if (up.changed.length) u.info('基线文件变更：' + up.changed.length + ' 个');
  if (up.added.length) u.info('基线新增：' + up.added.length + ' 个');
  if (up.removed.length) u.info('基线移除：' + up.removed.length + ' 个');
  if (up.externalChanged.length || up.externalAdded.length || up.externalRemoved.length) {
    u.info('OpenCode Agent 定义：变更 ' + up.externalChanged.length + '，新增 ' + up.externalAdded.length + '，移除 ' + up.externalRemoved.length);
  }

  const target = paths.targetDir(projectRoot);

  // 3. 删除新版已移除的旧基线文件（仅删除哈希未变的旧基线文件）
  for (const rel of up.removed) {
    const abs = path.join(target, rel);
    if (u.exists(abs) && u.sha256File(abs) === state.files[rel]) {
      fs.unlinkSync(abs);
      u.dim('removed ' + rel);
    }
  }

  for (const rel of up.externalRemoved) {
    const abs = path.join(projectRoot, rel);
    if (u.exists(abs) && u.sha256File(abs) === state.externalFiles[rel]) {
      fs.unlinkSync(abs);
      u.dim('removed ' + rel);
    }
  }

  // 4. 覆盖安装当前包版本基线
  for (const rel of manifest.installedBaselineFiles()) {
    u.copyFile(path.join(paths.baselineDir(), rel), path.join(target, rel));
  }
  u.ok('已写入 ' + paths.version() + ' 基线');

  // 4b. 同步 OpenCode Agent 定义与 default_agent 配置
  const agentList = opencode.installAgents(projectRoot);
  u.ok('已同步 ' + agentList.length + ' 个 OpenCode Agent 定义');
  const oc = opencode.ensureConfig(projectRoot);
  if (oc.action === 'kept-custom') u.warn('opencode.jsonc 的 default_agent=' + oc.value + ' 与团队规范不一致，请人工确认并改为 main');
  else u.ok('OpenCode 配置：default_agent: main（' + oc.action + '）');
  u.ok('OpenCode Skill 注册：' + opencode.SKILL_SOURCE + '（' + oc.skillsAction + '）');
  u.ok('OpenCode 规范指令：' + opencode.INSTRUCTION_SOURCE + '（' + oc.instructionAction + '）');
  u.ok('OpenCode 工具输出上限：tool_output（' + oc.toolOutputAction + '；仅兜底，命令输出纪律见 .ai-standard/agents-rules.md §7）');
  const mcp = opencode.confluenceMcp();
  u.ok('Confluence MCP：' + mcp.name + ' → ' + mcp.url + '（' + oc.mcpAction + '）');

  // 4c. 同步项目本地 OpenSpec 定制 schema 与 4 份模板（纳入 externalFiles 哈希校验）
  const schemaFiles = manifest.installExternalSchemas(projectRoot);
  u.ok('已同步 ' + schemaFiles.length + ' 个 OpenSpec 定制 Schema 文件（' + paths.meta().openspecSchema + '）');

  // 5. 更新 AGENTS.md 托管区块（区块外项目内容保留）
  const action = agents.inject(projectRoot);
  u.ok('AGENTS.md 托管区块：' + action);

  // 6. 更新状态清单与接入配置版本
  const newState = manifest.buildState();
  newState.installedAt = state.installedAt;
  newState.updatedAt = new Date().toISOString();
  manifest.writeState(projectRoot, newState);
  u.ok('基线清单已更新');

  const cfgFile = paths.configFile(projectRoot);
  const cfg = u.readJsonIfExists(cfgFile) || {};
  cfg.version = paths.version();
  cfg.specDocVersion = paths.meta().specDocVersion;
  cfg.package = paths.packageJson().name;
  cfg.updatedAt = new Date().toISOString();
  // 升级时同步 schema 声明（旧 2.0.3 项目为 spec-driven，需迁移到团队定制 schema）
  if (cfg.openspec) {
    cfg.openspec.schema = paths.meta().openspecSchema;
    delete cfg.openspec.schemaFile;
  }
  // 升级时同步 OpenCode Agent 名单（角色结构变化时避免配置残留旧 Agent 名）
  if (cfg.opencode) {
    cfg.opencode.agents = opencode.agentNames();
  }
  u.writeJson(cfgFile, cfg);
  u.ok('接入配置版本已更新：' + u.rel(projectRoot, cfgFile));

  // 6b. OpenSpec CLI 依赖版本随团队规范升级；不自动 npm install，由 CI/开发者执行
  const dep = initCmd.ensureOpenSpecDependency(projectRoot);
  if (dep.action === 'updated') u.ok('OpenSpec CLI 依赖已同步：' + dep.name + '@' + dep.version + '；请执行 npm install');
  else if (dep.action !== 'skipped') u.dim('OpenSpec CLI 依赖已是 ' + dep.name + '@' + dep.version);

  // 7. OpenSpec 项目配置：默认保留项目自定义；检测到旧 schema 时做最小迁移
  const osCfg = paths.openspecConfigFile(projectRoot);
  const wanted = paths.meta().openspecSchema;
  const osTemplate = path.join(paths.baselineDir(), 'openspec', 'config.yaml');
  if (opts['update-config'] === true) {
    u.copyFile(osTemplate, osCfg);
    u.ok('已刷新 ' + u.rel(projectRoot, osCfg));
  } else if (!u.exists(osCfg)) {
    u.copyFile(osTemplate, osCfg);
    u.ok('已生成 ' + u.rel(projectRoot, osCfg));
  } else {
    const text = u.readText(osCfg);
    if (new RegExp('^schema:\\s*' + wanted + '\\s*$', 'm').test(text)) {
      u.warn('保留项目现有 ' + u.rel(projectRoot, osCfg) + '（如需按新包重置，使用 --update-config）');
    } else {
      const migrated = text
        .replace(/^schema:.*$/m, 'schema: ' + wanted)
        .replace(/^schemaFile:.*\r?\n?/m, '')
        .replace(/^standardVersion:.*\r?\n?/m, '')
        .replace(/^specDocVersion:.*\r?\n?/m, '');
      fs.writeFileSync(osCfg, migrated);
      u.ok('已把 ' + u.rel(projectRoot, osCfg) + ' 的 schema 迁移为 ' + wanted + '（保留项目其余配置）');
    }
  }

  u.title('同步完成');
  u.log('  建议执行：npx ai-dev-standard check');
}

module.exports = { run };
