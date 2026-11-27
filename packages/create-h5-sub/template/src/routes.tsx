/**
 * 体育子应用的路由表：首页同步，其余页面从 pages 目录扫出来。
 */
import Home from "@/pages/Home";
import { lazyRoutes } from "@/page-context";

export const pageRoutes = [{ path: "/", Component: Home, preload: () => Promise.resolve({ default: Home }) }, ...lazyRoutes];

export { preloadPage } from "@/page-context";
