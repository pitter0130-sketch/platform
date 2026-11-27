/**
 * 运行时读 --site / --env / --mode / --local。
 * 主应用走 Next 的 NEXT_PUBLIC_*；子应用走 webpack DefinePlugin 的 __MF_*。
 *
 * --env：接口环境（fat/uat/prod）；本机 /api 反代看 platform-map 对应该环境
 * --local=true（默认）：子应用 MF 用本机 IP:端口
 * --local=false：子应用 MF 用 ops-origins 各环境线上地址
 */
import {
  isAppEnv,
  type AppEnv,
  type AppPublic,
  type SiteDefinition,
  type SiteEnvConfig,
  type SiteId,
} from './catalog';

/** webpack / Rspack DefinePlugin 注入；主应用没有这些标识符，typeof 为 undefined。 */
declare const __MF_SITE_ID__: string | undefined;
declare const __MF_APP_ENV__: string | undefined;
declare const __MF_RUN_MODE__: string | undefined;
declare const __MF_LOCAL__: string | undefined;
declare const __MF_SITE_CONFIG__:
  { siteLabel?: string; mainApiOrigin: string; apps: Record<string, AppPublic> } | undefined;

export interface RuntimeEnvInjection {
  siteId?: string;
  appEnv?: string;
  apiSiteId?: string;
  apiSigns?: Record<string, string>;
}

declare global {
  interface Window {
    __MF_RUNTIME_ENV__?: RuntimeEnvInjection;
  }
}

export const RUN_MODES = ['server', 'prod'] as const;
export type RunMode = (typeof RUN_MODES)[number];

const SITE_CATALOG_KEY = Symbol.for('micro-ky.siteCatalog');

/** 由 @micro-ky/sites 在入口注册，挂载到 globalThis 保证 CJS/ESM/MF 跨模块共享同一份目录。 */
function getRegisteredCatalog(): Record<string, SiteDefinition> | null {
  const g = globalThis as unknown as Record<symbol, Record<string, SiteDefinition> | undefined>;
  return g[SITE_CATALOG_KEY] ?? null;
}

/** 登记 @micro-ky/sites 带来的站点目录。 */
export function registerSiteCatalog(catalog: Record<string, SiteDefinition>) {
  const g = globalThis as unknown as Record<symbol, Record<string, SiteDefinition> | undefined>;
  g[SITE_CATALOG_KEY] = catalog;
}

/** 取出已登记的目录。入口没引进 @micro-ky/sites 就抛错。 */
function requireCatalog() {
  const catalog = getRegisteredCatalog();
  if (!catalog) {
    throw new Error('站点目录未注册。在应用入口加上 import "@micro-ky/sites"');
  }
  return catalog;
}

/**
 * Next 只内联 process.env.NEXT_PUBLIC_XXX 这种静态写法。
 * process.env[name] 在浏览器里是空的，服务端画出 prod，水合却变成 server。
 */
function readNextPublic(name: 'SITE_ID' | 'APP_ENV' | 'RUN_MODE' | 'MF_LOCAL'): string | undefined {
  if (typeof process === 'undefined' || !process.env) return undefined;
  if (name === 'SITE_ID') return process.env.NEXT_PUBLIC_SITE_ID || undefined;
  if (name === 'APP_ENV') return process.env.NEXT_PUBLIC_APP_ENV || undefined;
  if (name === 'RUN_MODE') return process.env.NEXT_PUBLIC_RUN_MODE || undefined;
  return process.env.NEXT_PUBLIC_MF_LOCAL || undefined;
}

function readInjectedRuntimeEnv(name: 'SITE_ID' | 'APP_ENV'): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const injected = window.__MF_RUNTIME_ENV__;
  if (!injected) return undefined;
  return name === 'SITE_ID' ? injected.siteId || undefined : injected.appEnv || undefined;
}

/** 先读运行时覆盖（客户端 `window.__MF_RUNTIME_ENV__` / 服务端 `process.env`），再读 Next 构建内联与 DefinePlugin 常量。 */
function readEnv(name: 'SITE_ID' | 'APP_ENV' | 'RUN_MODE' | 'MF_LOCAL'): string | undefined {
  if (name === 'SITE_ID' || name === 'APP_ENV') {
    const injected = readInjectedRuntimeEnv(name);
    if (injected) return injected;
    if (typeof window === 'undefined' && typeof process !== 'undefined' && process.env?.[name]) {
      return process.env[name];
    }
  }
  const fromPublic = readNextPublic(name);
  if (fromPublic) return fromPublic;
  if (typeof process !== 'undefined' && process.env?.[name]) return process.env[name];
  if (name === 'SITE_ID' && typeof __MF_SITE_ID__ !== 'undefined') return __MF_SITE_ID__;
  if (name === 'APP_ENV' && typeof __MF_APP_ENV__ !== 'undefined') return __MF_APP_ENV__;
  if (name === 'RUN_MODE' && typeof __MF_RUN_MODE__ !== 'undefined') return __MF_RUN_MODE__;
  if (name === 'MF_LOCAL' && typeof __MF_LOCAL__ !== 'undefined') return __MF_LOCAL__;
  return undefined;
}

/** 当前站点，非法值回落到 ayx。 */
export function getSiteId(): SiteId {
  const raw = readEnv('SITE_ID') || 'ayx';
  const catalog = getRegisteredCatalog();
  if (!catalog) return raw;
  return Object.prototype.hasOwnProperty.call(catalog, raw) ? raw : 'ayx';
}

/** 当前接口环境，非法值回落到 fat。 */
export function getAppEnv(): AppEnv {
  const raw = readEnv('APP_ENV') || 'fat';
  return isAppEnv(raw) ? raw : 'fat';
}

/** 当前运行模式：server=热更新，prod=打包产物。 */
export function getRunMode(): RunMode {
  const raw = readEnv('RUN_MODE') || 'server';
  return raw === 'prod' ? 'prod' : 'server';
}

/**
 * `--local`（默认 true）：子应用 MF 是否走本机 IP:端口。
 * false = 走 ops-origins 线上地址（与 --env 组合选 fat/uat/prod 域名）。
 */
export function isLocalDev(): boolean {
  const raw = readEnv('MF_LOCAL');
  if (raw === undefined || raw === '') return true;
  return raw !== '0' && raw !== 'false';
}

export interface RuntimeConfig extends SiteEnvConfig {
  siteId: SiteId;
  siteLabel: string;
  appEnv: AppEnv;
  runMode: RunMode;
  localDev: boolean;
}

function readJsonObject(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** 运维/CI 注入的完整 origin，覆盖 ops-origins 同名项。 */
function readOriginOverrides(): Record<string, string> {
  if (typeof process === 'undefined' || !process.env) return {};
  const raw = process.env.NEXT_PUBLIC_REMOTE_ORIGINS || process.env.REMOTE_ORIGINS;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(readJsonObject(raw))) {
    if (typeof value === 'string' && value) out[key] = value.replace(/\/$/, '');
  }
  return out;
}

function readRemotePorts(): Record<string, number> {
  if (typeof process === 'undefined' || !process.env) return {};
  const raw = process.env.NEXT_PUBLIC_REMOTE_PORTS || process.env.REMOTE_PORTS;
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(readJsonObject(raw))) {
    const port = Number(value);
    if (Number.isFinite(port) && port > 0) out[key] = port;
  }
  return out;
}

function localHostName() {
  if (typeof window !== 'undefined') return window.location.hostname || '127.0.0.1';
  return '127.0.0.1';
}

/** 本机：http://{host}:{port}；无端口时浏览器退回当前页 origin。 */
function localSubPublicOrigin(app: string): string {
  const port = readRemotePorts()[app];
  if (port) return `http://${localHostName()}:${port}`;
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
}

function applyOriginOverrides(apps: Record<string, AppPublic>): Record<string, AppPublic> {
  const overrides = readOriginOverrides();
  const keys = Object.keys(overrides);
  if (keys.length === 0) return apps;
  const next = { ...apps };
  for (const key of keys) {
    const origin = overrides[key];
    next[key] = { publicOrigin: origin, remoteEntry: `${origin}/remoteEntry.js` };
  }
  return next;
}

function readNextPublicSiteConfig():
  { siteLabel?: string; mainApiOrigin: string; apps: Record<string, AppPublic> } | undefined {
  if (typeof process === 'undefined' || !process.env) return undefined;
  const raw = process.env.NEXT_PUBLIC_SITE_CONFIG;
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed) &&
      typeof (parsed as { mainApiOrigin?: unknown }).mainApiOrigin === 'string' &&
      typeof (parsed as { apps?: unknown }).apps === 'object'
    ) {
      return parsed as {
        siteLabel?: string;
        mainApiOrigin: string;
        apps: Record<string, AppPublic>;
      };
    }
  } catch {
    /* ignore invalid NEXT_PUBLIC_SITE_CONFIG */
  }
  return undefined;
}

/** 当前进程选中的站点 + 环境 + 运行模式 */
export function getRuntimeConfig(): RuntimeConfig {
  const siteId = getSiteId();
  const appEnv = getAppEnv();
  const catalog = getRegisteredCatalog();
  if (catalog && catalog[siteId]) {
    const site = catalog[siteId];
    const envConfig = site.envs[appEnv];
    return {
      siteId,
      siteLabel: site.label,
      appEnv,
      runMode: getRunMode(),
      localDev: isLocalDev(),
      mainApiOrigin: envConfig.mainApiOrigin,
      apps: applyOriginOverrides(envConfig.apps),
    };
  }
  const injectedSiteConfig =
    typeof __MF_SITE_CONFIG__ !== 'undefined' && __MF_SITE_CONFIG__
      ? __MF_SITE_CONFIG__
      : readNextPublicSiteConfig();
  if (injectedSiteConfig) {
    return {
      siteId,
      siteLabel: injectedSiteConfig.siteLabel || siteId,
      appEnv,
      runMode: getRunMode(),
      localDev: isLocalDev(),
      mainApiOrigin: injectedSiteConfig.mainApiOrigin,
      apps: applyOriginOverrides(injectedSiteConfig.apps),
    };
  }
  const site = requireCatalog()[siteId];
  const envConfig = site.envs[appEnv];
  return {
    siteId,
    siteLabel: site.label,
    appEnv,
    runMode: getRunMode(),
    localDev: isLocalDev(),
    mainApiOrigin: envConfig.mainApiOrigin,
    apps: applyOriginOverrides(envConfig.apps),
  };
}

/** 主应用 SSR 用的后端绝对 origin；本机可用 MAIN_API_ORIGIN 指到 mock */
export function getMainApiOrigin(): string {
  if (typeof process !== 'undefined' && process.env.MAIN_API_ORIGIN) {
    return process.env.MAIN_API_ORIGIN.replace(/\/$/, '');
  }
  return getRuntimeConfig().mainApiOrigin;
}

/**
 * 子应用页面 origin（拼接口用）。
 * - `--local`（默认）：本机端口；请求打到端口后由 webpack/serve-dist 按 `--env` 反代到业务域
 * - `--local=false`：ops-origins 的 publicOrigin / NEXT_PUBLIC_REMOTE_ORIGINS
 */
export function getSubPublicOrigin(app: string): string {
  if (!/^[a-z][a-z0-9-]*$/.test(app)) return '';
  if (isLocalDev()) return localSubPublicOrigin(app);
  return getRuntimeConfig().apps[app]?.publicOrigin ?? '';
}
