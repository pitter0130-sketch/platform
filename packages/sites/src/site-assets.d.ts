/**
 * 共用图别名。真实路径由 webpack 指到 assets/sites/<SITE_ID>/，例如 logo。
 * 带 ?thumb 才在打包时出缩略图。
 */
declare module "@site/*" {
  const src: string;
  export default src;
}

declare module "*?thumb" {
  const asset: { src: string; thumb: string };
  export default asset;
}

declare module "*?thumb=1" {
  const asset: { src: string; thumb: string };
  export default asset;
}

declare module "*?thumb=true" {
  const asset: { src: string; thumb: string };
  export default asset;
}
