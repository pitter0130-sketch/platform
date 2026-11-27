/**
 * 兼容入口：转发到 @micro-ky/create-h5-sub。
 * 推荐全局安装后任意目录执行 create-h5-sub；挂载用 h5-main 的 register-sub。
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const bin = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../packages/create-h5-sub/bin/create-h5-sub.mjs',
);

console.warn(
  '[addSub] 已迁到 @micro-ky/create-h5-sub（可全局安装）。本命令仅本地转发；挂载请到 h5-main 执行 pnpm register-sub。',
);

const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], {
  stdio: 'inherit',
  cwd: process.cwd(),
});
process.exit(result.status ?? 1);
