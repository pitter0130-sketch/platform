import { makeAutoObservable } from "mobx";
import "../config";
import { writePrefCookie } from "../cookie";

export type ThemeId = string;

export interface ThemeMeta {
  id: ThemeId;
  labelKey: string;
}

export const THEME_STORAGE_KEY = "mf-theme";
export const DEFAULT_THEME: ThemeId = "day";

/**
 * 阻塞内联脚本：服务端没写 data-theme 时，在绘制前用 localStorage 补上。
 */
export const themeBootstrapScript = `try{var d=document.documentElement;var st=localStorage.getItem('${THEME_STORAGE_KEY}');var sl=localStorage.getItem('mf-lang');var t=d.getAttribute('data-theme');if(!t){t=st||'${DEFAULT_THEME}';d.setAttribute('data-theme',t)}d.style.colorScheme=t==='day'?'light':'dark';var c='; Path=/; Max-Age=31536000; SameSite=Lax';if(st)document.cookie='${THEME_STORAGE_KEY}='+encodeURIComponent(st)+c;if(sl==='en'||sl==='zh-CN')document.cookie='mf-lang='+encodeURIComponent(sl)+c}catch(e){}`;

const builtinThemes: ThemeMeta[] = [
  { id: "day", labelKey: "theme.day" },
  { id: "night", labelKey: "theme.night" },
  { id: "gold", labelKey: "theme.gold" },
];

const extraStyleElIds = new Set<string>();

export function getStoredTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  return (
    window.localStorage.getItem(THEME_STORAGE_KEY) ||
    document.documentElement.getAttribute("data-theme") ||
    DEFAULT_THEME
  );
}

export function applyTheme(id: ThemeId) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", id);
  document.documentElement.style.colorScheme = id === "day" ? "light" : "dark";
  window.localStorage.setItem(THEME_STORAGE_KEY, id);
  writePrefCookie(THEME_STORAGE_KEY, id);
}

export function applySite(siteId: string) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-site", siteId);
}

export const themeStore = makeAutoObservable({
  data: {
    theme: DEFAULT_THEME as ThemeId,
    extraThemes: [] as ThemeMeta[],
  },

  get themes(): ThemeMeta[] {
    return [...builtinThemes, ...this.data.extraThemes];
  },

  /** 服务端首屏对齐：仅同步初始值，不写 DOM。 */
  setInitialTheme(id: ThemeId) {
    this.data.theme = id;
  },

  /** 浏览器挂载后恢复存储主题并写入 DOM。 */
  hydrate(siteId?: string) {
    if (siteId) applySite(siteId);
    const next = getStoredTheme();
    this.data.theme = next;
    applyTheme(next);
  },

  setTheme(id: ThemeId) {
    this.data.theme = id;
    applyTheme(id);
  },

  registerTheme(meta: ThemeMeta, cssText: string) {
    if (!this.data.extraThemes.some((t) => t.id === meta.id)) {
      this.data.extraThemes.push(meta);
    }
    if (typeof document === "undefined") return;
    const elId = `mf-theme-${meta.id}`;
    if (extraStyleElIds.has(elId)) return;
    const style = document.createElement("style");
    style.id = elId;
    style.textContent = cssText;
    document.head.appendChild(style);
    extraStyleElIds.add(elId);
  },
});

export function listThemes(): ThemeMeta[] {
  return themeStore.themes;
}

export function registerTheme(meta: ThemeMeta, cssText: string) {
  themeStore.registerTheme(meta, cssText);
}
