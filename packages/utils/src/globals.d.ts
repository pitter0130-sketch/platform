/** 让 TS 认 CSS / CSS Modules 导入，webpack 实际负责打包。 */
declare module "*.css";
declare module "*.module.css" {
  const classes: { readonly [key: string]: string };
  export default classes;
}
