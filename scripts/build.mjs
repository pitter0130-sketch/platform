/**
 * 把运行时包编成 JavaScript，并带上 css、json 和站点图。
 * 入口：pnpm build [-- --name=shared] [-- --all]
 * --name：只编指定包（目录名或 @micro-ky/xxx，逗号分隔）；显式指定时强制重编。
 * 未指定 --name：只编 src/配置相对 dist 有改动（或尚无 dist）的包；--all 强制全量。
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverPackages } from './package-graph.mjs';
import { hasFlag, takeArg } from './registry-target.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packagesRoot = path.join(root, 'packages');
const rootTsconfig = path.join(root, 'tsconfig.build.json');
const assetExt = new Set([
  '.css',
  '.scss',
  '.json',
  '.svg',
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.ico',
  '.wasm',
]);

/** 文件不存在时返回空，不抛错。 */
function statOrNull(file) {
  try {
    return statSync(file);
  } catch {
    return null;
  }
}

/** 递归收集目录内文件路径。 */
function listFiles(dir, out = []) {
  if (!statOrNull(dir)) return out;
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    if (statSync(abs).isDirectory()) listFiles(abs, out);
    else out.push(abs);
  }
  return out;
}

/** 把 css、json 和图片从 src 拷到 dist。tsc 不会带这些文件。 */
function copyAssets(srcDir, distDir) {
  if (!statOrNull(srcDir)) return;
  for (const name of readdirSync(srcDir)) {
    const from = path.join(srcDir, name);
    const to = path.join(distDir, name);
    if (statSync(from).isDirectory()) {
      copyAssets(from, to);
      continue;
    }
    if (!assetExt.has(path.extname(name))) continue;
    mkdirSync(distDir, { recursive: true });
    cpSync(from, to);
  }
}

/** 目录名 / @micro-ky/xxx → packages 下目录名。 */
function normalizePkgName(raw) {
  const name = raw.replace(/^@micro-ky\//, '').trim();
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error(`包名无效「${raw}」。请用目录名或 @micro-ky/xxx，例如 shared、@micro-ky/sites`);
  }
  return name;
}

/** 解析 --name=shared 或 --name=shared,csr。 */
function selectedNames(argv) {
  const raw = takeArg(argv, 'name');
  if (!raw) return null;
  const names = raw
    .split(',')
    .map((part) => normalizePkgName(part))
    .filter(Boolean);
  if (names.length === 0) {
    throw new Error('请指定包名：--name=shared 或 --name=shared,csr');
  }
  return names;
}

/** 输入比 dist 新，或尚无 dist → 需要重编。 */
function needsBuild(dir) {
  const distDir = path.join(dir, 'dist');
  const distFiles = listFiles(distDir);
  if (distFiles.length === 0) return true;

  const inputs = [
    ...listFiles(path.join(dir, 'src')),
    path.join(dir, 'tsconfig.build.json'),
    path.join(dir, 'tsconfig.esm.json'),
    path.join(dir, 'tsconfig.json'),
    path.join(dir, 'package.json'),
    rootTsconfig,
  ].filter((file) => statOrNull(file));

  let newestInput = 0;
  for (const file of inputs) {
    newestInput = Math.max(newestInput, statSync(file).mtimeMs);
  }
  let oldestDist = Number.POSITIVE_INFINITY;
  for (const file of distFiles) {
    oldestDist = Math.min(oldestDist, statSync(file).mtimeMs);
  }
  return newestInput > oldestDist;
}

function buildOne(name) {
  const dir = path.join(packagesRoot, name);
  if (!statOrNull(path.join(dir, 'tsconfig.build.json'))) {
    throw new Error(`packages/${name} 无 tsconfig.build.json，不在编译列表或未配置编译`);
  }
  console.log(`编译 @micro-ky/${name}`);
  rmSync(path.join(dir, 'dist'), { recursive: true, force: true });
  const result = spawnSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.build.json'], {
    cwd: dir,
    stdio: 'inherit',
  });
  if (result.status) process.exit(result.status ?? 1);
  if (existsSync(path.join(dir, 'tsconfig.esm.json'))) {
    const esmResult = spawnSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.esm.json'], {
      cwd: dir,
      stdio: 'inherit',
    });
    if (esmResult.status) process.exit(esmResult.status ?? 1);
    mkdirSync(path.join(dir, 'dist/esm'), { recursive: true });
    writeFileSync(path.join(dir, 'dist/esm/package.json'), JSON.stringify({ type: 'module' }, null, 2) + '\n');
    copyAssets(path.join(dir, 'src'), path.join(dir, 'dist/esm'));
  }
  copyAssets(path.join(dir, 'src'), path.join(dir, 'dist'));
}

function main() {
  const argv = process.argv.slice(2);
  const only = selectedNames(argv);
  const forceAll = hasFlag(argv, 'all');
  const compile = discoverPackages(packagesRoot)
    .filter((node) => node.hasTsBuild)
    .map((node) => node.dirName);

  let names = only;
  if (names) {
    const skipped = names.filter((name) => !compile.includes(name));
    for (const name of skipped) {
      console.log(`跳过 ${name}（无需 tsc，不在编译列表：${compile.join(', ')}）`);
    }
    names = names.filter((name) => compile.includes(name));
    if (names.length === 0) {
      console.log('没有需要编译的包');
      return;
    }
  }

  const ordered = names ? compile.filter((name) => names.includes(name)) : compile;

  let built = 0;
  for (const name of ordered) {
    const dir = path.join(packagesRoot, name);
    if (!statOrNull(dir)) {
      console.log(`跳过 ${name}（packages/${name} 不存在）`);
      continue;
    }
    // 显式 --name 或 --all：强制重编；否则只编有改动的。
    if (!names && !forceAll && !needsBuild(dir)) {
      console.log(`@micro-ky/${name} 无改动，跳过`);
      continue;
    }
    buildOne(name);
    built += 1;
  }

  if (built === 0) console.log('没有需要编译的包');
  else console.log(`编译完成：${built} 个包`);
}

main();
