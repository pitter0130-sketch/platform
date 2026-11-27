/**
 * 按 --site / --env 解析本机 /api 反代目标（与主应用 platform-map 业务域一致）。
 * --env 选环境（含接口）；MAIN_API_ORIGIN 可覆盖（例如本机 mock：http://127.0.0.1:8080）。
 */
const ENV_KEY = { fat: 'dev', uat: 'release', prod: 'prod' };
const MOCK = 'http://127.0.0.1:8080';

/** 本地 devServer / serve-dist 需要代理到后端的相对接口前缀（线上由 Nginx 转发）。 */
const API_PROXY_PREFIXES = [
  '/api',
  '/stream/api',
  '/site/api',
  '/act/api',
  '/game/api',
  '/fd/api',
  '/page/fd/api',
  '/dc/api',
  '/agent/api',
  '/sact/api',
  '/component/front',
];

function isApiProxyPath(urlPath) {
  return API_PROXY_PREFIXES.some((prefix) => urlPath === prefix || urlPath.startsWith(`${prefix}/`));
}

function strip(origin) {
  return String(origin || '')
    .trim()
    .replace(/\/$/, '');
}

/**
 * 从应用目录已安装的 @micro-ky/sites/platform-map 读业务 API origin。
 * @param {string} site
 * @param {string} env fat|uat|prod
 * @returns {string} 无尾斜杠；读不到则空串
 */
function readPlatformMapOrigin(site, env) {
  try {
    const { YH5_PLATFORM_MAP } = require(require.resolve('@micro-ky/sites/platform-map', {
      paths: [process.cwd(), __dirname],
    }));
    const key = ENV_KEY[env];
    const row = site && key ? YH5_PLATFORM_MAP?.[site]?.[key] : null;
    return strip(row?.NEXT_PUBLIC_API_BASE_URL);
  } catch {
    return '';
  }
}

/**
 * 本机联调 /api 上游。
 * 1. 显式 API_BASE_URL 或 MAIN_API_ORIGIN（含故意指 mock 或内网 IP）
 * 2. 当前 --site + --env 的 platform-map 业务域
 * 3. 回落本机 mock
 *
 * @param {{ site?: string; env?: string }} [opts]
 * @returns {string}
 */
function resolveApiOrigin(opts = {}) {
  const explicit = strip(process.env.API_BASE_URL || process.env.MAIN_API_ORIGIN);
  if (explicit) return explicit;
  const site = opts.site || process.env.SITE_ID || 'ayx';
  const env = opts.env || process.env.APP_ENV || 'fat';
  return readPlatformMapOrigin(site, env) || MOCK;
}

module.exports = {
  resolveApiOrigin,
  readPlatformMapOrigin,
  MOCK,
  API_PROXY_PREFIXES,
  isApiProxyPath,
};
