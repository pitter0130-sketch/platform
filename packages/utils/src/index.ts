/** @micro-ky/utils 统一出口（按功能分目录：helpers / config / events / http / i18n / api-sign）。 */
export * from './helpers';
export { changeLang, createI18n, getStoredLang, supportedLangs } from './i18n';
export type { Lang } from './i18n';
export type { RemoteAppProps, Session, SessionUser } from './types';
export {
  SESSION_STORAGE_KEY,
  authStore,
  configureAuthPersistence,
  demoSession,
  langStore,
  navStore,
  themeStore,
  uiStore,
} from '@micro-ky/store';
export type { AuthPersistenceMode, ToastItem, ToastLevel, ToastPayload } from '@micro-ky/store';
export { APP_ENVS, isAppEnv } from './config/catalog';
export type {
  AppEnv,
  AppKey,
  AppPublic,
  SiteDefinition,
  SiteEnvConfig,
  SiteId,
} from './config/catalog';
export {
  getAppEnv,
  getMainApiOrigin,
  getRunMode,
  getRuntimeConfig,
  getSiteId,
  getSubPublicOrigin,
  isLocalDev,
  registerSiteCatalog,
} from './config/runtime';
export type { RunMode, RuntimeConfig, RuntimeEnvInjection } from './config/runtime';

/** 请求：只有 `http`；客户端列表用 `useHttp` / `preloadHttp` */
export {
  http,
  onApiStatus,
  configureApiClient,
  defaultResolveSignPrefix,
  defaultTransformEnvelopeBody,
  getApiClientConfig,
  setupDefaultApiClient,
  useHttp,
  preloadHttp,
} from './http';
export type { HttpInput, HttpQuery, ApiStatusEvent, ApiClientConfig } from './http';

export { appEvents } from './events/bus';
export type { AppEvents, HttpErrorEvent, LogoutEvent } from './events/bus';
export { installHttpEffects } from './events/effects';
