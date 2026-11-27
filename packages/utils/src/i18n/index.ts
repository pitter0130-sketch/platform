/**
 * i18n 单例。主应用初始化后，子应用只 addResourceBundle 自己的 namespace。
 * 独立打开子应用时，bootstrap 会自己 createI18n。
 * 语言状态由 @micro-ky/store 的 langStore 统一管理。
 */
import {
  LANG_STORAGE_KEY,
  getStoredLang,
  langStore,
  registerLangApplier,
  supportedLangs,
  type Lang,
} from '@micro-ky/store';
import i18nDefault from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/common.json';
import zhCN from './locales/zh-CN/common.json';

// Webpack MF shared 消费 ESM 包时可能返回 Module Namespace 对象，需兼容解包 default。
const i18n = (i18nDefault as unknown as { default?: typeof i18nDefault }).default ?? i18nDefault;

registerLangApplier(async (lang: Lang) => {
  await i18n.changeLanguage(lang);
});

/** 只 init 一次；主应用和子应用共享同一个 i18next 实例。SSR 阶段不写全局 langStore，避免请求串扰。 */
export function createI18n(lang?: Lang) {
  const target = lang || 'zh-CN';
  if (typeof window !== 'undefined') {
    langStore.setInitialLang(target);
  }
  if (!i18n.isInitialized) {
    i18n.use(initReactI18next).init({
      lng: target,
      fallbackLng: 'zh-CN',
      ns: ['common'],
      defaultNS: 'common',
      interpolation: { escapeValue: false },
      react: { useSuspense: false },
      resources: {
        'zh-CN': { common: zhCN },
        en: { common: en },
      },
    });
  }
  return i18n;
}

/** 切语言并写入 localStorage / cookie，主应用和已挂载的子应用共用这一份 i18n 与 langStore。 */
export async function changeLang(lang: Lang) {
  await langStore.setLang(lang);
}

export { LANG_STORAGE_KEY, getStoredLang, supportedLangs };
export type { Lang };
export default i18n;
