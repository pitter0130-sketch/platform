# @micro-ky/utils

微前端工具方法、HTTP 请求客户端、事件总线与运行时配置（在 Module Federation 中作为共享单例使用）。

---

## 1. HTTP 请求与 SWR 缓存（`http` / `useHttp` / `preloadHttp`）

客户端请求统一传相对路径（走同源 Nginx 转发）；服务端渲染请求自动拼接 `configureApiClient.serverBase` 全路径。

```tsx
import { http, useHttp, preloadHttp } from '@micro-ky/utils';

// 1. 组件内使用 SWR 缓存请求
const { data, error, isLoading } = useHttp<{ list: any[] }>('activity:list', {
  url: '/act/api/v1/activity/list',
  parse: 'json',
});

// 2. 提前预热缓存（Render-as-you-fetch）
await preloadHttp('activity:list', { url: '/act/api/v1/activity/list' });

// 3. 命令式请求（提交/操作）
await http({ url: '/api/bet/submit', method: 'POST', body: { amount: 100 } });
```

---

## 2. 跨应用事件总线（`appEvents`）

```ts
import { appEvents, installHttpEffects } from '@micro-ky/utils';

// 监听全局 HTTP 错误与登录态失效事件
const off = appEvents.on('http:error', ({ status, url }) => { ... });
appEvents.on('auth:logout', ({ reason }) => { ... });

// 独立运行子应用时一键挂载默认错误提示效果
installHttpEffects();
```

---

## 3. 多语言（`createI18n` / `changeLang`）

```ts
import { createI18n, changeLang, getStoredLang } from '@micro-ky/utils';

const i18n = createI18n(getStoredLang());
changeLang('en'); // 'zh-CN' | 'en'
```

---

## 4. 运行时站点与环境配置

```ts
import { getSiteId, getAppEnv, getRunMode, getRuntimeConfig } from '@micro-ky/utils';

const siteId = getSiteId();           // 如 'ayx'
const env = getAppEnv();              // 'fat' | 'uat' | 'prod'
const mode = getRunMode();            // 'server' | 'prod'
const runtime = getRuntimeConfig();
```

---

## 5. 常用工具函数与契约类型

```ts
import { joinClass, siteAssetUrl, isRemoteUrl, md5, type RemoteAppProps } from '@micro-ky/utils';

const cls = joinClass(styles.btn, isActive && styles.active);
```

- `RemoteAppProps`：子应用暴露 `./App` 的标准 props 契约（`{ basename, pathname?, active? }`）。
- 同时透传导出 `@micro-ky/store` 中的 `authStore`、`uiStore`、`navStore`、`themeStore`、`langStore`。
