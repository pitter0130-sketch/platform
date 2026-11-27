import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

export type PullPhase = 'idle' | 'pulling' | 'canRelease' | 'refreshing';

type Options = {
  enabled: boolean;
  scrollerRef: RefObject<HTMLDivElement | null>;
  onRefresh?: (() => void | Promise<void>) | undefined;
  /** 触发刷新的下拉阈值，单位 px。 */
  threshold?: number;
  /** 最大橡皮筋位移。 */
  maxPull?: number;
};

const DEFAULT_THRESHOLD = 64;
const DEFAULT_MAX_PULL = 120;

/** 阻尼：越拉越沉，接近原生 App 手感。 */
function damp(dy: number, maxPull: number) {
  if (dy <= 0) return 0;
  const ratio = Math.min(dy / (maxPull * 2.2), 1);
  return Math.round(maxPull * (1 - Math.pow(1 - ratio, 2.4)));
}

/**
 * 顶部下拉刷新。仅在 scrollTop≈0 时接管纵向手势，
 * 松手过阈值后锁住指示器并 await onRefresh。
 * 使用非 passive 原生监听，才能在下拉时挡住浏览器橡皮筋。
 */
export function usePullToRefresh({
  enabled,
  scrollerRef,
  onRefresh,
  threshold = DEFAULT_THRESHOLD,
  maxPull = DEFAULT_MAX_PULL,
}: Options) {
  const [phase, setPhase] = useState<PullPhase>('idle');
  const [pull, setPull] = useState(0);

  const phaseRef = useRef<PullPhase>('idle');
  const pullRef = useRef(0);
  const startYRef = useRef(0);
  const trackingRef = useRef(false);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const setPullSafe = useCallback((value: number) => {
    pullRef.current = value;
    setPull(value);
  }, []);

  const setPhaseSafe = useCallback((next: PullPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const finishRefresh = useCallback(() => {
    refreshingRef.current = false;
    setPhaseSafe('idle');
    setPullSafe(0);
  }, [setPhaseSafe, setPullSafe]);

  const runRefresh = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setPhaseSafe('refreshing');
    setPullSafe(threshold);
    try {
      await onRefreshRef.current?.();
    } finally {
      finishRefresh();
    }
  }, [finishRefresh, setPhaseSafe, setPullSafe, threshold]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !enabled || !onRefresh) return;

    const onTouchStart = (event: TouchEvent) => {
      if (refreshingRef.current) return;
      if (scroller.scrollTop > 1) {
        trackingRef.current = false;
        return;
      }
      trackingRef.current = true;
      startYRef.current = event.touches[0]?.clientY ?? 0;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!trackingRef.current || refreshingRef.current) return;

      const clientY = event.touches[0]?.clientY ?? 0;
      const dy = clientY - startYRef.current;

      if (dy <= 0 || scroller.scrollTop > 1) {
        if (pullRef.current !== 0) {
          setPullSafe(0);
          setPhaseSafe('idle');
        }
        trackingRef.current = scroller.scrollTop <= 1 && dy > 0;
        return;
      }

      if (event.cancelable) event.preventDefault();
      if (scroller.scrollTop !== 0) scroller.scrollTop = 0;

      const next = damp(dy, maxPull);
      setPullSafe(next);
      setPhaseSafe(next >= threshold ? 'canRelease' : 'pulling');
    };

    const onTouchEnd = () => {
      if (!trackingRef.current) return;
      trackingRef.current = false;
      if (refreshingRef.current) return;

      if (pullRef.current >= threshold) {
        void runRefresh();
        return;
      }
      setPhaseSafe('idle');
      setPullSafe(0);
    };

    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('touchend', onTouchEnd);
    scroller.addEventListener('touchcancel', onTouchEnd);

    return () => {
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('touchend', onTouchEnd);
      scroller.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [enabled, maxPull, onRefresh, runRefresh, scrollerRef, setPhaseSafe, setPullSafe, threshold]);

  useEffect(
    () => () => {
      refreshingRef.current = false;
    },
    [],
  );

  return {
    phase,
    pull,
    threshold,
  };
}
