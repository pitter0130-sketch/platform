/**
 * 扫描 pages 下除 Home 以外的页面。Home 由 routes.tsx 同步打进主 chunk。
 * 新增页面：建 pages/名字/index.tsx，或 pages/名字/[id]/index.tsx。
 */
import { preloadRoute, scanPages, type PageContext } from "@micro-ky/components/csr";

const pages = (
  require as unknown as {
    context(dir: string, deep: boolean, pattern: RegExp, mode: string): PageContext;
  }
).context("@/pages", true, /^\.\/(?!Home\/)(?:[^/]+\/)+index\.tsx$/, "lazy");

/** 除 Home 外的懒加载路由表。 */
export const lazyRoutes = scanPages(pages);

/**
 * 按子应用内部路径预取该页异步包。
 * @param to - 内部路径，如 `/detail/pack`
 * @returns 预取 Promise
 */
export function preloadPage(to: string) {
  return preloadRoute(lazyRoutes, to);
}
