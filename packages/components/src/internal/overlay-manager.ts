/**
 * 跨应用共享的浮层协调器（挂载在 `globalThis[Symbol.for('micro-ky.overlayManager')]`）：
 * 1. 统一维护 `body.style.overflow` 滚动锁计数，避免主/子应用或 Modal/Popup 相互覆盖；
 * 2. 提供单调递增的基础 `z-index`，保证后打开的浮层稳定叠在先打开的浮层之上。
 */

const OVERLAY_MANAGER_KEY = Symbol.for('micro-ky.overlayManager');
const BASE_Z_INDEX = 1000;

interface OverlayManagerState {
  scrollLockCount: number;
  prevBodyOverflow: string;
  zIndex: number;
}

function getOverlayManager(): OverlayManagerState {
  const host = globalThis as unknown as Record<symbol, OverlayManagerState | undefined>;
  let state = host[OVERLAY_MANAGER_KEY];
  if (!state) {
    state = {
      scrollLockCount: 0,
      prevBodyOverflow: '',
      zIndex: BASE_Z_INDEX,
    };
    host[OVERLAY_MANAGER_KEY] = state;
  }
  return state;
}

/**
 * 申请锁定 `document.body` 滚动，返回幂等的释放函数。
 */
export function acquireScrollLock(): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const manager = getOverlayManager();
  if (manager.scrollLockCount === 0) {
    manager.prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  manager.scrollLockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    manager.scrollLockCount = Math.max(0, manager.scrollLockCount - 1);
    if (manager.scrollLockCount === 0) {
      document.body.style.overflow = manager.prevBodyOverflow;
      manager.zIndex = BASE_Z_INDEX;
    }
  };
}

/**
 * 分配下一个递增的浮层 `z-index`。
 */
export function nextOverlayZIndex(): number {
  const manager = getOverlayManager();
  manager.zIndex += 1;
  return manager.zIndex;
}
