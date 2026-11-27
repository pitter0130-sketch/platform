/** 把主题/语言写进 cookie，刷新时服务端才能按上次的选择渲染，而不是先画默认值。 */
export function writePrefCookie(key: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${key}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
