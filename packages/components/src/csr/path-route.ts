/**
 * 从主应用完整 pathname 里剥掉子应用 basename。
 * 页面跳转本身走 react-router；这里只给宿主地址变化时对齐用。
 */

/** basename=/activity + to=/detail → /activity/detail；独立打开 basename=/。 */
export function joinBase(basename: string, to: string) {
  const base = basename.replace(/\/$/, "");
  if (to === "/") return base || "/";
  const tail = to.startsWith("/") ? to : `/${to}`;
  return `${base}${tail}` || tail;
}

/** 从完整 pathname 去掉 basename，得到子应用内部路径。 */
export function getInnerPath(pathname: string, basename: string) {
  const base = basename.replace(/\/$/, "");
  if (!base) return pathname || "/";
  if (pathname === base) return "/";
  if (pathname.startsWith(`${base}/`)) return pathname.slice(base.length) || "/";
  return "/";
}

/** 内部跳转：改 URL 但不走 Next RSC。mf:route 通知同页其它 hook。 */
export function csrNavigate(href: string) {
  if (typeof window === "undefined") return;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === href) return;
  window.history.pushState(null, "", href);
  window.dispatchEvent(new Event("mf:route"));
}

/** 内部路径第一段：/detail/1 → detail。 */
export function innerRouteName(path: string) {
  return path.replace(/^\//, "").split("/")[0] || "home";
}

/** 内部路径第二段参数：/detail/1 → 1。 */
export function innerRouteParam(path: string) {
  return path.replace(/^\//, "").split("/")[1] || "";
}
