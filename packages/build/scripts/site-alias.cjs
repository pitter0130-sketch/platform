/**
 * 按 --site 解析品牌色 / 站点图目录。
 * webpack alias 只指向当前站，其它站的 css、图片不会进包。
 * 分仓原则：应用仓只读已安装的 `@micro-ky/sites`；
 * 仅当本文件仍在 platform 源码树里时，才旁路旁边的 sites 源码。
 */
const fs = require("fs");
const path = require("path");
const { isPlatformSourceTree } = require("./platform-source.cjs");

/** 站点包根目录。 */
function sitesPackageRoot() {
  // platform 仓内改 build/sites：可读旁边源码，免发版
  if (isPlatformSourceTree(__dirname)) {
    const fromBuildSrc = path.resolve(__dirname, "../../sites");
    if (fs.existsSync(path.join(fromBuildSrc, "package.json"))) {
      if (fs.existsSync(path.join(fromBuildSrc, "src")) || fs.existsSync(path.join(fromBuildSrc, "dist"))) {
        return fromBuildSrc;
      }
    }
  }

  // 主/子应用分仓：只用 node_modules 里的 @micro-ky/sites
  return path.dirname(require.resolve("@micro-ky/sites/package.json", { paths: [process.cwd(), __dirname] }));
}

/** 已发布的包用 dist，源码目录里有主题文件时用 src。 */
function sitesContentRoot() {
  const pkgRoot = sitesPackageRoot();
  const dist = path.join(pkgRoot, "dist");
  const src = path.join(pkgRoot, "src");
  if (fs.existsSync(path.join(src, "theme"))) return src;
  if (fs.existsSync(path.join(dist, "theme"))) return dist;
  return dist;
}

/** 找到当前站点的品牌色文件。没有就中断构建。ml2 主题回退 ml。 */
function resolveSiteCss(siteId) {
  const themeId = siteId === "ml2" ? "ml" : siteId;
  const root = sitesContentRoot();
  const preferred = path.join(root, "theme/sites", `${siteId}.css`);
  if (fs.existsSync(preferred)) return preferred;
  const fallback = path.join(root, "theme/sites", `${themeId}.css`);
  if (fs.existsSync(fallback)) return fallback;
  throw new Error(`缺少站点品牌色：${preferred}（--site=${siteId}）`);
}

/** 主应用和子应用共用的图，例如 logo。代码里写 @site/logo.svg。 */
function resolveSiteAssets(siteId) {
  const dir = path.join(sitesContentRoot(), "assets/sites", siteId);
  if (!fs.existsSync(dir)) {
    throw new Error(`缺少站点图片目录：${dir}（--site=${siteId}）`);
  }
  return dir;
}

/**
 * 当前应用自己的图，跟应用发版。
 * 目录是 <当前应用>/assets/sites/<site>，代码里写 @app/hero.jpg。没有这个目录就返回 null。
 */
function resolveAppAssets(siteId) {
  const dir = path.resolve(process.cwd(), "assets/sites", siteId);
  return fs.existsSync(dir) ? dir : null;
}

module.exports = { resolveSiteCss, resolveSiteAssets, resolveAppAssets, sitesPackageRoot };
