/**
 * 运维域名登记表（唯一入口，显式完整表）。
 *
 * 【上线必读 · 同源】
 * - 强烈推荐：子应用 MF 静态资源与主应用同一域名（assetBase = 主站 origin + /mf/<短名>）。
 * - Nginx 把 /mf/<短名>/ 反代到对应子应用进程；浏览器只连主站，避免 remoteEntry 跨域。
 * - publicOrigin：接口域；fat/uat 可单独打开子应用，生产子域只开 /api（见 same-origin-prod.conf）。
 * - 不要默认用「每个子应用一个独立域名拉 remoteEntry」（分域），除非运维明确要求。
 *
 * 上线 / 运维更新域名：只改本文件里对应字符串，不要改别的包。
 * - `--local=false`：主应用按本表（随 `--env`）加载子应用 MF（assetBase / remoteEntry）
 * - `--local=true`（默认）：MF 走本机 IP:端口，不读本表；接口仍看 `--env`
 *
 * 表结构：站点 → fat|uat|prod → mainApiOrigin + apps.<短名>={ publicOrigin, assetBase? }
 * 当前值为同源示例占位（*.demo.com），运维下发后整行替换为真实 https 地址。
 *
 * 示例（ayx / fat）：
 *   main.publicOrigin = https://h5-fat.ayx.demo.com
 *   activity.assetBase = https://h5-fat.ayx.demo.com/mf/activity  ← 与主站同源
 *   activity.publicOrigin = https://act-fat.ayx.demo.com         ← 仅接口 / 独立打开
 */
import type { AppEnv } from '@micro-ky/utils';

/** 单个应用在登记表里的写法。字符串简写 = 仅 publicOrigin（分域时 assetBase 等同）。 */
export type OpsAppOrigin =
  | string
  | {
      /** 接口用的 origin（一般不含路径）；fat/uat 亦可单独打开，生产仅 /api */
      publicOrigin: string;
      /**
       * MF 资源基址（catalog 拼 /remoteEntry.js）。
       * 同源部署写主站 `https://h5-…/mf/<短名>`；省略则等于 publicOrigin。
       */
      assetBase?: string;
    };

export interface OpsEnvOrigins {
  /** 主应用 SSR / 主站 API 用的 origin（不含路径） */
  mainApiOrigin: string;
  /** 各应用；main 只需 publicOrigin，子应用务必填同源 assetBase */
  apps: Record<string, OpsAppOrigin>;
}

export type OpsOriginsTable = Record<string, Record<AppEnv, OpsEnvOrigins>>;

/**
 * 全站 × 环境 × 应用域名表（同源示例占位，请按运维单据替换）。
 */
export const OPS_ORIGINS: OpsOriginsTable = {
  ayx: {
    fat: {
      mainApiOrigin: 'https://api-fat.ayx.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.ayx.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.ayx.demo.com',
          assetBase: 'https://h5-fat.ayx.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.ayx.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.ayx.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.ayx.demo.com',
          assetBase: 'https://h5-uat.ayx.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.ayx.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.ayx.demo.com' },
        activity: {
          publicOrigin: 'https://act.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.ayx.demo.com',
          assetBase: 'https://h5.ayx.demo.com/mf/vip',
        },
      },
    },
  },
  hth: {
    fat: {
      mainApiOrigin: 'https://api-fat.hth.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.hth.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.hth.demo.com',
          assetBase: 'https://h5-fat.hth.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.hth.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.hth.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.hth.demo.com',
          assetBase: 'https://h5-uat.hth.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.hth.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.hth.demo.com' },
        activity: {
          publicOrigin: 'https://act.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.hth.demo.com',
          assetBase: 'https://h5.hth.demo.com/mf/vip',
        },
      },
    },
  },
  jn: {
    fat: {
      mainApiOrigin: 'https://api-fat.jn.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.jn.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.jn.demo.com',
          assetBase: 'https://h5-fat.jn.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.jn.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.jn.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.jn.demo.com',
          assetBase: 'https://h5-uat.jn.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.jn.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.jn.demo.com' },
        activity: {
          publicOrigin: 'https://act.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.jn.demo.com',
          assetBase: 'https://h5.jn.demo.com/mf/vip',
        },
      },
    },
  },
  ky: {
    fat: {
      mainApiOrigin: 'https://api-fat.ky.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.ky.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.ky.demo.com',
          assetBase: 'https://h5-fat.ky.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.ky.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.ky.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.ky.demo.com',
          assetBase: 'https://h5-uat.ky.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.ky.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.ky.demo.com' },
        activity: {
          publicOrigin: 'https://act.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.ky.demo.com',
          assetBase: 'https://h5.ky.demo.com/mf/vip',
        },
      },
    },
  },
  leyu: {
    fat: {
      mainApiOrigin: 'https://api-fat.leyu.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.leyu.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.leyu.demo.com',
          assetBase: 'https://h5-fat.leyu.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.leyu.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.leyu.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.leyu.demo.com',
          assetBase: 'https://h5-uat.leyu.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.leyu.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.leyu.demo.com' },
        activity: {
          publicOrigin: 'https://act.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.leyu.demo.com',
          assetBase: 'https://h5.leyu.demo.com/mf/vip',
        },
      },
    },
  },
  ml: {
    fat: {
      mainApiOrigin: 'https://api-fat.ml.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.ml.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.ml.demo.com',
          assetBase: 'https://h5-fat.ml.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.ml.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.ml.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.ml.demo.com',
          assetBase: 'https://h5-uat.ml.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.ml.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.ml.demo.com' },
        activity: {
          publicOrigin: 'https://act.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.ml.demo.com',
          assetBase: 'https://h5.ml.demo.com/mf/vip',
        },
      },
    },
  },
  ml2: {
    fat: {
      mainApiOrigin: 'https://api-fat.ml2.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.ml2.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.ml2.demo.com',
          assetBase: 'https://h5-fat.ml2.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.ml2.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.ml2.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.ml2.demo.com',
          assetBase: 'https://h5-uat.ml2.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.ml2.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.ml2.demo.com' },
        activity: {
          publicOrigin: 'https://act.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.ml2.demo.com',
          assetBase: 'https://h5.ml2.demo.com/mf/vip',
        },
      },
    },
  },
  yx: {
    fat: {
      mainApiOrigin: 'https://api-fat.yx.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-fat.yx.demo.com' },
        activity: {
          publicOrigin: 'https://act-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-fat.yx.demo.com',
          assetBase: 'https://h5-fat.yx.demo.com/mf/vip',
        },
      },
    },
    uat: {
      mainApiOrigin: 'https://api-uat.yx.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5-uat.yx.demo.com' },
        activity: {
          publicOrigin: 'https://act-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip-uat.yx.demo.com',
          assetBase: 'https://h5-uat.yx.demo.com/mf/vip',
        },
      },
    },
    prod: {
      mainApiOrigin: 'https://api.yx.demo.com',
      apps: {
        main: { publicOrigin: 'https://h5.yx.demo.com' },
        activity: {
          publicOrigin: 'https://act.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/activity',
        },
        sport: {
          publicOrigin: 'https://sport.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/sport',
        },
        bet: {
          publicOrigin: 'https://bet.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/bet',
        },
        profile: {
          publicOrigin: 'https://profile.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/profile',
        },
        sponsor: {
          publicOrigin: 'https://sponsor.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/sponsor',
        },
        tutorial: {
          publicOrigin: 'https://tutorial.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/tutorial',
        },
        security: {
          publicOrigin: 'https://security.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/security',
        },
        vip: {
          publicOrigin: 'https://vip.yx.demo.com',
          assetBase: 'https://h5.yx.demo.com/mf/vip',
        },
      },
    },
  },
};
