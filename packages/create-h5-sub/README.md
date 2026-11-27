# @micro-ky/create-h5-sub

全局脚手架：在**任意目录**生成 React CSR 微前端子应用（模版基于 `h5-sub-sport`，目录名 `h5-sub-demo`）。

只写子应用项目与 `package.json` 的 `micro` 身份，**不改** platform / h5-main。挂载到壳层请用主应用的 `pnpm register-sub`。

## 安装

```bash
# 发布到私有源后
pnpm add -g @micro-ky/create-h5-sub
# 或一次性
pnpm dlx @micro-ky/create-h5-sub --name=vip --title=VIP
```

本地联调未发布时，在 platform 仓：

```bash
pnpm --filter @micro-ky/create-h5-sub link --global
# 或
node ./packages/create-h5-sub/bin/create-h5-sub.mjs --name=vip
```

## 用法

```bash
create-h5-sub --name=vip --title=VIP
create-h5-sub --name=user-center --port=3010 --out=~/work
```

| 参数                    | 说明                                                       |
| ----------------------- | ---------------------------------------------------------- |
| `--name`                | 短名（必填），生成 `h5-sub-<name>`                         |
| `--title` / `--titleEn` | 中英文展示名                                               |
| `--port`                | 本机端口；默认扫描同级 `h5-sub-*` 的 `micro.port` 取 max+1 |
| `--out`                 | 输出父目录，默认 cwd                                       |

生成后的 `micro` 字段示例：

```json
{
  "role": "remote",
  "key": "vip",
  "mfName": "h5_sub_vip",
  "cssPrefix": "h5-vip",
  "port": 3008,
  "title": "VIP",
  "titleEn": "VIP"
}
```

## 挂载

到 `h5-main`：

```bash
pnpm register-sub -- --name=vip
# 或
pnpm register-sub -- --path=../h5-sub-vip
```
