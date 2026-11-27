# @micro-ky/build

应用的构建和启动脚本。不进 Module Federation 单例。

主应用和子应用通过 `package.json` 的脚本调用这里的文件，不把它打进页面。

## 命令行

`scripts/parse-cli.cjs` 解析启动参数。

| 名称 | 参数与返回 | 作用 |
| --- | --- | --- |
| `parseCli` | `(argv?: string[]) => { site; env; mode; buildOnly; skipBuild; noPrecompress; warmImages; sameOrigin; local }` | 读取 `--site`、`--env`、`--mode`、`--local` 等。缺省 `ayx`、`fat`、`server`、`local=true` |
| `applyCliEnv` | `(cli) => cli` | 写进 `process.env`；未设 `MAIN_API_ORIGIN` 时按 `--env` 写入 platform-map 业务域 |
| `resolveApiOrigin` | `({ site?, env? }) => string` | 本机 `/api` 上游：`MAIN_API_ORIGIN` > platform-map(`--env`) > mock |
| `SITES` | `string[]` | 可选站点 |
| `ENVS` | `string[]` | `fat`、`uat`、`prod` |
| `MODES` | `string[]` | `server` 是开发服务，`prod` 是生产构建 |

## 脚本

| 文件 | 作用 |
| --- | --- |
| `scripts/run-app.cjs` | 按角色启动。主应用走 Next，子应用走 Rspack。`--skip-build` 复用已有产物；`--no-precompress` 跳过旁路压缩；prod 默认预热站点图 |
| `scripts/rspack.remote.cjs` | 子应用 Rspack 打包：模块联邦、路径别名、图片处理、深链刷新与 hidden-source-map |
| `scripts/postcss-mf-layer.cjs` | 按角色/包路径自动包裹 CSS `@layer components / host / remote` |
| `scripts/site-config.cjs` | 构建期站点配置裁剪与数字站点号读取 |
| `scripts/api-signs-cache.cjs` | 构建期 API 签名表带 TTL 缓存 |
| `shared-manifest.json` | 联邦共享单例与 `@micro-ky/components/*` 子路径单一事实源 |
| `scripts/serve-dist.cjs` | 生产模式托管 `dist/<site>-<env>`，本机把 `/api` 反代到当前 `--env` 业务域 |
| `scripts/resolve-api-origin.cjs` | 按 `--site` / `--env` 解析本机 API 上游 |
| `scripts/site-image-loader.cjs` | 位图转成宽不超过 750 的 WebP。带 `?thumb` 才另出 64px 缩略图。小于 4KB 的打成 base64 |
| `scripts/warm-site-images.cjs` | 预热 `node_modules/.cache/site-image`，冷构建少跑 sharp |
| `scripts/ci-cache-paths.cjs` | 打印 CI 应缓存的目录（webpack / site-image / api-signs / `dist/<site>-<env>/cache`） |
| `scripts/route-preload-plugin.cjs` | 构建结束写出 `route-preload.json`，给主应用预加载用 |
| `scripts/gen-site-photos.cjs` | 生成主应用首页的示意大图，不往共用图目录写 |
| `scripts/sync-platform.cjs` | 强制重拉 `@micro-ky/*`（本地同号覆盖发布后用；应用也有一份 `scripts/sync-platform.cjs`） |
| `postcss.h5.cjs` | 把 px 转成 vw |
| `versions.json` | 联邦共享依赖的版本，主应用和子应用用同一份 |

## 按站点解析路径

`scripts/site-alias.cjs`：

| 名称 | 参数与返回 | 作用 |
| --- | --- | --- |
| `resolveSiteCss` | `(siteId: string) => string` | 当前站点的品牌色文件。没有就中断构建 |
| `resolveSiteAssets` | `(siteId: string) => string` | 共用图目录。代码里写 `@site/logo.svg` |
| `resolveAppAssets` | `(siteId: string) => string \| null` | 当前应用自己的图。代码里写 `@app/文件名`。目录不存在时返回 `null` |
