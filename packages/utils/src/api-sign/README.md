# @micro-ky/api-sign

业务请求头 `X-API-XXX` 的签名实现。

构建期按环境（`dev` / `release` / `prod`）为各接口前缀算出签名表，写入主应用 `NEXT_PUBLIC_API_SIGNS`；运行时按 URL 前缀取用。

算法来自原 `@yfront/wasm-api-sign` 的 wasm，本包装成 Node 可用的私有包，走 Verdaccio 发布。
