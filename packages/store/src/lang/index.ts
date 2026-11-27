import { makeAutoObservable, runInAction } from "mobx";
import "../config";
import { writePrefCookie } from "../cookie";

export const LANG_STORAGE_KEY = "mf-lang";
export const supportedLangs = ["zh-CN", "en"] as const;
export type Lang = (typeof supportedLangs)[number];

let applier: ((lang: Lang) => Promise<void> | void) | null = null;

/** 由 @micro-ky/utils 的 i18n 模块注册，避免 store 直接强依赖 i18next 实例构建。 */
export function registerLangApplier(fn: (lang: Lang) => Promise<void> | void) {
  applier = fn;
}

export function getStoredLang(): Lang {
  if (typeof window === "undefined") return "zh-CN";
  const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
  return stored === "en" ? "en" : "zh-CN";
}

export const langStore = makeAutoObservable({
  data: {
    lang: "zh-CN" as Lang,
  },

  setInitialLang(lang: Lang) {
    this.data.lang = lang;
  },

  hydrate() {
    if (typeof window === "undefined") return;
    this.data.lang = getStoredLang();
  },

  async setLang(lang: Lang) {
    runInAction(() => {
      this.data.lang = lang;
    });
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      writePrefCookie(LANG_STORAGE_KEY, lang);
    }
    if (applier) {
      await applier(lang);
    }
  },
});
