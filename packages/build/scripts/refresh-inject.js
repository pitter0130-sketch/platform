/**
 * 每个子应用都把自己的 Refresh 运行时登记到页面上的 React。
 * 插件自带的入口只登记第一次，后加载的子应用就更新不到。
 */
const runtime = require("react-refresh/runtime");

if (typeof window !== "undefined") {
  runtime.injectIntoGlobalHook(window);
  if (typeof window.$RefreshReg$ !== "function") window.$RefreshReg$ = function () {};
  if (typeof window.$RefreshSig$ !== "function") {
    window.$RefreshSig$ = function () {
      return function (type) {
        return type;
      };
    };
  }
}
