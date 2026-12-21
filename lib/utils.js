'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const C = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
  bold: '\x1b[1m'
};

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
function paint(color, text) {
  return useColor ? C[color] + text + C.reset : text;
}

function log(...args) { console.log(...args); }
function ok(...args) { console.log(paint('green', '  ✔ ') + args.join(' ')); }
function warn(...args) { console.log(paint('yellow', '  ! ') + args.join(' ')); }
function fail(...args) { console.log(paint('red', '  ✘ ') + args.join(' ')); }
function info(...args) { console.log(paint('cyan', '  › ') + args.join(' ')); }
function dim(...args) { console.log(paint('gray', '    ' + args.join(' '))); }
function title(...args) { console.log('\n' + paint('bold', args.join(' '))); }
function die(message, code) {
  console.error(paint('red', '[ai-dev-standard] ' + message));
  process.exit(code == null ? 1 : code);
}

function readText(file) {
  return fs.readFileSync(file, 'utf8');
}

function writeText(file, content) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, content, 'utf8');
}

function readJson(file) {
  return JSON.parse(readText(file));
}

function writeJson(file, value) {
  writeText(file, JSON.stringify(value, null, 2) + '\n');
}

function readJsonIfExists(file) {
  return fs.existsSync(file) ? readJson(file) : null;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function exists(file) {
  return fs.existsSync(file);
}

function sha256Content(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function sha256File(file) {
  return sha256Content(fs.readFileSync(file));
}

/** 递归列出目录下的相对文件路径（排序、POSIX 分隔符） */
function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const rel of walk(abs)) out.push(entry.name + '/' + rel);
    } else if (entry.isFile()) {
      out.push(entry.name);
    }
  }
  return out.sort();
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

/** 复制目录（整体覆盖），返回复制的相对路径列表 */
function copyDir(srcDir, destDir) {
  const copied = [];
  for (const rel of walk(srcDir)) {
    copyFile(path.join(srcDir, rel), path.join(destDir, rel));
    copied.push(rel);
  }
  return copied;
}

/**
 * 极简参数解析：
 *   --flag / --no-flag / --key=value / --key value / 位置参数
 */
function parseArgs(argv) {
  const opts = {};
  const positional = [];
  const booleanKeys = new Set(['force', 'yes', 'hooks', 'json', 'scripts', 'strict', 'update-config']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { positional.push(arg); continue; }
    const body = arg.slice(2);
    if (body.startsWith('no-')) { opts[body.slice(3)] = false; continue; }
    const eq = body.indexOf('=');
    if (eq !== -1) { opts[body.slice(0, eq)] = body.slice(eq + 1); continue; }
    if (booleanKeys.has(body)) { opts[body] = true; continue; }
    const next = argv[i + 1];
    if (next != null && !next.startsWith('--')) { opts[body] = next; i++; }
    else opts[body] = true;
  }
  return { opts, positional };
}

function rel(projectRoot, abs) {
  return path.relative(projectRoot, abs).split(path.sep).join('/');
}

function bullet(list) {
  return list.map((x) => '    - ' + x).join('\n');
}

module.exports = {
  C, paint, log, ok, warn, fail, info, dim, title, die,
  readText, writeText, readJson, writeJson, readJsonIfExists,
  ensureDir, exists, sha256Content, sha256File, walk, copyFile, copyDir,
  parseArgs, rel, bullet
};
