/**
 * 校验 @micro-ky/build/versions.json 与各 h5-* 应用 package.json 中共享 singleton 依赖版本是否一致。
 * 用法：pnpm check:versions [-- --strict]
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const platformRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspaceRoot = path.resolve(platformRoot, "..");
const versionsPath = path.join(platformRoot, "packages/build/versions.json");
const manifestPath = path.join(platformRoot, "packages/build/shared-manifest.json");

const sharedManifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const SINGLETON_KEYS = [...sharedManifest.coreSingletons, "@micro-ky/components"];

function parseMajorMinor(spec) {
  const cleaned = String(spec || "")
    .trim()
    .replace(/^[\^~>=<=\s]+/, "");
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(cleaned);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), raw: cleaned };
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function main() {
  const strict = process.argv.includes("--strict");
  const versions = readJson(versionsPath);
  const appDirs = readdirSync(workspaceRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^h5-(main|sub-)/.test(entry.name))
    .map((entry) => path.join(workspaceRoot, entry.name))
    .filter((dir) => existsSync(path.join(dir, "package.json")))
    .sort();

  if (appDirs.length === 0) {
    console.log("未在同级目录找到 h5-main / h5-sub-* 仓，跳过检查。");
    return;
  }

  const issues = [];
  const warnings = [];

  for (const dir of appDirs) {
    const pkg = readJson(path.join(dir, "package.json"));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const appName = pkg.name || path.basename(dir);

    for (const key of SINGLETON_KEYS) {
      const targetSpec = versions[key];
      const appSpec = deps[key];
      if (!targetSpec || !appSpec) continue;

      const targetVer = parseMajorMinor(targetSpec);
      const appVer = parseMajorMinor(appSpec);
      if (!targetVer || !appVer) continue;

      if (targetVer.major !== appVer.major || targetVer.minor !== appVer.minor) {
        issues.push(
          `${appName}: ${key} 为 "${appSpec}"，与 versions.json (${targetSpec}) 的主/次版本不一致`,
        );
      } else if (targetVer.raw !== appVer.raw) {
        warnings.push(
          `${appName}: ${key} 为 "${appSpec}"，versions.json 为 "${targetSpec}"（补丁版本不同）`,
        );
      }
    }
  }

  if (warnings.length > 0) {
    console.warn("[check-versions] 补丁版本提示：");
    for (const item of warnings) console.warn(`  - ${item}`);
  }

  if (issues.length > 0 || (strict && warnings.length > 0)) {
    console.error("[check-versions] 发现共享依赖版本漂移：");
    for (const item of issues) console.error(`  - ${item}`);
    process.exit(1);
  }

  console.log(`[check-versions] 已检查 ${appDirs.length} 个应用，核心 singleton 主/次版本均一致。`);
}

main();
