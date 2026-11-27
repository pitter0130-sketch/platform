/**
 * 开发模式把编译结果应用到当前这份包。
 * 不使用 webpack/hot/dev-server：它在应用失败时会刷新整个页面，主应用里就会整页重载。
 * 主应用里应用失败只通知重挂这个子应用；单独打开时才刷新这一页。
 */
/* global __webpack_hash__, __MF_CONTAINER_NAME__ */
if (module.hot) {
  const emitter = require("webpack/hot/emitter.js");
  let lastHash = "";

  /** 这份包的热更新已经接到当前编译。 */
  function upToDate() {
    return lastHash.indexOf(__webpack_hash__) >= 0;
  }

  /** 热更新接不上时的退路。主应用只重挂当前子应用。 */
  function remountOrReload() {
    if (typeof window !== "undefined" && window.__MF_HOST__) {
      window.dispatchEvent(
        new CustomEvent("mf-remote-hmr-failed", {
          detail: { name: __MF_CONTAINER_NAME__ },
        }),
      );
      return;
    }
    window.location.reload();
  }

  /** 拉取并应用这一轮编译。还有更新就继续拉。 */
  function check() {
    module.hot
      .check(true)
      .then((updated) => {
        if (!updated) {
          remountOrReload();
          return;
        }
        if (!upToDate()) check();
      })
      .catch(() => {
        const status = module.hot.status();
        if (status === "abort" || status === "fail") remountOrReload();
      });
  }

  emitter.on("webpackHotUpdate", (hash) => {
    lastHash = hash;
    if (!upToDate() && module.hot.status() === "idle") check();
  });
}
