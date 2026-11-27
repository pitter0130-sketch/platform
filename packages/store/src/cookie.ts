/** 写偏好 cookie 供 Next.js 服务端首屏读取。 */
export function writePrefCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
