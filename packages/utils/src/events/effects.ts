/**
 * 全局事件的默认副作用：异常状态码弹 toast，退出登录清 session。
 * 和请求函数分开，组件不需要自己 catch 才能提示。
 */
import i18n from "../i18n";
import { authStore, uiStore } from "@micro-ky/store";
import { appEvents } from "./bus";

let stop: (() => void) | null = null;

/** 挂上 toast / 登出。重复调用返回同一份取消函数，避免弹两次。 */
export function installHttpEffects() {
  if (stop) return stop;

  const offError = appEvents.on("http:error", ({ status }) => {
    if (status === 401) {
      uiStore.showToast({ messageKey: "http.unauthorized", level: "info" });
      return;
    }
    if (status === 403) {
      uiStore.showToast({ messageKey: "http.forbidden", level: "error" });
      return;
    }
    if (status >= 500) {
      uiStore.showToast({ messageKey: "http.server", level: "error" });
      return;
    }
    uiStore.showToast({ message: i18n.t("http.fail", { status }), level: "error" });
  });

  const offLogout = appEvents.on("auth:logout", () => {
    authStore.logout();
  });

  stop = () => {
    offError();
    offLogout();
    stop = null;
  };
  return stop;
}
