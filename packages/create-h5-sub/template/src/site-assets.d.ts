/**
 * @site 是主应用和子应用共用的图（logo），指到 @micro-ky/sites。
 * @app 是本子应用自己的图，webpack 按 --site 指到 assets/sites/<SITE_ID>/。
 * 带 ?thumb 才在打包时出缩略图。
 */
declare module "@site/*" {
  const src: string;
  export default src;
}

declare module "@app/*" {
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
