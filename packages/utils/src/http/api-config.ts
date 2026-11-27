/**
 * 业务请求运行时配置。由各应用启动时注入站点号、签名表与服务端域名，
 * 避免共享包装死 Next 的 `process.env.NEXT_PUBLIC_*`。
 */
import { md5 } from '../helpers/md5';

declare const __MF_API_SITE_ID__: string | undefined;
declare const __MF_API_SIGNS__: Record<string, string> | undefined;

export interface ApiClientConfig {
  /** 请求头 `X-API-SITE` */
  siteId: string;
  /** 路径前缀 → `X-API-XXX` 签名 */
  signs: Record<string, string>;
  /** 服务端直连业务域名（无尾斜杠）；浏览器端相对路径不依赖此项 */
  serverBase: string;
  /** 可选：发送 `envelope` 请求前改写请求体（如特定业务接口字段加密） */
  transformEnvelopeBody?: (
    path: string,
    body: Record<string, unknown>,
  ) => Record<string, unknown>;
  /** 可选：按路径自定义签名表前缀映射 */
  resolveSignPrefix?: (path: string) => string;
}

const defaults: ApiClientConfig = {
  siteId: '',
  signs: {},
  serverBase: '',
};

let config: ApiClientConfig = { ...defaults };

/** 默认登录接口请求体改写：对密码做 MD5 摘要。 */
export function defaultTransformEnvelopeBody(
  path: string,
  body: Record<string, unknown>,
): Record<string, unknown> {
  if (path === '/site/api/v1/user/login') {
    return {
      name: String(body.name ?? ''),
      password: md5(String(body.password ?? '')),
    };
  }
  return body;
}

/** 默认签名路径前缀提取规则（兼容 `/component` 与 `/page/fd` 映射）。 */
export function defaultResolveSignPrefix(path: string): string {
  let prefix = path.match(/\/\w+\/\w+/i)?.[0] || '';
  if (prefix.includes('/component')) prefix = '/site/api';
  if (prefix.includes('/page/fd')) prefix = '/fd/api';
  return prefix;
}

/**
 * 合并写入业务请求配置。可多次调用；后写覆盖先写。
 * @param next - 部分配置
 */
export function configureApiClient(next: Partial<ApiClientConfig>) {
  config = {
    ...config,
    ...next,
    signs: next.signs ? { ...next.signs } : config.signs,
  };
}

/**
 * 主应用与独立运行子应用共用的默认客户端请求初始化：
 * 按优先级合并运行时注入 `window.__MF_RUNTIME_ENV__`、编译期 `__MF_API_*` 常量与显式覆盖项。
 */
export function setupDefaultApiClient(overrides: Partial<ApiClientConfig> = {}) {
  const runtimeEnv =
    typeof window !== 'undefined' ? window.__MF_RUNTIME_ENV__ : undefined;
  const compileSiteId = typeof __MF_API_SITE_ID__ !== 'undefined' ? __MF_API_SITE_ID__ : '';
  const compileSigns =
    typeof __MF_API_SIGNS__ !== 'undefined' && __MF_API_SIGNS__ ? __MF_API_SIGNS__ : {};

  configureApiClient({
    siteId: overrides.siteId ?? (runtimeEnv?.apiSiteId || compileSiteId),
    signs: overrides.signs ?? (runtimeEnv?.apiSigns || compileSigns),
    serverBase: overrides.serverBase ?? '',
    transformEnvelopeBody: overrides.transformEnvelopeBody ?? defaultTransformEnvelopeBody,
    resolveSignPrefix: overrides.resolveSignPrefix ?? defaultResolveSignPrefix,
  });
}

/** 当前业务请求配置快照。 */
export function getApiClientConfig(): ApiClientConfig {
  return config;
}
