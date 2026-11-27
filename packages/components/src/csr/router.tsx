'use client';

/**
 * CSR 子应用的 react-router。
 * basename 跟主应用挂载点对齐（/activity）。
 * 在宿主 LRU 保活隐藏态下必须屏蔽不属于当前 basename 的全局 URL 变更（如切回首页 `/`），
 * 否则 BrowserRouter 会因 basename 不匹配返回 null 并卸载子应用，切回时也无法恢复。
 */
import { watchHistory, type HistoryAction } from '@micro-ky/utils';
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createPath,
  matchPath,
  NavigationType,
  Route,
  Router,
  Routes,
  type Location,
  type Navigator,
  type To,
} from 'react-router';
import { SWRConfig } from 'swr';
import { PageHistoryProvider } from './page-history';
import type { ScannedRoute } from './scan-pages';

const RemoteActiveContext = createContext(true);

/**
 * 读取当前子应用在宿主保活容器中是否处于激活可见状态。
 * 独立运行时恒为 true；在主应用隐藏保活态下为 false，可用于暂停轮询或动画。
 */
export function useRemoteActive(): boolean {
  return useContext(RemoteActiveContext);
}

export interface RemoteLifecycleHandlers {
  onActivate?: () => void;
  onDeactivate?: () => void;
}

/**
 * 订阅子应用在宿主保活容器中的激活 / 挂起生命周期。
 * - `active` 从 `false → true` 时触发 `onActivate`
 * - `active` 从 `true → false` 时触发 `onDeactivate`
 * - 组件卸载时若仍处于激活态也会执行 `onDeactivate`（首次挂载不误触发）
 */
export function useRemoteLifecycle({ onActivate, onDeactivate }: RemoteLifecycleHandlers) {
  const active = useRemoteActive();
  const prevActiveRef = useRef(active);
  const onActivateRef = useRef(onActivate);
  const onDeactivateRef = useRef(onDeactivate);

  useLayoutEffect(() => {
    onActivateRef.current = onActivate;
    onDeactivateRef.current = onDeactivate;
  }, [onActivate, onDeactivate]);

  useEffect(() => {
    const prev = prevActiveRef.current;
    prevActiveRef.current = active;
    if (!prev && active) {
      onActivateRef.current?.();
    } else if (prev && !active) {
      onDeactivateRef.current?.();
    }
  }, [active]);

  useEffect(() => {
    return () => {
      if (prevActiveRef.current) {
        onDeactivateRef.current?.();
      }
    };
  }, []);
}

/** 当前地址属于这个子应用时才同步给 Router。保活隐藏态遇到非自身路径时保持原路由不卸载。 */
function matchesBasename(pathname: string, basename: string) {
  const base = basename.replace(/\/$/, '');
  if (!base) return true;
  return pathname === base || pathname.startsWith(`${base}/`);
}

function createLocationKey() {
  return Math.random().toString(36).slice(2, 10);
}

function readBrowserLocation(): Location {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '', hash: '', state: null, key: 'default' };
  }
  const { pathname, search, hash } = window.location;
  const raw = window.history.state as Record<string, unknown> | null;
  const state = raw && typeof raw === 'object' && 'usr' in raw ? raw.usr : (raw ?? null);
  const key =
    raw && typeof raw.key === 'string' && raw.key
      ? raw.key
      : raw && typeof raw.__mfNavIdx === 'number'
        ? `nav-${raw.__mfNavIdx}`
        : `${pathname}${search}${hash}`;
  return { pathname, search, hash, state, key };
}

function sameLocation(a: Location, b: Location): boolean {
  return a.pathname === b.pathname && a.search === b.search && a.hash === b.hash && a.key === b.key;
}

function toHref(to: To): string {
  return typeof to === 'string' ? to : createPath(to);
}

type RouterState = {
  action: NavigationType;
  location: Location;
};

/**
 * basename 首次对上时挂载受控 `<Router>`；进入宿主 LRU 保活隐藏态（`active=false`）后，
 * 遇到主应用跳到首页或其它子应用时冻结上次匹配的内部路由不退出，再次切回时立即恢复并同步。
 */
export function CsrRouter({
  basename,
  pathname,
  active = true,
  children,
}: {
  basename: string;
  pathname?: string;
  active?: boolean;
  children: ReactNode;
}) {
  const base = basename.replace(/\/$/, '');
  const activeRef = useRef(active);
  const basenameRef = useRef(basename);
  useLayoutEffect(() => {
    activeRef.current = active;
    basenameRef.current = basename;
  }, [active, basename]);

  const [routerState, setRouterState] = useState<RouterState | null>(() => {
    const loc = readBrowserLocation();
    return matchesBasename(loc.pathname, basename)
      ? { action: NavigationType.Pop, location: loc }
      : null;
  });

  const syncFromWindow = useCallback((hubAction: HistoryAction) => {
    const nextLoc = readBrowserLocation();
    if (!matchesBasename(nextLoc.pathname, basenameRef.current)) return;
    setRouterState((prev) => {
      if (prev && sameLocation(prev.location, nextLoc)) return prev;
      return {
        action: hubAction === 'pop' ? NavigationType.Pop : NavigationType.Replace,
        location: nextLoc,
      };
    });
  }, []);

  useEffect(() => {
    const stop = watchHistory((action) => syncFromWindow(action));
    syncFromWindow('replace');
    return stop;
  }, [basename, pathname, active, syncFromWindow]);

  const navigator = useMemo<Navigator>(
    () => ({
      createHref: (to) => toHref(to),
      createURL: (to) =>
        new URL(
          toHref(to),
          typeof window !== 'undefined' ? window.location.origin : 'http://localhost',
        ),
      go: (delta) => {
        if (typeof window !== 'undefined') window.history.go(delta);
      },
      push: (to, state) => {
        if (typeof window === 'undefined') return;
        const url = toHref(to);
        const key = createLocationKey();
        window.history.pushState({ usr: state ?? null, key }, '', url);
        const nextLoc = readBrowserLocation();
        if (matchesBasename(nextLoc.pathname, basenameRef.current)) {
          setRouterState({ action: NavigationType.Push, location: nextLoc });
        }
      },
      replace: (to, state) => {
        if (typeof window === 'undefined') return;
        const url = toHref(to);
        const key = createLocationKey();
        window.history.replaceState({ usr: state ?? null, key }, '', url);
        const nextLoc = readBrowserLocation();
        if (matchesBasename(nextLoc.pathname, basenameRef.current)) {
          setRouterState({ action: NavigationType.Replace, location: nextLoc });
        }
      },
    }),
    [],
  );

  if (!routerState) return null;

  return (
    <RemoteActiveContext.Provider value={active}>
      <SWRConfig value={{ isPaused: () => !activeRef.current }}>
        <Router
          basename={base || undefined}
          location={routerState.location}
          navigationType={routerState.action}
          navigator={navigator}
        >
          <PageHistoryProvider scope={base || '/'}>{children}</PageHistoryProvider>
        </Router>
      </SWRConfig>
    </RemoteActiveContext.Provider>
  );
}

/** 把扫描出的页面渲染成路由。懒加载页先显示 fallback。 */
export function PageRoutes({ routes, fallback }: { routes: ScannedRoute[]; fallback: ReactNode }) {
  return (
    <Suspense fallback={fallback}>
      <Routes>
        {routes.map((route) => (
          <Route key={route.path} path={route.path} element={<route.Component />} />
        ))}
      </Routes>
    </Suspense>
  );
}

/** 按目标 URL 找到扫描出来的路由并预取 chunk。对不上就跳过。 */
export function preloadRoute(routes: ScannedRoute[], to: string) {
  const found = routes.find((route) => matchPath({ path: route.path, end: true }, to));
  return found?.preload();
}
