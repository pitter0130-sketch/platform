/**
 * 本地多仓批量辅助脚本（不安装依赖、不打包、不启服务）。
 * 用法（在 platform/ 目录执行，或在 micro-front/ 根目录执行 node ./platform/scripts/run-all.mjs ...）：
 *   pnpm run:all lint
 *   pnpm run:all typecheck
 *   pnpm run:all format:check
 *   pnpm run:all sync:platform
 *   pnpm run:all use:registry local|online
 *   pnpm run:all check:versions [-- --strict]
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const platformRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = path.resolve(platformRoot, '..');
const [command, ...restArgs] = process.argv.slice(2).filter((arg) => arg !== '--');

function listAppDirs() {
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^h5-(main|sub-)/.test(entry.name))
    .map((entry) => path.join(root, entry.name))
    .filter((dir) => existsSync(path.join(dir, 'package.json')))
    .sort();
}

function runIn(dir, cmd, args) {
  console.log(`\n=== [${path.basename(dir)}] ${cmd} ${args.join(' ')} ===`);
  const res = spawnSync(cmd, args, { cwd: dir, stdio: 'inherit', shell: false });
  return res.status ?? 1;
}

function main() {
  if (!command) {
    console.error(
      '用法: pnpm run:all <lint|typecheck|format:check|sync:platform|use:registry|check:versions>（或在根目录执行 node ./platform/scripts/run-all.mjs ...）',
    );
    process.exit(1);
  }

  if (command === 'check:versions') {
    const code = runIn(platformRoot, process.execPath, [
      path.join(platformRoot, 'scripts/check-versions.mjs'),
      ...restArgs,
    ]);
    process.exit(code);
  }

  const supported = new Set(['lint', 'typecheck', 'format:check', 'sync:platform', 'use:registry']);
  if (!supported.has(command)) {
    console.error(`不支持的命令: ${command}`);
    process.exit(1);
  }

  const dirs = listAppDirs();
  const failed = [];
  for (const dir of dirs) {
    const args = command === 'use:registry' ? ['run', command, '--', ...restArgs] : [command, ...restArgs];
    const code = runIn(dir, 'pnpm', args);
    if (code !== 0) failed.push(path.basename(dir));
  }

  if (failed.length > 0) {
    console.error(`\n[run-all] 失败仓库 (${failed.length}): ${failed.join(', ')}`);
    process.exit(1);
  }
  console.log(`\n[run-all] 全部 ${dirs.length} 个应用执行成功。`);
}

main();
