/**
 * 站点目录、品牌色、主题变量与共用图片（无 React 依赖）。
 * 主应用入口引入一次以注册全量站点目录；子应用通过构建期 __MF_SITE_CONFIG__ 注入单站配置。
 */
import { registerSiteCatalog } from '@micro-ky/utils';
import { siteCatalog } from './catalog';

registerSiteCatalog(siteCatalog);

export { isSiteId, SITE_IDS, siteCatalog } from './catalog';
export {
  OPS_ORIGINS,
  type OpsAppOrigin,
  type OpsEnvOrigins,
  type OpsOriginsTable,
} from './ops-origins';
export {
  APP_PORTS,
  MAIN_PORT,
  REMOTE_KEYS,
  REMOTE_PORTS,
  normalizeAppKey,
  readRemotePorts,
  resolveAppPort,
  type AppKey,
  type RemoteKey,
} from './app-ports';
export {
  applySite,
  applyTheme,
  DEFAULT_THEME,
  getStoredTheme,
  listThemes,
  registerTheme,
  themeBootstrapScript,
  type ThemeId,
  type ThemeMeta,
} from './theme';
