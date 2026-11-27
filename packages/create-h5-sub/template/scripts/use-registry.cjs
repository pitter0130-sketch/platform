/**
 * 切换 .npmrc 里的 @micro-ky 源（只维护一份 .npmrc，默认提交线上地址）。
 *   pnpm use:registry -- online
 *   pnpm use:registry -- local
 * 切到 local 后不要把 .npmrc 的改动提交进仓库。
 */
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const npmrcPath = path.join(root, '.npmrc');
const ONLINE = 'https://npm.micro-ky.com';
const LOCAL = 'http://127.0.0.1:4873';
const DEFAULT_NPMRC = [
  'shamefully-hoist=true',
  'strict-peer-dependencies=false',
  'save-prefix=^',
  `@micro-ky:registry=${ONLINE}`,
  '',
].join('\n');

function ensureNpmrc() {
  if (!existsSync(npmrcPath)) {
    writeFileSync(npmrcPath, DEFAULT_NPMRC);
    console.log('已创建默认 .npmrc → 线上源');
    return;
  }
  // 已有文件时补上 save-prefix，避免 add 写成精确版本
  let text = readFileSync(npmrcPath, 'utf8');
  if (!/^save-prefix=/m.test(text)) {
    text = text.trimEnd() + '\nsave-prefix=^\n';
    writeFileSync(npmrcPath, text.endsWith('\n') ? text : `${text}\n`);
  }
}

function setRegistry(url) {
  ensureNpmrc();
  const text = readFileSync(npmrcPath, 'utf8');
  const next = /@micro-ky:registry=/.test(text)
    ? text.replace(/@micro-ky:registry=.*/m, `@micro-ky:registry=${url}`)
    : `${text.trimEnd()}\n@micro-ky:registry=${url}\n`;
  writeFileSync(npmrcPath, next.endsWith('\n') ? next : `${next}\n`);
}

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const action = (args[0] || '').trim();

if (action === 'ensure') {
  ensureNpmrc();
  process.exit(0);
}

if (action === 'online' || action === 'prod') {
  setRegistry(ONLINE);
  console.log(`已切换 @micro-ky → ${ONLINE}`);
  console.log('接着执行：pnpm install   （或 pnpm sync:platform）');
  process.exit(0);
}

if (action === 'local') {
  setRegistry(LOCAL);
  console.log(`已切换 @micro-ky → ${LOCAL}（需先 pnpm registry:start）`);
  console.log('注意：勿将此次 .npmrc 改动提交进仓库；调试结束请 pnpm use:registry -- online');
  console.log('接着执行：pnpm install   （或 pnpm sync:platform）');
  process.exit(0);
}

console.error('用法：pnpm use:registry -- online|local');
process.exit(1);
