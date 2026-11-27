/**
 * 为构建期 API 签名表提供带 TTL 的本地磁盘缓存（默认 24 小时过期自动重算）。
 */
const fs = require("fs");
const path = require("path");

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

function resolveSignMapFn(appRoot) {
  const paths = [appRoot, __dirname];
  try {
    return require(require.resolve("@micro-ky/utils/api-sign", { paths })).signMap;
  } catch {
    return null;
  }
}

function resolveTtlMs(ttlMs) {
  if (typeof ttlMs === "number" && ttlMs >= 0) return ttlMs;
  const fromEnv = Number(process.env.API_SIGNS_CACHE_TTL_MS);
  if (Number.isFinite(fromEnv) && fromEnv >= 0) return fromEnv;
  return DEFAULT_TTL_MS;
}

/**
 * 读取或生成 API 签名表并带 TTL 缓存到 `node_modules/.cache/api-signs/<envKey>.json`。
 * @param {string} appRoot
 * @param {string} envKey - dev | release | prod
 * @param {{ ttlMs?: number; signMap?: (envKey: string) => Promise<Record<string, string>> }} [options]
 * @returns {Promise<Record<string, string>>}
 */
async function loadCachedApiSigns(appRoot, envKey, options = {}) {
  const ttl = resolveTtlMs(options.ttlMs);
  const cacheDir = path.join(appRoot, "node_modules/.cache/api-signs");
  const cacheFile = path.join(cacheDir, `${envKey || "default"}.json`);

  try {
    if (fs.existsSync(cacheFile)) {
      const parsed = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
      if (
        parsed &&
        typeof parsed === "object" &&
        typeof parsed.updatedAt === "number" &&
        parsed.signs &&
        typeof parsed.signs === "object" &&
        Date.now() - parsed.updatedAt < ttl
      ) {
        return parsed.signs;
      }
    }
  } catch {
    // 缓存损坏或格式旧时重算
  }

  const signMap = options.signMap || resolveSignMapFn(appRoot);
  if (typeof signMap !== "function") return {};

  const signs = await signMap(envKey);
  try {
    fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(cacheFile, JSON.stringify({ updatedAt: Date.now(), envKey, signs }));
  } catch {
    // 写入缓存失败不影响构建
  }
  return signs;
}

module.exports = { loadCachedApiSigns, DEFAULT_TTL_MS };
