'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';

/** 请求分页参数。页码从 1 开始（通用方案）。 */
export type VirtualListPageParams = {
  page: number;
  pageSize: number;
};

/**
 * fetcher 约定返回值。
 * - `list`：本页数据
 * - `total`：可选，总条数，用来算 hasMore
 * - `hasMore`：可选，后端直接告知是否还有下一页（优先于 total）
 */
export type VirtualListPageResult<T> = {
  list: T[];
  total?: number;
  hasMore?: boolean;
};

export type UseVirtualListPaginationOptions<T> = {
  /**
   * 拉一页。分页时会带上当前 `page` / `pageSize`；
   * 一次拉全量时固定 `page=1`，可自行忽略 pageSize。
   */
  fetcher: (params: VirtualListPageParams) => Promise<VirtualListPageResult<T>>;
  /** 每页条数。默认 20。 */
  pageSize?: number;
  /** 起始页。默认 1。下拉刷新也会回到这一页。 */
  initialPage?: number;
  /**
   * 是否分页。
   * - true（默认）：上拉 page+1；下拉刷新重置为 initialPage 并替换列表
   * - false：一次取全量，hasMore 恒 false，刷新只重拉
   */
  paged?: boolean;
  /** 挂载后自动拉第一页。默认 true。 */
  autoLoad?: boolean;
};

export type UseVirtualListPaginationResult<T> = {
  data: T[];
  /** 当前已加载到的页码（刷新后回到 initialPage）。 */
  page: number;
  pageSize: number;
  hasMore: boolean;
  /** 首屏 / 刷新中 */
  loading: boolean;
  /** 上拉加载中 */
  loadingMore: boolean;
  error: Error | null;
  /** 给 VirtualList 的 onRefresh：重置页码 → 拉第 1 页 → 替换 data */
  onRefresh: () => Promise<void>;
  /** 给 VirtualList 的 onLoadMore：page+1 → 追加 data */
  onLoadMore: () => Promise<void>;
  /** 手动重载（等同刷新，不依赖下拉手势） */
  reload: () => Promise<void>;
  setData: Dispatch<SetStateAction<T[]>>;
};

/** 通用 hasMore：显式字段 > total > 本页是否满页。 */
export function resolveHasMore<T>(
  result: VirtualListPageResult<T>,
  page: number,
  pageSize: number,
  paged: boolean,
): boolean {
  if (!paged) return false;
  if (typeof result.hasMore === 'boolean') return result.hasMore;
  if (typeof result.total === 'number') return page * pageSize < result.total;
  return result.list.length >= pageSize;
}

/**
 * 虚拟列表通用分页状态。
 *
 * 约定：
 * 1. 页码从 1 起
 * 2. 下拉刷新：page = initialPage，用第 1 页结果**替换**列表
 * 3. 上拉加载：page = page + 1，**追加**列表；把新 page/pageSize 传给 fetcher 打后端
 * 4. 非分页：只拉一次（或刷新重拉），不上拉
 */
export function useVirtualListPagination<T>(
  options: UseVirtualListPaginationOptions<T>,
): UseVirtualListPaginationResult<T> {
  const { fetcher, pageSize = 20, initialPage = 1, paged = true, autoLoad = true } = options;

  const [data, setData] = useState<T[]>([]);
  const [page, setPage] = useState(initialPage);
  const [hasMore, setHasMore] = useState(paged);
  const [loading, setLoading] = useState(Boolean(autoLoad));
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const pageRef = useRef(page);
  pageRef.current = page;
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchPage = useCallback(
    async (targetPage: number, mode: 'replace' | 'append') => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;

      if (mode === 'replace') setLoading(true);
      else setLoadingMore(true);
      setError(null);

      try {
        const result = await fetcherRef.current({ page: targetPage, pageSize });
        if (!mountedRef.current) return;

        const nextHasMore = resolveHasMore(result, targetPage, pageSize, paged);
        setData((prev) => (mode === 'replace' ? result.list : [...prev, ...result.list]));
        setPage(targetPage);
        setHasMore(nextHasMore);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err instanceof Error ? err : new Error(String(err)));
        // 追加失败不回退 page，允许再次触底重试
        throw err;
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [pageSize, paged],
  );

  const onRefresh = useCallback(async () => {
    // 通用方案：刷新永远回到起始页，整表替换
    await fetchPage(initialPage, 'replace');
  }, [fetchPage, initialPage]);

  const onLoadMore = useCallback(async () => {
    if (!paged || !hasMore || inFlightRef.current) return;
    await fetchPage(pageRef.current + 1, 'append');
  }, [fetchPage, hasMore, paged]);

  const reload = onRefresh;

  useEffect(() => {
    if (!autoLoad) return;
    void fetchPage(initialPage, 'replace').catch(() => undefined);
    // 只在挂载时拉首屏；fetcher 变更请调 reload
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    data,
    page,
    pageSize,
    hasMore,
    loading,
    loadingMore,
    error,
    onRefresh,
    onLoadMore,
    reload,
    setData,
  };
}
