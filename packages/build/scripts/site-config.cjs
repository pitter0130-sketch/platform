/**
 * 构建期提取当前站点 + 环境的精简配置与数字站点号，避免打包全量 ops-origins。
 * 主应用 Next 与子应用 Rspack 共用此模块。
 */
const ENV_KEY = { fat: "dev", uat: "release", prod: "prod" };

/**
 * 解析当前站点 + 环境的精简配置（站点别名、主站 API origin 与各子应用入口）。
 * @param {string} siteId
 * @param {string} appEnv
 * @param {string[]} [searchPaths]
 */
function resolveSingleSiteConfig(siteId, appEnv, searchPaths = [process.cwd(), __dirname]) {
  try {
    const ops = require(require.resolve("@micro-ky/sites/ops-origins", { paths: searchPaths }));
    const meta = require(require.resolve("@micro-ky/sites/catalog-meta", { paths: searchPaths }));
    const envBlock = ops.OPS_ORIGINS?.[siteId]?.[appEnv];
    if (!envBlock) return undefined;
    const apps = {};
    for (const [key, entry] of Object.entries(envBlock.apps || {})) {
      const publicOrigin = (typeof entry === "string" ? entry : entry.publicOrigin).replace(/\/$/, "");
      const assetBase = (typeof entry === "string" ? publicOrigin : entry.assetBase ?? publicOrigin).replace(
        /\/$/,
        "",
      );
      apps[key] = { publicOrigin, remoteEntry: `${assetBase}/remoteEntry.js` };
    }
    return {
      siteLabel: meta.SITE_LABEL?.[siteId] || siteId,
      mainApiOrigin: envBlock.mainApiOrigin,
      apps,
    };
  } catch {
    return undefined;
  }
}

/**
 * 从 `@micro-ky/sites/platform-map` 解析当前站点对应的数字站点号（`X-API-SITE`）。
 * @param {string} siteId
 * @param {string} appEnv
 * @param {string[]} [searchPaths]
 * @returns {string}
 */
function resolveApiSiteId(siteId, appEnv, searchPaths = [process.cwd(), __dirname]) {
  const explicit = String(process.env.NEXT_PUBLIC_API_SITE_ID || process.env.API_SITE_ID || "").trim();
  if (explicit) return explicit;
  try {
    const { YH5_PLATFORM_MAP } = require(
      require.resolve("@micro-ky/sites/platform-map", { paths: searchPaths }),
    );
    const key = ENV_KEY[appEnv];
    const row = siteId && key ? YH5_PLATFORM_MAP?.[siteId]?.[key] : null;
    return row && row.NEXT_PUBLIC_SITE_ID !== undefined ? String(row.NEXT_PUBLIC_SITE_ID) : "";
  } catch {
    return "";
  }
}

module.exports = { resolveSingleSiteConfig, resolveApiSiteId, ENV_KEY };
