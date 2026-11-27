import type { CSSProperties, ReactNode, Ref } from 'react';

/**
 * 可嵌套分区。用于多级吸顶，例如：
 * 日期(level0) → 联赛(level1) → 玩法(level2) → items
 */
export type VirtualListSection<T> = {
  key: string;
  /** 默认头内容；也可交给 renderSectionHeader */
  title?: ReactNode;
  /** 本层叶子数据 */
  items?: T[];
  /** 更深层分区 */
  children?: VirtualListSection<T>[];
};

/**
 * 一级分组（兼容旧用法）。等价于只有一层的 `sections`。
 * @deprecated 新场景请用 `sections` 做多级吸顶
 */
export type VirtualListGroup<T> = {
  key: string;
  title?: ReactNode;
  items: T[];
};

/** 扁平行：分区头或数据项。 */
export type FlatRow<T> =
  | {
      kind: 'header';
      key: string;
      /** 吸顶层级，0 最顶 */
      level: number;
      section: VirtualListSection<T>;
      /** 祖先 section key，根到当前 */
      path: string[];
    }
  | {
      kind: 'item';
      key: string | number;
      /** 跨全表的 item 下标 */
      index: number;
      item: T;
      /** 所在最深层 section 的 path */
      path?: string[];
      level?: number;
    };

export type SectionHeaderInfo<T> = {
  section: VirtualListSection<T>;
  level: number;
  path: string[];
};

export type ItemRenderInfo = {
  index: number;
  path?: string[];
  level?: number;
};

export type VirtualListTexts = {
  pullToRefresh?: string;
  releaseToRefresh?: string;
  refreshing?: string;
  loadingMore?: string;
  noMore?: string;
};

/** 头高预估：单值或按吸顶 level 的数组。 */
export type VirtualListHeaderSizeEstimate = number | number[];

export type VirtualListHandle = {
  scrollToIndex: (
    index: number,
    options?: { align?: 'start' | 'center' | 'end' | 'auto'; behavior?: ScrollBehavior },
  ) => void;
  scrollToOffset: (offset: number, options?: { behavior?: ScrollBehavior }) => void;
  scrollToTop: (options?: { behavior?: ScrollBehavior }) => void;
  getScrollElement: () => HTMLDivElement | null;
};

export type VirtualListProps<T> = {
  /**
   * 扁平数据。与 `sections` / `groups` 三选一；优先级 sections > groups > data。
   */
  data?: T[];
  /**
   * 可嵌套分区（推荐）。深度即吸顶层数，可适配日期/联赛/玩法等场景。
   */
  sections?: VirtualListSection<T>[];
  /**
   * 一级分组。内部会转成 `sections`。
   * @deprecated 请改用 `sections`
   */
  groups?: VirtualListGroup<T>[];

  renderItem: (item: T, info: ItemRenderInfo) => ReactNode;
  /** 多级分区头；不传则渲染 section.title */
  renderSectionHeader?: (info: SectionHeaderInfo<T>) => ReactNode;
  /**
   * 兼容旧一级头渲染。仅当走 `groups` 且未传 renderSectionHeader 时使用。
   * @deprecated 请用 renderSectionHeader
   */
  renderGroupHeader?: (group: VirtualListGroup<T>, groupIndex: number) => ReactNode;

  /** 稳定 key，必须唯一。 */
  itemKey: (item: T, index: number) => string | number;

  /**
   * 是否启用吸顶。有 sections/groups 时默认 true。
   * 也可传 number：最多吸顶前 N 层（0 起算的 level < N）。
   */
  stickyHeaders?: boolean | number;

  /** 未测到真实高度前的预估行高。 */
  estimateSize?: number;
  /**
   * 未测到真实高度前的预估头高。
   * - `number`：所有 level 共用
   * - `number[]`：按下标按 level 取值（多级吸顶）
   */
  estimateHeaderSize?: VirtualListHeaderSizeEstimate;
  overscan?: number;

  onRefresh?: () => void | Promise<void>;
  pullRefreshEnabled?: boolean;

  onLoadMore?: () => void | Promise<void>;
  hasMore?: boolean;
  loadMoreOffset?: number;
  loadMoreEnabled?: boolean;

  header?: ReactNode;
  footer?: ReactNode;
  empty?: ReactNode;

  className?: string;
  style?: CSSProperties;
  scrollerClassName?: string;
  contentClassName?: string;

  texts?: VirtualListTexts;
  listRef?: Ref<VirtualListHandle>;
};
