'use client';

/**
 * 子应用自己的历史栈，用来判断这次路由是前进还是返回。
 * 浏览器的前进和后退都是 POP，只看 navigationType 分不出左右。
 * 栈按 location.key 记，和浏览器历史条目一一对应。
 */
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation, useNavigationType, type Location } from 'react-router';

export const PAGE_SLIDE_MS = 340;

type Direction = 'forward' | 'back';

type Entry = { key: string; path: string };

export type PageView = {
  stack: Entry[];
  index: number;
  current: Location;
  /** 滑动过程中不跟 location.key 走，避免紧接着的 replace 把页面节点卸掉重挂。 */
  paneKey: string;
  previous: Location | null;
  direction: Direction;
  moving: boolean;
};

type PageHistoryApi = {
  view: PageView;
  /** 目标已在当前条目之前则返回负数（应后退几步）；就在当前页返回 0；否则 null，交给 Link 正常 push。 */
  deltaTo: (pathname: string, search?: string) => number | null;
};

export const PageHistoryContext = createContext<PageHistoryApi | null>(null);

const memory = new Map<string, { stack: Entry[]; index: number }>();

/** 把路径和查询串拼成历史栈里的一条，并去掉末尾斜杠。 */
function entryPath(pathname: string, search = '') {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  return path + search;
}

/** 系统要求减少动效时，不保留上一页做滑动。 */
function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** 按子应用记住历史栈，切走再回来还能对上。 */
function remember(scope: string, stack: Entry[], index: number) {
  memory.set(scope, { stack, index });
}

/** 第一次进入时建立历史栈。这个 location 已经记过就沿用。 */
function seed(scope: string, location: Location): PageView {
  const path = entryPath(location.pathname, location.search);
  const saved = memory.get(scope);
  const found = saved?.stack.findIndex((item) => item.key === location.key) ?? -1;
  if (saved && found >= 0) {
    return {
      stack: saved.stack,
      index: found,
      current: location,
      paneKey: location.key,
      previous: null,
      direction: 'forward',
      moving: false,
    };
  }
  const stack = [{ key: location.key, path }];
  remember(scope, stack, 0);
  return {
    stack,
    index: 0,
    current: location,
    paneKey: location.key,
    previous: null,
    direction: 'forward',
    moving: false,
  };
}

/** 切到栈里已有的一条，并记下方向。 */
function slideTo(
  view: PageView,
  location: Location,
  stack: Entry[],
  index: number,
  direction: Direction,
  scope: string,
): PageView {
  remember(scope, stack, index);
  return {
    stack,
    index,
    current: location,
    paneKey: location.key,
    previous: prefersReducedMotion() ? null : view.current,
    direction,
    moving: false,
  };
}

/** 根据前进、后退或替换，算出下一次要画的页面。 */
function commit(view: PageView, location: Location, action: string, scope: string): PageView {
  const path = entryPath(location.pathname, location.search);
  const entry = { key: location.key, path };
  const samePath = view.stack[view.index]?.path === path;

  // 主应用改地址后，子应用会再 replace 一次对齐。路径没变就不是一次新的页面切换。
  if (action === 'REPLACE' && samePath) {
    const stack = view.stack.slice();
    stack[view.index] = entry;
    remember(scope, stack, view.index);
    return { ...view, stack, current: location };
  }

  if (action === 'POP') {
    const found = view.stack.findIndex((item) => item.key === location.key);
    if (found >= 0 && found !== view.index) {
      const direction: Direction = found < view.index ? 'back' : 'forward';
      remember(scope, view.stack, found);
      return {
        ...view,
        index: found,
        current: location,
        paneKey: location.key,
        previous: prefersReducedMotion() ? null : view.current,
        direction,
        moving: false,
      };
    }
    if (found === view.index) {
      return { ...view, current: location };
    }
    // replace 过的条目 key 对不上，退回到栈里同一条路径。
    for (let i = view.index - 1; i >= 0; i -= 1) {
      if (view.stack[i].path !== path) continue;
      const stack = view.stack.slice();
      stack[i] = entry;
      return slideTo(view, location, stack, i, 'back', scope);
    }
  }

  // 返回链接经常被记成 REPLACE。目标如果在当前页前面，就是退回，不是再开一页。
  if (action !== 'PUSH') {
    for (let i = view.index - 1; i >= 0; i -= 1) {
      if (view.stack[i].path !== path) continue;
      const stack = action === 'POP' ? view.stack.slice() : view.stack.slice(0, i + 1);
      stack[i] = entry;
      return slideTo(view, location, stack, i, 'back', scope);
    }
  }

  const stack = view.stack.slice(0, view.index + 1).concat(entry);
  return slideTo(view, location, stack, stack.length - 1, 'forward', scope);
}

/** 为这个子应用维护历史栈，用来区分前进和返回。 */
export function PageHistoryProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const location = useLocation();
  const action = useNavigationType();
  const [view, setView] = useState(() => seed(scope, location));

  useLayoutEffect(() => {
    if (location.key !== view.current.key) {
      setView(commit(view, location, action, scope));
    }
  }, [action, location, scope, view]);

  useLayoutEffect(() => {
    if (!view.previous || view.moving) return;
    const paneKey = view.paneKey;
    let alive = true;
    /** 下一帧把滑动标记为进行中。 */
    const start = () => {
      if (!alive) return;
      alive = false;
      setView((current) =>
        current.paneKey === paneKey && current.previous ? { ...current, moving: true } : current,
      );
    };
    // 先画一帧起点再滑。后台标签里 rAF 会停，用定时器兜底。
    const raf = requestAnimationFrame(start);
    const backup = window.setTimeout(start, 32);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(backup);
    };
  }, [view.paneKey, view.previous, view.moving]);

  useEffect(() => {
    if (!view.previous || !view.moving) return;
    const paneKey = view.paneKey;
    const done = window.setTimeout(() => {
      setView((current) =>
        current.paneKey === paneKey ? { ...current, previous: null, moving: false } : current,
      );
    }, PAGE_SLIDE_MS);
    return () => window.clearTimeout(done);
  }, [view.paneKey, view.moving, view.previous]);

  const api: PageHistoryApi = useMemo(
    () => ({
      view,
      /** 目标在当前条目前面时返回要后退的步数，就在当前页返回 0。 */
      deltaTo(pathname, search = '') {
        const target = entryPath(pathname, search);
        const { stack, index } = view;
        if (stack[index]?.path === target) return 0;
        for (let i = index - 1; i >= 0; i -= 1) {
          if (stack[i].path === target) return i - index;
        }
        return null;
      },
    }),
    [view],
  );

  return <PageHistoryContext.Provider value={api}>{children}</PageHistoryContext.Provider>;
}

/** 读取当前子应用的页面历史。不在 Provider 里时是 null。 */
export function usePageHistory() {
  return useContext(PageHistoryContext);
}
