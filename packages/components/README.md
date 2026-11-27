# @micro-ky/components

跨应用共享 UI 组件库与 CSR 子应用路由包。所有 UI 组件均支持 **子路径按需引入** 与 **Tree-shaking**。

---

## 组件清单与按需引入

| 组件 / 模块 | 按需引入路径 | 说明 |
| :--- | :--- | :--- |
| `Header` | `@micro-ky/components/header` | 原生 App 风格三段式头部（左/中/右自定义，高度跟随外层容器） |
| `Input` | `@micro-ky/components/input` | 轻量输入框（样式由外层决定、防 Safari 中文重复输入、支持 `format`） |
| `Modal` | `@micro-ky/components/modal` | 原生 App 风格居中弹窗（样式完全由内容决定） |
| `Popup` | `@micro-ky/components/popup` | 原生 App 风格弹出层（支持 `top` / `bottom` / `left` / `right` / `center`） |
| `Marquee` | `@micro-ky/components/marquee` | 跑马灯（支持外部数据、方向、速度、暂停） |
| `SiteImage` | `@micro-ky/components/image` | 多站点图片适配与懒加载占位图组件 |
| `Upload` | `@micro-ky/components/upload` | 文件上传（支持单/多选、后缀限制、自定义触发视图） |
| `VirtualList` | `@micro-ky/components/virtual-list` | 高性能虚拟列表（支持吸顶、下拉刷新、分页加载） |
| `CsrRouter` / `CsrLink` 等 | `@micro-ky/components/csr` | 子应用 CSR 路由壳（仅子应用使用，主应用服务端勿引） |

---

## 1. Header（页面头部）

```tsx
import { Header } from '@micro-ky/components/header';

// 默认左侧返回箭头 + 中间标题 + 右侧自定义（高度由外层 div 决定）
<div style={{ height: 48 }}>
  <Header
    title="活动详情"
    right={<button onClick={onShare}>分享</button>}
    onBack={() => history.back()}
  />
</div>

// 自定义左侧渲染（点击事件由传入方自行决定）
<div style={{ height: 48 }}>
  <Header
    left={<span onClick={onCustomLeft}>关闭</span>}
    center={<span>自定义居中节点</span>}
    bordered={false}
  />
</div>
```

---

## 2. Modal（居中弹窗）

```tsx
import { Modal } from '@micro-ky/components/modal';

<Modal open={open} onClose={() => setOpen(false)}>
  <div style={{ width: 300, padding: 20, borderRadius: 12, background: '#fff' }}>
    <h3>提示</h3>
    <p>弹窗宽高、圆角、背景完全由内容决定</p>
    <button onClick={() => setOpen(false)}>关闭</button>
  </div>
</Modal>
```

---

## 3. Popup（多方向弹出层）

```tsx
import { Popup } from '@micro-ky/components/popup';

// position: 'bottom' | 'top' | 'left' | 'right' | 'center'
<Popup open={open} position="bottom" onClose={() => setOpen(false)}>
  <div style={{ width: '100vw', padding: 16, borderRadius: '16px 16px 0 0', background: '#fff' }}>
    底部弹出面板内容
  </div>
</Popup>
```

---

## 4. Marquee（跑马灯）

```tsx
import { Marquee } from '@micro-ky/components/marquee';

// 方式 A：传入结构化数据 items + renderItem
<Marquee
  items={notices}
  speed={40}
  direction="left"
  paused={isPaused}
  pauseOnHover
  renderItem={(item) => <span key={item.id}>{item.content}</span>}
/>

// 方式 B：直接传入 children
<Marquee speed={30} delay={1000} direction="up" paused={false}>
  <span>公告一</span>
  <span>公告二</span>
</Marquee>
```

---

## 5. SiteImage（站点图片）

```tsx
import { SiteImage } from '@micro-ky/components/image';
import heroImg from '@app/hero.jpg?thumb';

<SiteImage src={heroImg} alt="封面" width={300} height={160} />
```

---

## 6. VirtualList（虚拟列表）

```tsx
import { VirtualList, useVirtualListPagination } from '@micro-ky/components/virtual-list';

const { items, hasMore, loading, loadMore, refresh } = useVirtualListPagination({ ... });

<div style={{ height: '100%' }}>
  <VirtualList
    items={items}
    estimateSize={() => 64}
    renderItem={(item) => <div>{item.title}</div>}
    hasMore={hasMore}
    loading={loading}
    onLoadMore={loadMore}
    onRefresh={refresh}
  />
</div>
```

---

## 7. Input（输入框）

```tsx
import { useRef, useState } from 'react';
import { Input } from '@micro-ky/components/input';

const [amount, setAmount] = useState('');
const inputRef = useRef<HTMLInputElement>(null);

// 外层容器决定宽高、边框、圆角、背景；内置防 Safari 中文输入法重复上屏
<div style={{ height: 44, padding: '0 12px', border: '1px solid #ddd', borderRadius: 8 }}>
  <Input
    ref={inputRef}
    value={amount}
    placeholder="请输入金额"
    format={(val) => val.replace(/[^\d.]/g, '')}
    onValueChange={(val) => setAmount(val)}
  />
</div>
```

---

## 8. Upload（文件上传）

```tsx
import { Upload } from '@micro-ky/components/upload';

<Upload
  multiple
  accept={['.png', '.jpg', '.jpeg', '.webp']}
  maxCount={3}
  maxSize={5 * 1024 * 1024}
  action="/api/upload"
  onReject={(files, reason) => console.warn('文件被拦截:', reason, files)}
  onChange={(fileList) => console.log('上传状态:', fileList)}
  onSuccess={(res, file) => console.log('上传完成:', file.name, res)}
>
  <button type="button">点击选择图片上传</button>
</Upload>
```

---

## 9. CSR 子应用路由（`@micro-ky/components/csr`）

> 仅限 `h5-sub-*` 子应用引入，主应用服务端组件请勿依赖。

```tsx
import { CsrRouter, CsrLink, PageRoutes, useRemoteActive } from '@micro-ky/components/csr';

export default function RemoteShell({ basename, pathname, active }) {
  return (
    <CsrRouter basename={basename} pathname={pathname} active={active}>
      <CsrLink to="/detail/a">跳转详情</CsrLink>
      <PageRoutes routes={pageRoutes} fallback={<p>加载中...</p>} />
    </CsrRouter>
  );
}
```
