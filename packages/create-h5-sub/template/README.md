# **PKG_NAME**

H5 微前端 ****TITLE_ZH**** 子应用：React 19 CSR + **Rspack** Module Federation remote。可被 `h5-main` 加载，也可独立打开。

| 项               | 值                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------- |
| MF 容器名        | `__MF_NAME__`                                                                       |
| 注册表 key       | `__REMOTE_KEY__`                                                                    |
| 本机端口         | `__PORT__`（`package.json` micro.port；主应用 `register-sub` → remotes.ports.json） |
| CSS Modules 前缀 | `__CSS_PREFIX__`                                                                    |
| 暴露入口         | `./App` → `remoteEntry.js`                                                          |

需要 Node `24.18.0`、pnpm `9.15.9`。`@micro-ky/*` 默认从线上 `https://npm.micro-ky.com` 安装。

## 启动

```bash
pnpm install
pnpm server --site=ayx --env=fat
pnpm build --site=ayx --env=fat
pnpm start --site=ayx --env=fat
```

- 独立打开：http://localhost:__PORT__
- 被主应用加载时走联邦入口；独立打开时 `src/bootstrap.tsx` 自行挂主题 / i18n / 登录态

## 页面

Home 列表、Detail/[id] 详情、Notes 说明；大图 `hero.jpg`。由 `@micro-ky/create-h5-sub` 脚手架生成，部署说明见 [`deploy/README.md`](./deploy/README.md)。
