# @micro-ky/sites

站点目录、品牌色和主应用、子应用共用的图片（例如 logo）。各应用自己的大图不放这里。

应用入口引入一次即可。引入时会把站点目录登记进 `@micro-ky/shared`。

```ts
import '@micro-ky/sites';
import { isSiteId, siteCatalog } from '@micro-ky/sites';
```

| 名称          | 作用                                         |
| ------------- | -------------------------------------------- |
| `siteCatalog` | 各站点在 fat、uat、prod 的页面域名和接口域名 |
| `SITE_IDS`    | 站点 id 列表                                 |
| `isSiteId`    | 判断字符串是不是已知站点                     |

## 域名 vs 端口

|                  | 放哪                                                   | 说明                                          |
| ---------------- | ------------------------------------------------------ | --------------------------------------------- |
| **线上 MF 域名** | **`src/ops-origins.ts` → `OPS_ORIGINS`**（唯一登记表） | `--local=false` 时按 `--env` 取各环境线上地址 |
| **本机 MF 端口** | `h5-main/remotes.ports.json`（`register-sub`）         | `--local=true`（默认）用本机 IP:端口          |

`--local` 只决定子应用 MF 用本机 IP 还是线上域名；接口环境一律看 `--env`。

```bash
pnpm start --site=ayx --env=fat                 # MF=本机端口，接口=fat
pnpm start --site=ayx --env=prod --local=false  # MF=ops 生产域名，接口=prod
```

换域名：只改 `ops-origins.ts`（或 `NEXT_PUBLIC_REMOTE_ORIGINS`）。

### 上线必读：同源部署

**强烈推荐**子应用 MF 资源与主应用同一域名，登记表示例已按此写：

| 字段           | 示例（ayx / fat / activity）              | 用途                                              |
| -------------- | ----------------------------------------- | ------------------------------------------------- |
| `assetBase`    | `https://h5-fat.ayx.demo.com/mf/activity` | 拼 `remoteEntry.js` / chunks（**与主站同源**）    |
| `publicOrigin` | `https://act-fat.ayx.demo.com`            | `/api`；fat/uat 可单独打开，生产仅接口（需 CORS） |

- Nginx：`same-origin-*.conf`，把主站 `/mf/<短名>/` 反代到子应用进程。
- **不要**默认用每个子应用独立域名去拉 `remoteEntry`（跨域、证书与排障成本都更高）。
- 完整步骤见 `h5-main/docs/测试预发生产部署.md`。

## 随包发布的资源

| 路径                              | 作用                                                       |
| --------------------------------- | ---------------------------------------------------------- |
| `@micro-ky/sites/theme/sites.css` | 品牌色入口。构建时按 `--site` 换成当前站点的 CSS           |
| `theme/sites/<site>.css`          | 该站点的品牌变量，主应用和子应用共用                       |
| `assets/sites/<site>/`            | 该站点的共用图，例如 `logo.svg`。代码里写 `@site/logo.svg` |
