/** @micro-ky/store 统一出口（按功能分目录：auth / nav / ui / theme / lang）。 */
import './config';

export { authStore, configureAuthPersistence, demoSession, SESSION_STORAGE_KEY } from './auth';
export type { AuthPersistenceMode, Session, SessionUser } from './auth';
export { navStore } from './nav';
export { uiStore } from './ui';
export type { ToastItem, ToastLevel, ToastPayload } from './ui';
export {
  themeStore,
  themeBootstrapScript,
  THEME_STORAGE_KEY,
  DEFAULT_THEME,
  applySite,
  applyTheme,
  getStoredTheme,
  listThemes,
  registerTheme,
} from './theme';
export type { ThemeId, ThemeMeta } from './theme';
export {
  langStore,
  LANG_STORAGE_KEY,
  supportedLangs,
  getStoredLang,
  registerLangApplier,
} from './lang';
export type { Lang } from './lang';
