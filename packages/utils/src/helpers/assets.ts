/** Next 图 import 可能是 { src }，webpack remote 是 url 字符串；?thumb 时还有 thumb。 */
export function siteAssetUrl(asset: string | { src: string; thumb?: string }) {
  return typeof asset === "string" ? asset : asset.src;
}

/** http(s) 或协议相对地址算远程地址。 */
export function isRemoteUrl(url: string) {
  return /^(https?:)?\/\//i.test(url);
}
