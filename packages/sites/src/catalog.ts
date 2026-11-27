/**
 * 站点目录：组装运维域名表 → SiteDefinition，并注册进 shared。
 * 改域名请只动 `ops-origins.ts`（或注入 NEXT_PUBLIC_REMOTE_ORIGINS）。
 *
 * 同源约定：子应用 remoteEntry 优先用 ops 表里的 assetBase（主站 /mf/<key>）。
 */
import type { AppPublic, SiteDefinition, SiteId } from '@micro-ky/utils';
import { SITE_IDS, SITE_LABEL } from './catalog-meta';
import { OPS_ORIGINS, type OpsAppOrigin, type OpsEnvOrigins } from './ops-origins';

export { SITE_IDS } from './catalog-meta';

function normalizeApp(entry: OpsAppOrigin): AppPublic {
  if (typeof entry === 'string') {
    const origin = entry.replace(/\/$/, '');
    return { publicOrigin: origin, remoteEntry: `${origin}/remoteEntry.js` };
  }
  const publicOrigin = entry.publicOrigin.replace(/\/$/, '');
  const assetBase = (entry.assetBase ?? publicOrigin).replace(/\/$/, '');
  return { publicOrigin, remoteEntry: `${assetBase}/remoteEntry.js` };
}

function toSiteEnv(block: OpsEnvOrigins) {
  const apps: Record<string, AppPublic> = {};
  for (const [key, origin] of Object.entries(block.apps)) {
    apps[key] = normalizeApp(origin);
  }
  return {
    mainApiOrigin: block.mainApiOrigin,
    apps,
  };
}

/** 各业务站 × fat / uat / prod（域名来自 OPS_ORIGINS）。 */
export const siteCatalog: Record<string, SiteDefinition> = Object.fromEntries(
  SITE_IDS.map((id) => {
    const envs = OPS_ORIGINS[id];
    return [
      id,
      {
        id,
        label: SITE_LABEL[id],
        envs: {
          fat: toSiteEnv(envs.fat),
          uat: toSiteEnv(envs.uat),
          prod: toSiteEnv(envs.prod),
        },
      } satisfies SiteDefinition,
    ];
  }),
);

/** CLI / 环境变量合法性校验，非法值在 runtime 里会回落到默认。 */
export function isSiteId(value: string): value is SiteId {
  return (SITE_IDS as readonly string[]).includes(value);
}
