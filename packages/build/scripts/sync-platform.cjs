/**
 * 强制从当前 .npmrc 指向的 @micro-ky 源重拉依赖（同版本覆盖发布后用）。
 * 用法：在应用根目录 pnpm sync:platform
 */
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const names = new Set();

for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
  for (const name of Object.keys(pkg[field] || {})) {
    if (name.startsWith('@micro-ky/')) names.add(name);
  }
}
for (const name of Object.keys(pkg.pnpm?.overrides || {})) {
  if (name.startsWith('@micro-ky/')) names.add(name);
}

const list = [...names].sort();
if (list.length === 0) {
  console.log('未找到 @micro-ky/* 依赖，跳过');
  process.exit(0);
}

console.log(`强制重装：${list.join(' ')}`);
const result = spawnSync('pnpm', ['update', ...list, '--force'], {
  cwd: root,
  stdio: 'inherit',
  env: process.env,
});
process.exit(result.status ?? 1);
