'use client';

import { useEffect, useRef, type CSSProperties, type Key, type ReactNode } from 'react';
import styles from './TabBar.module.css';

export interface TabBarRenderContext {
  /** 当前项索引 */
  index: number;
  /** 是否为当前选中项 */
  active: boolean;
}

export interface TabBarProps<T = unknown> {
  /** Tab 数据列表 */
  items: readonly T[];
  /** 外部自定义渲染每个 item（样式由外部控制） */
  renderItem: (item: T, context: TabBarRenderContext) => ReactNode;
  /** 是否开启横向滚动，默认 `false` */
  scrollable?: boolean;
  /** 当前选中项索引（优先级高于 `activeKey`） */
  activeIndex?: number;
  /** 当前选中项 key */
  activeKey?: Key;
  /** 自定义提取每一项的 key；未传时优先读取 `item.key`，否则使用 `index` */
  getItemKey?: (item: T, index: number) => Key;
  /** 自定义判断某一项是否处于选中态（优先级最高） */
  isActive?: (item: T, index: number) => boolean;
  /** 点击某一项时的回调 */
  onChange?: (item: T, index: number) => void;
  /** 外层容器附加类名（宽度由外层容器控制） */
  className?: string;
  /** 外层容器内联样式 */
  style?: CSSProperties;
  /** 每个 item 包裹层的附加类名 */
  itemClassName?: string | ((item: T, context: TabBarRenderContext) => string | undefined);
  /** 选中态 item 包裹层的附加类名 */
  activeItemClassName?: string;
  /** 每个 item 包裹层的内联样式 */
  itemStyle?: CSSProperties;
  /** 选中态 item 包裹层的内联样式 */
  activeItemStyle?: CSSProperties;
  /** 根节点 id */
  id?: string;
}

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

function defaultGetKey(item: unknown, index: number): Key {
  if (item && typeof item === 'object' && 'key' in item) {
    const k = (item as { key?: unknown }).key;
    if (typeof k === 'string' || typeof k === 'number') return k;
  }
  return index;
}

function resolveItemActive<T>(
  item: T,
  index: number,
  key: Key,
  options: Pick<TabBarProps<T>, 'isActive' | 'activeIndex' | 'activeKey'>,
): boolean {
  if (options.isActive) return options.isActive(item, index);
  if (options.activeIndex !== undefined) return options.activeIndex === index;
  if (options.activeKey !== undefined) return options.activeKey === key;
  if (item && typeof item === 'object' && 'active' in item) {
    return Boolean((item as { active?: unknown }).active);
  }
  return false;
}

/**
 * 通用 TabBar 容器：宽度由外层决定、支持滚动开关、item 由外部传入渲染与样式；
 * 开启滚动时自动将当前选中 item 平滑居中到可视区域。
 */
export function TabBar<T = unknown>({
  items,
  renderItem,
  scrollable = false,
  activeIndex,
  activeKey,
  getItemKey,
  isActive,
  onChange,
  className,
  style,
  itemClassName,
  activeItemClassName,
  itemStyle,
  activeItemStyle,
  id,
}: TabBarProps<T>) {
  const containerRef = useRef<HTMLElement>(null);
  const itemRefs = useRef(new Map<number, HTMLDivElement>());
  const hasMountedRef = useRef(false);

  const resolvedKeys = items.map((item, index) =>
    getItemKey ? getItemKey(item, index) : defaultGetKey(item, index),
  );
  const activeStates = items.map((item, index) =>
    resolveItemActive(item, index, resolvedKeys[index], {
      isActive,
      activeIndex,
      activeKey,
    }),
  );
  const resolvedActiveIndex = activeStates.findIndex(Boolean);

  useEffect(() => {
    if (!scrollable) {
      hasMountedRef.current = true;
      return;
    }
    const container = containerRef.current;
    if (!container || resolvedActiveIndex < 0) {
      hasMountedRef.current = true;
      return;
    }
    const activeEl = itemRefs.current.get(resolvedActiveIndex);
    if (!activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    const targetLeft =
      container.scrollLeft +
      (itemRect.left - containerRect.left) -
      (container.clientWidth - itemRect.width) / 2;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    const clampedLeft = Math.max(0, Math.min(maxScroll, targetLeft));
    const behavior: ScrollBehavior = hasMountedRef.current ? 'smooth' : 'auto';

    if (typeof container.scrollTo === 'function') {
      container.scrollTo({ left: clampedLeft, behavior });
    } else {
      container.scrollLeft = clampedLeft;
    }

    hasMountedRef.current = true;
  }, [scrollable, resolvedActiveIndex, items.length]);

  return (
    <nav
      ref={containerRef}
      id={id}
      className={join(styles.tabbar, scrollable && styles.scrollable, className)}
      style={style}
    >
      {items.map((item, index) => {
        const key = resolvedKeys[index];
        const active = activeStates[index];
        const context: TabBarRenderContext = { index, active };
        const customClass =
          typeof itemClassName === 'function' ? itemClassName(item, context) : itemClassName;

        return (
          <div
            key={key}
            ref={(el) => {
              if (el) {
                itemRefs.current.set(index, el);
              } else {
                itemRefs.current.delete(index);
              }
            }}
            className={join(
              styles.item,
              scrollable && styles.itemScrollable,
              customClass,
              active && activeItemClassName,
            )}
            style={active ? { ...itemStyle, ...activeItemStyle } : itemStyle}
            onClick={onChange ? () => onChange(item, index) : undefined}
          >
            {renderItem(item, context)}
          </div>
        );
      })}
    </nav>
  );
}
