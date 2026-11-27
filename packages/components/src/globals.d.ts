/** CSS Modules 类型，让 import styles from "*.module.css" 能通过检查。 */
declare module '*.module.css' {
  const classes: { readonly [key: string]: string };
  export default classes;
}
