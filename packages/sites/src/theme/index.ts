/** 主题工具与定义已收敛至 @micro-ky/store，这里保留纯函数与常量再导出。 */
export {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  applySite,
  applyTheme,
  getStoredTheme,
  listThemes,
  registerTheme,
  themeBootstrapScript,
  themeStore,
} from "@micro-ky/store";
export type { ThemeId, ThemeMeta } from "@micro-ky/store";
