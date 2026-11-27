/**
 * 预热 site-image-loader 的 sharp 磁盘缓存（node_modules/.cache/site-image）。
 * 冷构建 / CI 先跑一遍，webpack 命中同 hash/宽/质量时跳过 sharp。
 *
 * 用法：
 *   node warm-site-images.cjs [dir ...]
 *   SITE_ID=ayx node warm-site-images.cjs
 * 未传目录时：扫当前应用 assets/common、assets/sites/<SITE_ID>，以及 @micro-ky/sites 站点图。
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const {
  toWebp,
  FULL_WIDTH,
  FULL_QUALITY,
  THUMB_WIDTH,
  THUMB_QUALITY,
  isApng,
  isAnimatedGif,
  RASTER,
} = require("./site-image-loader.cjs");

const CONCURRENCY = Math.max(2, Math.min(8, require("os").cpus().length));

/**
 * 递归收集目录下的位图路径。
 * @param {string} dir
 * @param {string[]} out
 */
function collectRasters(dir, out) {
  if (!dir || !fs.existsSync(dir)) return;
  const st = fs.statSync(dir);
  if (st.isFile()) {
    if (RASTER.test(dir)) out.push(dir);
    return;
  }
  for (const name of fs.readdirSync(dir)) {
    if (name === "node_modules" || name === ".git" || name.startsWith(".")) continue;
    collectRasters(path.join(dir, name), out);
  }
}

/**
 * 解析默认扫描目录：应用 assets + 共享站点图。
 * @param {string} cwd
 * @param {string} siteId
 * @returns {string[]}
 */
function defaultDirs(cwd, siteId) {
  const dirs = [
    path.join(cwd, "assets", "common"),
    path.join(cwd, "assets", "sites", siteId),
  ];
  try {
    const { resolveSiteAssets } = require("./site-alias.cjs");
    const shared = resolveSiteAssets(siteId);
    if (shared) dirs.push(shared);
  } catch {
    // 没有 sites 包时只扫本地 assets
  }
  return [...new Set(dirs.filter((dir) => fs.existsSync(dir)))];
}

/**
 * 预热一批目录。
 * @param {{ cwd?: string, siteId?: string, dirs?: string[] }} opts
 * @returns {Promise<{ warmed: number, skipped: number, files: number }>}
 */
async function warmSiteImages(opts = {}) {
  const cwd = opts.cwd || process.cwd();
  const siteId = opts.siteId || process.env.SITE_ID || "ayx";
  const roots = opts.dirs && opts.dirs.length ? opts.dirs : defaultDirs(cwd, siteId);
  const files = [];
  roots.forEach((dir) => collectRasters(dir, files));

  let warmed = 0;
  let skipped = 0;
  let cursor = 0;

  const workers = Array.from({ length: Math.min(CONCURRENCY, files.length || 1) }, async () => {
    while (cursor < files.length) {
      const index = cursor;
      cursor += 1;
      const file = files[index];
      const content = fs.readFileSync(file);
      if (isApng(content) || isAnimatedGif(content)) {
        skipped += 1;
        continue;
      }
      const hash = crypto.createHash("md5").update(content).digest("hex").slice(0, 8);
      await Promise.all([
        toWebp(content, hash, FULL_WIDTH, FULL_QUALITY),
        toWebp(content, hash, THUMB_WIDTH, THUMB_QUALITY),
      ]);
      warmed += 1;
    }
  });
  await Promise.all(workers);

  return { warmed, skipped, files: files.length };
}

async function main() {
  const argvDirs = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
  const result = await warmSiteImages({
    dirs: argvDirs.length ? argvDirs.map((dir) => path.resolve(dir)) : undefined,
  });
  console.log(
    `[warm-site-images] files=${result.files} warmed=${result.warmed} animated-skipped=${result.skipped}`,
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}

module.exports = { warmSiteImages, defaultDirs };
