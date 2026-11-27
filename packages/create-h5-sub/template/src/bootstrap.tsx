/**
 * 子应用独立打开时的挂载点。被主应用 loadRemote 时不会走这里，只挂 App.tsx。
 */
import "@micro-ky/sites";
import { themeStore } from "@micro-ky/store";
import { authStore, configureApiClient, createI18n, getSiteId, getStoredLang, installHttpEffects, md5 } from "@micro-ky/utils";
import "@micro-ky/sites/theme/tokens.css";
import "@micro-ky/sites/theme/sites.css";
import { Suspense, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import App from "@/App";

declare const __MF_API_SITE_ID__: string | undefined;
declare const __MF_API_SIGNS__: Record<string, string> | undefined;

configureApiClient({
  siteId: typeof __MF_API_SITE_ID__ !== "undefined" ? __MF_API_SITE_ID__ : "",
  signs: typeof __MF_API_SIGNS__ !== "undefined" && __MF_API_SIGNS__ ? __MF_API_SIGNS__ : {},
  serverBase: "",
  transformEnvelopeBody(path, body) {
    if (path === "/site/api/v1/user/login") {
      return {
        name: String(body.name ?? ""),
        password: md5(String(body.password ?? "")),
      };
    }
    return body;
  },
  resolveSignPrefix(path) {
    let prefix = path.match(/\/\w+\/\w+/i)?.[0] || "";
    if (prefix.includes("/component")) prefix = "/site/api";
    if (prefix.includes("/page/fd")) prefix = "/fd/api";
    return prefix;
  },
});

const i18n = createI18n(getStoredLang());

/**
 * 子应用独立打开时的根组件：恢复登录态，并挂上接口错误提示。
 * 被主应用 loadRemote 时不会走 bootstrap，只挂 App。
 */
function StandaloneRoot() {
  useLayoutEffect(() => {
    themeStore.hydrate(getSiteId());
    authStore.hydrate();
    return installHttpEffects();
  }, []);
  return <App basename="/" />;
}

createRoot(document.getElementById("root")!).render(
  <I18nextProvider i18n={i18n}>
    <Suspense fallback={null}>
      <StandaloneRoot />
    </Suspense>
  </I18nextProvider>,
);
