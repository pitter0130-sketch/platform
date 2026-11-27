'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import styles from './FloatItem.module.css';

export interface FloatItemProps {
  /** 悬浮内容 */
  children: ReactNode;
  /** 是否允许拖动，默认 `true` */
  draggable?: boolean;
  /** 距视口底部初始偏移（如 `80` 或 `'80px'`） */
  bottom?: number | string;
  /** 距视口右侧初始偏移（如 `12` 或 `'12px'`） */
  right?: number | string;
  /** 拖动时顶部预留高度（或返回像素值的函数），用于避开顶部吸顶栏 */
  topInset?: number | (() => number);
  /** 拖动时底部预留高度（或返回像素值的函数），用于避开底部导航栏 */
  bottomInset?: number | (() => number);
  /** 外层定位容器附加类名 */
  className?: string;
  /** 外层定位容器内联样式 */
  style?: CSSProperties;
  /** 内容包裹层附加类名 */
  contentClassName?: string;
  /** 内容包裹层内联样式 */
  contentStyle?: CSSProperties;
}

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

function resolveOffset(value: number | string | undefined): string | undefined {
  if (value === undefined) return undefined;
  return typeof value === 'number' ? `${value}px` : value;
}

function resolveInset(inset: number | (() => number) | undefined): number {
  if (typeof inset === 'function') return inset();
  return inset ?? 0;
}

/**
 * 可拖动悬浮容器：固定定位、支持触摸拖动并限制在视口安全区域内，外观与业务交互由 `children` 决定。
 */
export function FloatItem({
  children,
  draggable = true,
  bottom,
  right,
  topInset,
  bottomInset,
  className,
  style,
  contentClassName,
  contentStyle,
}: FloatItemProps) {
  const node = useRef<HTMLDivElement>(null);
  const topInsetRef = useRef(topInset);
  const bottomInsetRef = useRef(bottomInset);
  topInsetRef.current = topInset;
  bottomInsetRef.current = bottomInset;

  const drag = useRef({
    ox: 0,
    oy: 0,
    x: 0,
    y: 0,
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    tx: 0,
    ty: 0,
  });
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const current = node.current;
    if (!current || !draggable) return;

    const measure = () => {
      const box = current.getBoundingClientRect();
      const topGap = resolveInset(topInsetRef.current);
      const bottomGap = resolveInset(bottomInsetRef.current);
      drag.current.minX = -box.left;
      drag.current.maxX = document.body.clientWidth - box.width - box.left;
      drag.current.minY = -(box.top - topGap + (window.innerHeight - document.body.clientHeight));
      drag.current.maxY = document.body.clientHeight - bottomGap - box.height - box.top;
    };

    const onStart = (event: TouchEvent) => {
      measure();
      drag.current.tx = event.changedTouches[0]?.clientX ?? 0;
      drag.current.ty = event.changedTouches[0]?.clientY ?? 0;
    };

    const onMove = (event: TouchEvent) => {
      const point = event.changedTouches[0];
      if (!point) return;
      const state = drag.current;
      const nextX = state.ox + point.clientX - state.tx;
      const nextY = state.oy + point.clientY - state.ty;
      state.x = Math.min(state.maxX, Math.max(state.minX, nextX));
      state.y = Math.min(state.maxY, Math.max(state.minY, nextY));
      setOffset({ x: state.x, y: state.y });
      event.preventDefault();
    };

    const onEnd = () => {
      drag.current.ox = drag.current.x;
      drag.current.oy = drag.current.y;
    };

    current.addEventListener('touchstart', onStart);
    current.addEventListener('touchmove', onMove, { passive: false });
    current.addEventListener('touchend', onEnd);
    current.addEventListener('touchcancel', onEnd);
    return () => {
      current.removeEventListener('touchstart', onStart);
      current.removeEventListener('touchmove', onMove);
      current.removeEventListener('touchend', onEnd);
      current.removeEventListener('touchcancel', onEnd);
    };
  }, [draggable]);

  const resolvedBottom = resolveOffset(bottom);
  const resolvedRight = resolveOffset(right);

  return (
    <div
      ref={node}
      className={join(styles.item, className)}
      style={{
        ...(resolvedBottom !== undefined ? { bottom: resolvedBottom } : {}),
        ...(resolvedRight !== undefined ? { right: resolvedRight } : {}),
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        ...style,
      }}
    >
      <div className={join(styles.content, contentClassName)} style={contentStyle}>
        {children}
      </div>
    </div>
  );
}
