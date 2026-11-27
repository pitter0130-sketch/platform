'use client';

/**
 * H5 虚拟列表。
 * - data / sections / groups + renderItem
 * - 动态高度
 * - 下拉刷新 / 上拉加载
 * - 可配置多级吸顶（sections 嵌套深度 = 吸顶层数）
 */
import {
  defaultRangeExtractor,
  useVirtualizer,
  type Range,
  type Virtualizer,
} from '@tanstack/react-virtual';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';
import { collectAllHeaderIndexes, collectHeadersByLevel, flattenRows } from './flatten';
import { computeStickyLayers, estimateAt, resolveStickyMaxLevel } from './sticky';
import type {
  FlatRow,
  SectionHeaderInfo,
  VirtualListHandle,
  VirtualListProps,
  VirtualListTexts,
} from './types';
import { useLoadMore } from './useLoadMore';
import { usePullToRefresh } from './usePullToRefresh';
import styles from './VirtualList.module.css';

const DEFAULT_TEXTS: Required<VirtualListTexts> = {
  pullToRefresh: '下拉刷新',
  releaseToRefresh: '松开刷新',
  refreshing: '刷新中…',
  loadingMore: '加载中…',
  noMore: '没有更多了',
};

function joinClass(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

function PullIndicator({
  phase,
  pull,
  threshold,
  texts,
}: {
  phase: string;
  pull: number;
  threshold: number;
  texts: Required<VirtualListTexts>;
}) {
  const progress = Math.min(pull / threshold, 1);
  const label =
    phase === 'refreshing'
      ? texts.refreshing
      : phase === 'canRelease'
        ? texts.releaseToRefresh
        : texts.pullToRefresh;

  return (
    <div className={styles.pullSlot} style={{ height: Math.max(pull, 0) }} aria-hidden>
      <div
        className={styles.pullInner}
        style={{ opacity: Math.max(progress, phase === 'refreshing' ? 1 : 0.35) }}
      >
        {phase === 'refreshing' ? (
          <span className={joinClass(styles.spinner, styles.spinnerSpin)} />
        ) : (
          <span
            className={joinClass(styles.arrow, phase === 'canRelease' && styles.arrowRelease)}
          />
        )}
        <span>{label}</span>
      </div>
    </div>
  );
}

function FooterStatus({
  loadingMore,
  hasMore,
  show,
  texts,
}: {
  loadingMore: boolean;
  hasMore: boolean;
  show: boolean;
  texts: Required<VirtualListTexts>;
}) {
  if (!show) return null;
  if (loadingMore) {
    return (
      <div className={styles.footerStatus}>
        <span className={joinClass(styles.spinner, styles.spinnerSpin)} />
        <span>{texts.loadingMore}</span>
      </div>
    );
  }
  if (hasMore) return <div className={styles.footerStatus} aria-hidden />;
  return (
    <div className={styles.footerStatus}>
      <span>{texts.noMore}</span>
    </div>
  );
}

function renderHeaderNode<T>(
  row: Extract<FlatRow<T>, { kind: 'header' }>,
  renderSectionHeader: VirtualListProps<T>['renderSectionHeader'],
  renderGroupHeader: VirtualListProps<T>['renderGroupHeader'],
): ReactNode {
  const info: SectionHeaderInfo<T> = {
    section: row.section,
    level: row.level,
    path: row.path,
  };
  if (renderSectionHeader) return renderSectionHeader(info);
  if (renderGroupHeader && row.level === 0) {
    return renderGroupHeader(
      { key: row.section.key, title: row.section.title, items: row.section.items ?? [] },
      0,
    );
  }
  return <div className={styles.header}>{row.section.title}</div>;
}

function VirtualListImpl<T>(props: VirtualListProps<T>): ReactElement {
  const {
    data,
    sections,
    groups,
    renderItem,
    renderSectionHeader,
    renderGroupHeader,
    itemKey,
    stickyHeaders,
    estimateSize = 48,
    estimateHeaderSize = 36,
    overscan = 6,
    onRefresh,
    pullRefreshEnabled,
    onLoadMore,
    hasMore = false,
    loadMoreOffset = 80,
    loadMoreEnabled,
    header,
    footer,
    empty,
    className,
    style,
    scrollerClassName,
    contentClassName,
    texts: textsProp,
    listRef,
  } = props;

  const texts = { ...DEFAULT_TEXTS, ...textsProp };
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const stickyIndexSetRef = useRef<Set<number>>(new Set());
  const headerSizeCacheRef = useRef(new Map<number, number>());
  const rowsRef = useRef<FlatRow<T>[]>([]);
  const isScrollingRef = useRef(false);
  const scrollEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightLoadMoreRef = useRef(false);
  const virtualizerRef = useRef<Virtualizer<HTMLDivElement, Element> | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const hasTree = Boolean((sections && sections.length > 0) || (groups && groups.length > 0));
  const stickyMaxLevel = resolveStickyMaxLevel(stickyHeaders, hasTree);

  const rows = useMemo(
    () => flattenRows(data, sections, groups, itemKey),
    [data, sections, groups, itemKey],
  );
  rowsRef.current = rows;

  const headersByLevel = useMemo(() => collectHeadersByLevel(rows), [rows]);
  const allHeaderIndexes = useMemo(() => collectAllHeaderIndexes(rows), [rows]);

  const stickyLevelCount = useMemo(() => {
    if (stickyMaxLevel == null) return 0;
    let max = -1;
    for (const level of headersByLevel.keys()) {
      if (level < stickyMaxLevel) max = Math.max(max, level);
    }
    return max + 1;
  }, [headersByLevel, stickyMaxLevel]);

  // 数据重建时清掉头高缓存，避免错位
  useEffect(() => {
    headerSizeCacheRef.current.clear();
  }, [rows]);

  // 快滑期间标记 isScrolling，冻结表头重测，减轻吸顶抖动
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || stickyMaxLevel == null) return;

    const onScroll = () => {
      isScrollingRef.current = true;
      if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current);
      scrollEndTimerRef.current = setTimeout(() => {
        isScrollingRef.current = false;
      }, 120);
    };

    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', onScroll);
      if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current);
    };
  }, [stickyMaxLevel]);

  const pullEnabled = pullRefreshEnabled ?? Boolean(onRefresh);
  const moreEnabled = loadMoreEnabled ?? Boolean(onLoadMore);
  const itemCount = useMemo(() => rows.filter((row) => row.kind === 'item').length, [rows]);

  const { phase, pull, threshold } = usePullToRefresh({
    enabled: pullEnabled,
    scrollerRef,
    onRefresh,
  });

  const rangeExtractor = useCallback(
    (range: Range) => {
      const next = new Set(defaultRangeExtractor(range));
      for (const index of stickyIndexSetRef.current) next.add(index);
      for (const index of allHeaderIndexes) {
        if (index >= range.startIndex - 2 && index <= range.endIndex + 2) next.add(index);
      }
      return [...next].sort((a, b) => a - b);
    },
    [allHeaderIndexes],
  );

  const getEstimate = useCallback(
    (index: number) => {
      const row = rows[index];
      if (!row) return estimateSize;
      if (row.kind === 'header') {
        const cached = headerSizeCacheRef.current.get(index);
        if (cached) return cached;
        return estimateAt(estimateHeaderSize, row.level);
      }
      return estimateSize;
    },
    [estimateHeaderSize, estimateSize, rows],
  );

  const measureElement = useCallback((element: Element) => {
    const index = Number((element as HTMLElement).dataset.index);
    const row = rowsRef.current[index];
    const cache = headerSizeCacheRef.current;

    // 快滑中表头直接复用缓存高度，避免 measurement 跳动传导到吸顶位置
    if (row?.kind === 'header' && isScrollingRef.current) {
      const cached = cache.get(index);
      if (cached != null) return cached;
    }

    const height = element.getBoundingClientRect().height;
    if (row?.kind === 'header' && height > 0) {
      const prev = cache.get(index);
      // 小于 1px 的抖动不写入，减少连锁重排
      if (prev == null || Math.abs(prev - height) >= 1) {
        cache.set(index, height);
      }
      return cache.get(index) ?? height;
    }
    return height;
  }, []);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollerRef.current,
    estimateSize: getEstimate,
    overscan,
    rangeExtractor: stickyMaxLevel != null ? rangeExtractor : undefined,
    measureElement:
      typeof window !== 'undefined' && typeof window.ResizeObserver !== 'undefined'
        ? measureElement
        : undefined,
  });
  virtualizerRef.current = virtualizer;

  const virtualItems = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();
  const scrollOffset = virtualizer.scrollOffset ?? 0;
  const viewportSize = virtualizer.scrollRect?.height ?? 0;

  const stickyLayers = useMemo(() => {
    const layers = computeStickyLayers(
      stickyMaxLevel,
      headersByLevel,
      rows as FlatRow<unknown>[],
      scrollOffset,
      virtualizer,
      estimateHeaderSize,
      headerSizeCacheRef.current,
    );
    stickyIndexSetRef.current = new Set(layers.map((layer) => layer.index));
    return layers;
  }, [estimateHeaderSize, headersByLevel, rows, scrollOffset, stickyMaxLevel, virtualizer]);

  const stickyByLevel = useMemo(() => {
    const map = new Map<number, (typeof stickyLayers)[number]>();
    for (const layer of stickyLayers) map.set(layer.level, layer);
    return map;
  }, [stickyLayers]);

  const stickyStackHeight = useMemo(() => {
    let sum = 0;
    for (const layer of stickyLayers) sum += layer.size;
    return sum;
  }, [stickyLayers]);

  const stickyIndexSet = stickyIndexSetRef.current;

  const handleLoadMore = useCallback(async () => {
    if (!onLoadMore || inFlightLoadMoreRef.current) return;
    inFlightLoadMoreRef.current = true;
    setLoadingMore(true);
    try {
      await onLoadMore();
    } finally {
      inFlightLoadMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [onLoadMore]);

  useLoadMore({
    enabled: moreEnabled && phase !== 'refreshing',
    hasMore,
    offset: loadMoreOffset,
    scrollOffset,
    scrollSize: totalSize,
    viewportSize,
    onLoadMore: moreEnabled ? handleLoadMore : undefined,
  });

  useImperativeHandle(
    listRef,
    (): VirtualListHandle => ({
      scrollToIndex: (index, options) => {
        const rowIndex = rows.findIndex((row) => row.kind === 'item' && row.index === index);
        if (rowIndex < 0) return;
        virtualizerRef.current?.scrollToIndex(rowIndex, {
          align: options?.align ?? 'start',
          behavior: options?.behavior,
        });
      },
      scrollToOffset: (offset, options) => {
        virtualizerRef.current?.scrollToOffset(offset, { behavior: options?.behavior });
      },
      scrollToTop: (options) => {
        virtualizerRef.current?.scrollToOffset(0, { behavior: options?.behavior ?? 'smooth' });
      },
      getScrollElement: () => scrollerRef.current,
    }),
    [rows],
  );

  const contentStyle: CSSProperties = {
    height: totalSize,
    transform: pull > 0 ? `translate3d(0, ${pull}px, 0)` : undefined,
    transition:
      phase === 'idle' || phase === 'refreshing'
        ? 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)'
        : undefined,
  };

  const isEmpty = itemCount === 0;

  return (
    <div className={joinClass(styles.root, className)} style={style}>
      {pullEnabled ? (
        <PullIndicator phase={phase} pull={pull} threshold={threshold} texts={texts} />
      ) : null}

      <div ref={scrollerRef} className={joinClass(styles.scroller, scrollerClassName)}>
        {header}

        {/* 按 level 固定槽位；外层不透明裁剪，避免二级头/item 上滑透出 */}
        {stickyLevelCount > 0 ? (
          <div className={styles.stickySlot}>
            <div
              className={styles.stickyStack}
              style={{
                height: stickyStackHeight > 0 ? stickyStackHeight : undefined,
                transform: pull > 0 ? `translate3d(0, ${pull}px, 0)` : undefined,
                // 无吸顶层时收起，避免空遮罩挡点击
                opacity: stickyStackHeight > 0 ? 1 : 0,
              }}
            >
              {Array.from({ length: stickyLevelCount }, (_, level) => {
                const layer = stickyByLevel.get(level);
                const row = layer ? rows[layer.index] : null;
                const active = Boolean(layer && row && row.kind === 'header');
                return (
                  <div
                    key={`sticky-level-${level}`}
                    className={styles.stickyBar}
                    data-sticky-level={level}
                    style={{
                      // 固定槽位高度，避免内容矮一截时透出底下 item
                      height: layer?.size,
                      transform: `translate3d(0, ${layer?.translateY ?? 0}px, 0)`,
                      // 浅层压在深层上：二级被顶走时从一级底下滑出裁剪区
                      zIndex: 100 - level,
                      opacity: active ? 1 : 0,
                      pointerEvents: active ? 'auto' : 'none',
                    }}
                  >
                    {active && row && row.kind === 'header'
                      ? renderHeaderNode(row, renderSectionHeader, renderGroupHeader)
                      : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {isEmpty ? (
          <div className={styles.empty}>{empty ?? '暂无数据'}</div>
        ) : (
          <div className={joinClass(styles.content, contentClassName)} style={contentStyle}>
            {virtualItems.map((virtualRow) => {
              const row = rows[virtualRow.index];
              if (!row) return null;

              const hiddenBySticky = row.kind === 'header' && stickyIndexSet.has(virtualRow.index);

              const rowStyle: CSSProperties = {
                position: 'absolute',
                transform: `translateY(${virtualRow.start}px)`,
                // opacity 比 visibility 少一次可能的合成层闪烁
                opacity: hiddenBySticky ? 0 : 1,
              };

              return (
                <div
                  key={row.key}
                  data-index={virtualRow.index}
                  ref={virtualizer.measureElement}
                  className={styles.row}
                  style={rowStyle}
                >
                  {row.kind === 'header'
                    ? renderHeaderNode(row, renderSectionHeader, renderGroupHeader)
                    : renderItem(row.item, {
                        index: row.index,
                        path: row.path,
                        level: row.level,
                      })}
                </div>
              );
            })}
          </div>
        )}

        <FooterStatus
          show={moreEnabled && !isEmpty}
          loadingMore={loadingMore}
          hasMore={hasMore}
          texts={texts}
        />
        {footer}
      </div>
    </div>
  );
}

/** const 泛型签名，避免 JSX 下 `function` 泛型组件 props 被推成 IntrinsicAttributes 丢字段。 */
export const VirtualList = VirtualListImpl as <T>(props: VirtualListProps<T>) => ReactElement;
