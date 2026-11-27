# @micro-ky/store

主子应用共享的 MobX 单例状态中心（通过 Module Federation 共享，全应用共用同一份内存状态）。

---

## 状态模块与用法

| Store | 用途 | 常用方法 / 字段 |
| :--- | :--- | :--- |
| `authStore` | 登录态与会话持久化 | `authStore.data.session`、`login(session)`、`logout()`、`hydrate()` |
| `uiStore` | 全局 Toast 提示 | `uiStore.showToast({ message, level })`、`uiStore.data.toasts` |
| `navStore` | 跨应用路由跳转 | `navStore.push('/activity')`、`navStore.data` |
| `themeStore` | 昼夜/站点主题切换 | `themeStore.data.theme`、`setTheme('night')`、`hydrate(siteId)` |
| `langStore` | 多语言状态与持久化 | `langStore.data.lang`、`setLang('en')` |

---

## 代码示例

```tsx
import { observer } from 'mobx-react-lite';
import { authStore, uiStore, navStore, themeStore } from '@micro-ky/store';

export const UserPanel = observer(function UserPanel() {
  const session = authStore.data.session;

  return (
    <div>
      <span>{session ? session.user.name : '游客'}</span>
      <button onClick={() => uiStore.showToast({ message: '操作成功', level: 'success' })}>
        弹提示
      </button>
      <button onClick={() => navStore.push('/activity')}>去活动页</button>
      <button onClick={() => themeStore.setTheme('night')}>切换夜间</button>
    </div>
  );
});
```
