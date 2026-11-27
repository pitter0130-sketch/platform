/** 子应用 TS 认 CSS Modules；主应用这套类型由 Next 自带。 */
declare module "*.module.scss" {
  const classes: { readonly [key: string]: string };
  export default classes;
}

declare module "*.css";
declare module "*.scss";

