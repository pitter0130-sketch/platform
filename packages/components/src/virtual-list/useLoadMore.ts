import { useEffect, useRef } from 'react';

type Options = {
  enabled: boolean;
  hasMore: boolean;
  offset: number;
  scrollOffset: number;
  scrollSize: number;
  viewportSize: number;
  onLoadMore?: (() => void | Promise<void>) | undefined;
};

/**
 * 接近底部时触发加载更多。
 * 用 inFlight 挡住重复触发；hasMore 变回 true 且再次靠近底部才会再发。
 */
export function useLoadMore({
  enabled,
  hasMore,
  offset,
  scrollOffset,
  scrollSize,
  viewportSize,
  onLoadMore,
}: Options) {
  const inFlightRef = useRef(false);
  const onLoadMoreRef = useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  useEffect(() => {
    if (!enabled || !hasMore || !onLoadMoreRef.current) return;
    if (viewportSize <= 0 || scrollSize <= 0) return;

    const distanceToBottom = scrollSize - (scrollOffset + viewportSize);
    if (distanceToBottom > offset) return;
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    Promise.resolve(onLoadMoreRef.current())
      .catch(() => undefined)
      .finally(() => {
        inFlightRef.current = false;
      });
  }, [enabled, hasMore, offset, scrollOffset, scrollSize, viewportSize]);

  // 数据变少（例如下拉刷新重置）时允许立刻再触发。
  useEffect(() => {
    if (!hasMore) inFlightRef.current = false;
  }, [hasMore]);
}
