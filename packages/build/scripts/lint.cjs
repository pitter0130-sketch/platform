/**
 * 统一 ESLint 执行入口，供主/子应用 `pnpm lint` 调用。
 * 自动定位 @micro-ky/build 或当前应用下的 eslint 可执行文件。
 */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

function findEslintBin(cwd) {
  const exe = process.platform === "win32" ? "eslint.cmd" : "eslint";
  const candidates = [
    path.join(cwd, "node_modules", ".bin", exe),
    path.join(__dirname, "..", "node_modules", ".bin", exe),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) return file;
  }
  try {
    return require.resolve("eslint/bin/eslint.js", { paths: [cwd, __dirname] });
  } catch {
    throw new Error("未找到 eslint，请先在应用目录执行 pnpm install / pnpm sync:platform");
  }
}

const cwd = process.cwd();
const bin = findEslintBin(cwd);
const args = process.argv.slice(2);
const finalArgs = args.length > 0 ? args : ["."];

const result = bin.endsWith(".js")
  ? spawnSync(process.execPath, [bin, ...finalArgs], { cwd, stdio: "inherit", shell: false })
  : spawnSync(bin, finalArgs, { cwd, stdio: "inherit", shell: false });

process.exit(result.status ?? 1);
