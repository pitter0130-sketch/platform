/**
 * 主/子应用共用的 Sass additionalData。
 * 只有当前文件会用到主题或品牌 mixin（或会 import 会用到的文件）时，
 * 才注入 $brand，并 @import 共享包里的 mixins.scss。
 */
const fs = require("fs");
const path = require("path");
const { isPlatformSourceTree } = require("./platform-source.cjs");

const MIXIN_USE =
  /@(?:include|mixin)\s+(?:theme-day|theme-night|for-brand)\b|@import\s+["'][^"']*game-skins|@(?:use|import)\s+["'][^"']*theme\/mixins/;

function resolveThemeMixins() {
  try {
    return require.resolve("@micro-ky/sites/theme/mixins.scss", { paths: [process.cwd(), __dirname] });
  } catch (error) {
    // 仅 platform 源码树可读旁边 sites；已发布到应用仓时必须靠 @micro-ky/sites
    if (isPlatformSourceTree(__dirname)) {
      const sibling = path.resolve(__dirname, "../../sites/src/theme/mixins.scss");
      if (fs.existsSync(sibling)) return sibling;
    }
    throw error;
  }
}

/** brand = 业务站点 id（ayx / leyu / …） */
function brandSassAdditionalData(brand, content, loaderContext) {
  const file = String(loaderContext?.resourcePath || "").replace(/\\/g, "/");
  if (!file || file.includes("/node_modules/")) return content;
  // 共享 mixin 自身、以及被 @import 进来的 game-skins：由父文件注入，避免重复定义
  if (file.endsWith("/theme/mixins.scss") || file.endsWith("/game-skins.scss")) return content;
  if (!MIXIN_USE.test(content)) return content;

  const mixins = resolveThemeMixins().replace(/\\/g, "/");
  return `$brand: ${brand};\n@import "${mixins}";\n${content}`;
}

module.exports = { brandSassAdditionalData, resolveThemeMixins };
