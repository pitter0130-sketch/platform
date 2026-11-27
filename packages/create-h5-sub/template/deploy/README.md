# 子应用（CSR）前端部署说明

## 一、发版前必查

1. **确认已切回线上私有源**：`pnpm use:registry -- online`（切勿使用本地 `127.0.0.1:4873` 发版）。
2. **校验共享单例版本**（在 `platform` 目录执行）：`pnpm run:all check:versions -- --strict`。

## 二、参数与环境变量

- `--site`：业务站点（品牌），可选 `ayx` / `hth` / `jn` / `ky` / `leyu` / `ml` / `ml2` / `yx`（默认 `ayx`）
- `--env`：接口与部署环境，可选 `fat`（测试）/ `uat`（预发）/ `prod`（生产），默认 `fat`
- `--local`：仅主应用加载子应用 MF 时区分本机端口（`true`）与线上地址（`false`），子应用自身打包传不传均可
- `BUILD_VERSION`（可选环境变量）：注入本次构建版本号用于 RUM 性能与异常归因；不传时默认使用 `<pkg.version>-<site>-<env>`

## 三、部署步骤（以 `ayx` 站点、`prod` 环境为例）

1. **下载依赖**：
   ```bash
   pnpm install
   ```
2. **打包静态产物**（基于 Rspack 构建，自动生成 `.gz` / `.br` 预压缩文件）：
   ```bash
   BUILD_VERSION=1.0.0 pnpm build --site=ayx --env=prod
   ```
3. **上传 `dist` 目录部署**：
   将 `dist/<品牌>-<环境>`（如 `dist/ayx-prod`）整体上传并覆盖至运维指定的 Nginx `alias` / CDN 目录，保持目录名称为 `<品牌>-<环境>`。
4. **生效方式**：
   子应用为纯 CSR 静态产物，上传覆盖后立即生效，**无需重启 Nginx 或主应用 Node 服务**（Nginx 配置与验收详见 `h5-main/deploy/运维部署说明.md`）。
