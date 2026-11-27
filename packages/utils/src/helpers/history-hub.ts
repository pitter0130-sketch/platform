/**
 * 全局唯一的 History 监听中心（挂载在 `window[Symbol.for('micro-ky.historyHub')]`）。
 * 主应用与所有 CSR 子应用共用同一份补丁，避免重复包装 `pushState` / `replaceState`。
 * 同时在 `history.state.__mfNavIdx` 写入单调递增导航序号，供页面刷新后仍能准确判断前进/后退方向。
 */

export type HistoryAction = 'push' | 'replace' | 'pop';

export interface HistoryHub {
  lastAction: HistoryAction;
  navIdx: number;
  beforePushOrReplace: Set<() => void>;
  afterChange: Set<(action: HistoryAction) => void>;
}

const HISTORY_HUB_KEY = Symbol.for('micro-ky.historyHub');

function readStateNavIdx(state: unknown): number | null {
  if (state && typeof state === 'object' && !Array.isArray(state)) {
    const val = (state as Record<string, unknown>).__mfNavIdx;
    if (typeof val === 'number' && Number.isFinite(val)) return val;
  }
  return null;
}

function attachNavIdx(state: unknown, idx: number, baseState?: unknown): unknown {
  if (state === null || state === undefined) {
    if (baseState && typeof baseState === 'object' && !Array.isArray(baseState)) {
      return { ...(baseState as Record<string, unknown>), __mfNavIdx: idx };
    }
    return { __mfNavIdx: idx };
  }
  if (typeof state === 'object' && !Array.isArray(state)) {
    return { ...(state as Record<string, unknown>), __mfNavIdx: idx };
  }
  return state;
}

/**
 * 读取当前 `window.history.state.__mfNavIdx`；不可用时返回 `null`。
 */
export function getHistoryNavIndex(): number | null {
  if (typeof window === 'undefined') return null;
  return readStateNavIdx(window.history.state);
}

/**
 * 获取或初始化全局唯一的 history 监听中心。
 * 服务端无 `window` 时返回 `null`。
 */
export function ensureHistoryHub(): HistoryHub | null {
  if (typeof window === 'undefined') return null;
  const host = window as unknown as Record<symbol, HistoryHub | undefined>;
  const existing = host[HISTORY_HUB_KEY];
  if (existing) return existing;

  const initialIdx = readStateNavIdx(window.history.state) ?? 0;
  const hub: HistoryHub = {
    lastAction: 'pop',
    navIdx: initialIdx,
    beforePushOrReplace: new Set(),
    afterChange: new Set(),
  };
  host[HISTORY_HUB_KEY] = hub;

  let scheduled = false;
  // react-router 会在 useInsertionEffect 里改 history，微任务合并通知避免同步 setState 告警。
  const notify = () => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      hub.afterChange.forEach((listener) => listener(hub.lastAction));
    });
  };

  const { pushState, replaceState } = window.history;
  if (readStateNavIdx(window.history.state) === null) {
    try {
      replaceState.call(window.history, attachNavIdx(window.history.state, hub.navIdx), '');
    } catch {
      /* ignore restricted history.replaceState */
    }
  }

  window.history.pushState = function (data, unused, url) {
    hub.beforePushOrReplace.forEach((fn) => fn());
    hub.lastAction = 'push';
    hub.navIdx += 1;
    const result = pushState.call(this, attachNavIdx(data, hub.navIdx), unused, url);
    notify();
    return result;
  };
  window.history.replaceState = function (data, unused, url) {
    hub.beforePushOrReplace.forEach((fn) => fn());
    hub.lastAction = 'replace';
    const currentIdx = readStateNavIdx(data) ?? readStateNavIdx(window.history.state) ?? hub.navIdx;
    hub.navIdx = Math.max(hub.navIdx, currentIdx);
    const result = replaceState.call(
      this,
      attachNavIdx(data, currentIdx, window.history.state),
      unused,
      url,
    );
    notify();
    return result;
  };
  window.addEventListener('popstate', () => {
    hub.beforePushOrReplace.forEach((fn) => fn());
    hub.lastAction = 'pop';
    const poppedIdx = readStateNavIdx(window.history.state);
    if (poppedIdx !== null) {
      hub.navIdx = Math.max(hub.navIdx, poppedIdx);
    }
    notify();
  });

  return hub;
}

/**
 * 订阅全局 history 变化，可选注册变更前钩子（如页面转场快照）。
 * @returns 取消订阅函数
 */
export function watchHistory(
  onChange: (action: HistoryAction) => void,
  onBeforeChange?: () => void,
): () => void {
  const hub = ensureHistoryHub();
  if (!hub) return () => undefined;
  if (onBeforeChange) hub.beforePushOrReplace.add(onBeforeChange);
  hub.afterChange.add(onChange);
  return () => {
    if (onBeforeChange) hub.beforePushOrReplace.delete(onBeforeChange);
    hub.afterChange.delete(onChange);
  };
}

/**
 * 读取浏览器当前完整路径（含 search 与 hash）；服务端返回 `'/'`。
 */
export function getCurrentFullPath(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}
