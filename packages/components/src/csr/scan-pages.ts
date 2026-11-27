/**
 * 从 pages 目录的 require.context 生成路由。
 * Home/index → /，Rules/index → /rules，Detail/[id]/index → /detail/:id。
 * 目录即路由，不再在 App 里手写一张表。
 */
import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export interface PageModule {
  default: ComponentType;
}

/** webpack require.context(..., "lazy")：keys 同步，加载是 Promise。 */
export interface PageContext {
  keys(): string[];
  (id: string): Promise<PageModule>;
}

export interface ScannedRoute {
  path: string;
  preload: () => Promise<PageModule>;
  Component: ComponentType | LazyExoticComponent<ComponentType>;
}

/** ./Detail/[id]/index.tsx → /detail/:id。Home 是根路径。 */
export function pageKeyToPath(key: string) {
  const relative = key.replace(/^\.\//, "").replace(/\/index\.tsx$/, "");
  const segments = relative.split("/").flatMap((part) => {
    if (part === "Home") return [];
    const dynamic = /^\[(.+)\]$/.exec(part);
    if (dynamic) return [`:${dynamic[1]}`];
    return [part.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()];
  });
  return `/${segments.join("/")}` || "/";
}

/** eager 用来把首页留在主 chunk；其余页面走 context 的懒加载。 */
export function scanPages(context: PageContext, eager: Record<string, ComponentType> = {}) {
  const lazyRoutes = context.keys().map((key) => {
    const path = pageKeyToPath(key);
    /** 加载这一页对应的异步包。 */
    const preload = () => context(key);
    const route: ScannedRoute = { path, preload, Component: lazy(preload) };
    return route;
  });
  const eagerRoutes = Object.entries(eager).map(([path, Component]) => ({
    path,
    preload: () => Promise.resolve({ default: Component }),
    Component,
  }));
  return [...eagerRoutes, ...lazyRoutes];
}
