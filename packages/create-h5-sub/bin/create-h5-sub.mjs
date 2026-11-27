#!/usr/bin/env node
/**
 * 全局脚手架：在任意目录生成 h5-sub-<name>（不改 platform / h5-main）。
 * 用法：
 *   create-h5-sub --name=vip [--title=VIP] [--port=3008] [--out=.]
 *   pnpm dlx @micro-ky/create-h5-sub --name=vip
 * 生成后到主应用执行：pnpm register-sub -- --name=vip
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const templateDir = path.join(pkgRoot, 'template');
const DEFAULT_BASE_PORT = 3008;

const usage =
  '用法：create-h5-sub --name=<短名> [--title=<中文名>] [--titleEn=<英文名>] [--port=<端口>] [--out=<目录>]\n' +
  '示例：create-h5-sub --name=vip --title=VIP\n' +
  '在 --out（默认当前目录）下生成 h5-sub-<name>；挂载请到 h5-main 执行 pnpm register-sub';

const textExt = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.cjs',
  '.mjs',
  '.json',
  '.scss',
  '.css',
  '.html',
  '.md',
  '.gitignore',
  '.npmrc',
  '.editorconfig',
  '.prettierignore',
]);

function take(args, key) {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith(`--${key}=`)) return arg.slice(key.length + 3).trim();
    if (arg === `--${key}` && args[i + 1] && !args[i + 1].startsWith('-')) {
      return args[i + 1].trim();
    }
  }
  return '';
}

function normalizeName(raw) {
  const name = String(raw || '')
    .trim()
    .replace(/^h5-sub-/, '')
    .replace(/^h5_sub_/, '');
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error(`名称无效「${raw}」。请用小写字母、数字和连字符，例如 wallet、user-center`);
  }
  if (name === 'main') throw new Error(`「${name}」为保留名`);
  return name;
}

function titleCase(name) {
  return name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function applyTokens(text, vars) {
  let out = text;
  for (const [key, value] of Object.entries(vars)) {
    out = out.split(`__${key}__`).join(String(value));
  }
  return out;
}

/** 扫描目录内已有 h5-sub-* 的 micro.port，取 max+1。 */
function nextPort(scanRoot, explicit) {
  if (explicit) {
    const n = Number(explicit);
    if (!Number.isFinite(n) || n < 1) throw new Error(`端口无效「${explicit}」`);
    return n;
  }
  let max = DEFAULT_BASE_PORT - 1;
  if (!existsSync(scanRoot)) return DEFAULT_BASE_PORT;
  for (const name of readdirSync(scanRoot)) {
    if (!name.startsWith('h5-sub-')) continue;
    const pkgFile = path.join(scanRoot, name, 'package.json');
    if (!existsSync(pkgFile)) continue;
    try {
      const pkg = JSON.parse(readFileSync(pkgFile, 'utf8'));
      const port = Number(pkg.micro?.port);
      if (Number.isFinite(port) && port > max) max = port;
    } catch {
      /* ignore */
    }
  }
  // 也认默认已上线端口上界
  for (const port of [3001, 3002, 3003, 3004, 3005, 3006, 3007]) {
    if (port > max) max = port;
  }
  return max + 1;
}

function copyTemplate(dest, vars) {
  const skipDir = new Set(['.vscode', '.git', 'node_modules', 'dist', '.__mf__temp']);
  const renameOnCopy = { _gitignore: '.gitignore', _npmrc: '.npmrc' };
  function copyTree(from, to) {
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) {
      if (skipDir.has(name)) continue;
      const src = path.join(from, name);
      const outName = renameOnCopy[name] ?? name;
      const out = path.join(to, outName);
      if (statSync(src).isDirectory()) {
        copyTree(src, out);
        continue;
      }
      cpSync(src, out);
      if (/\.(jpg|jpeg|png|gif|webp|ico|woff2?)$/i.test(out)) continue;
      const ext = path.extname(out);
      const base = path.basename(out);
      if (!textExt.has(ext) && !base.startsWith('.')) continue;
      const raw = readFileSync(out, 'utf8');
      const next = applyTokens(raw, vars);
      if (next !== raw) writeFileSync(out, next);
    }
  }
  copyTree(templateDir, dest);
}

function main() {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const rawName = take(args, 'name');
  if (!rawName) {
    console.error(usage);
    process.exit(1);
  }
  if (!existsSync(templateDir)) {
    console.error(`缺少模版：${templateDir}`);
    process.exit(1);
  }

  const key = normalizeName(rawName);
  const titleZh = take(args, 'title') || titleCase(key);
  const titleEn = take(args, 'titleEn') || titleCase(key);
  const outRoot = path.resolve(process.cwd(), take(args, 'out') || '.');
  const pkgName = `h5-sub-${key}`;
  const dest = path.join(outRoot, pkgName);
  if (existsSync(dest)) {
    console.error(`已存在 ${dest}`);
    process.exit(1);
  }

  const port = nextPort(outRoot, take(args, 'port'));
  const mfName = `h5_sub_${key.replace(/-/g, '_')}`;
  const cssPrefix = `h5-${key}`;
  const vars = {
    REMOTE_KEY: key,
    PKG_NAME: pkgName,
    MF_NAME: mfName,
    CSS_PREFIX: cssPrefix,
    PORT: port,
    TITLE_ZH: titleZh,
    TITLE_EN: titleEn,
  };

  copyTemplate(dest, vars);

  console.log(`已创建 ${dest}`);
  console.log(`  key=${key}  mf=${mfName}  port=${port}`);
  console.log(`下一步：`);
  console.log(`  1. cd ${dest} && pnpm install && pnpm server --site=ayx --env=fat`);
  console.log(`  2. 在 h5-main：pnpm register-sub -- --name=${key}`);
  console.log(`     （或 pnpm register-sub -- --path=${dest}）`);
}

main();
