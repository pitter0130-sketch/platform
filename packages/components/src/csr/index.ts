/**
 * CSR 子应用的路由包。主应用不要依赖它，否则 Next 的服务端组件会带上这些 hook。
 */
export { CsrLink } from "./CsrLink";
export { lazyWithPreload } from "./lazy-page";
export type { LazyPage } from "./lazy-page";
export { csrNavigate, getInnerPath, innerRouteName, innerRouteParam, joinBase } from "./path-route";
export { CsrRouter, PageRoutes, preloadRoute, useRemoteActive, useRemoteLifecycle } from "./router";
export type { RemoteLifecycleHandlers } from "./router";
export { pageKeyToPath, scanPages } from "./scan-pages";
export type { PageContext, PageModule, ScannedRoute } from "./scan-pages";
export { useInnerPath } from "./useInnerPath";
