/**
 * 站点目录的类型约定。具体域名和图片在 @micro-ky/sites，不进内核。
 */
export const APP_ENVS = ["fat", "uat", "prod"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

/** 站点 id 不做成枚举。新站点只往 @micro-ky/sites 加一条。 */
export type SiteId = string;

/** 应用 key 不做成枚举。新子应用只往站点目录和主应用名单里加一条。 */
export type AppKey = string;

export interface AppPublic {
  /** 前端写死的页面 / 接口域名（不含路径） */
  publicOrigin: string;
  /**
   * 主应用 loadRemote 用的 remoteEntry。
   * 必须按站点 + 环境分开，不能所有站共用一个 localhost。
   */
  remoteEntry?: string;
}

export interface SiteEnvConfig {
  /** 主应用 Node SSR 请求后端用的绝对 origin，按环境区分 */
  mainApiOrigin: string;
  apps: Record<AppKey, AppPublic>;
}

export interface SiteDefinition {
  id: SiteId;
  /** 站点展示名 */
  label: string;
  envs: Record<AppEnv, SiteEnvConfig>;
}

/** 判断字符串是不是 fat、uat、prod 之一。 */
export function isAppEnv(value: string): value is AppEnv {
  return (APP_ENVS as readonly string[]).includes(value);
}
