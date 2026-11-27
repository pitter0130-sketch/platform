'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import styles from './Marquee.module.css';

export type MarqueeDirection = 'left' | 'right' | 'up' | 'down';

export interface MarqueeProps<T = ReactNode> {
  /** 外部传入的数据列表（配合 `renderItem` 使用，或直接传 `ReactNode` 数组） */
  items?: readonly T[];
  /** 自定义渲染每条数据 */
  renderItem?: (item: T, index: number) => ReactNode;
  /** 直接传入滚动内容（未传 `items` 时使用） */
  children?: ReactNode;
  /** 滚动速度（每秒像素 px/s），默认 `30` */
  speed?: number;
  /** 开始滚动前的等待时间（毫秒），默认 `1000` */
  delay?: number;
  /** 滚动方向：`left` / `right` / `up` / `down`，默认 `'left'` */
  direction?: MarqueeDirection;
  /** 是否暂停滚动，默认 `false` */
  paused?: boolean;
  /** 鼠标悬停时是否暂停，默认 `false` */
  pauseOnHover?: boolean;
  /** 触摸按住时是否暂停，默认 `false` */
  pauseOnTouch?: boolean;
  /** 外层容器附加类名 */
  className?: string;
  /** 外层容器内联样式 */
  style?: CSSProperties;
}

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

function readCurrentOffset(el: HTMLElement, vertical: boolean): number {
  const raw = window.getComputedStyle(el).transform;
  if (!raw || raw === 'none') return 0;
  try {
    const matrix = new DOMMatrixReadOnly(raw);
    return vertical ? matrix.m42 : matrix.m41;
  } catch {
    return 0;
  }
}

/**
 * 原生 App 风格跑马灯：支持外部数据传入、可配置速度/方向、支持受控暂停与悬停/触摸暂停。
 */
export function Marquee<T = ReactNode>({
  items,
  renderItem,
  children,
  speed = 30,
  delay = 1000,
  direction = 'left',
  paused = false,
  pauseOnHover = false,
  pauseOnTouch = false,
  className,
  style,
}: MarqueeProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [touched, setTouched] = useState(false);
  const isPaused = paused || (pauseOnHover && hovered) || (pauseOnTouch && touched);
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;

  const vertical = direction === 'up' || direction === 'down';

  useEffect(() => {
    const container = containerRef.current;
    const text = textRef.current;
    if (!container || !text) return;

    const safeSpeed = Math.max(1, speed);
    let delayLocked = true;
    let animating = false;
    let token = 0;

    const getBounds = () => {
      const containerSize = vertical ? container.offsetHeight : container.offsetWidth;
      const contentSize = vertical ? text.offsetHeight : text.offsetWidth;
      return { containerSize, contentSize };
    };

    const setTranslate = (offset: number) => {
      text.style.transform = vertical
        ? `translate3d(0, ${offset}px, 0)`
        : `translate3d(${offset}px, 0, 0)`;
    };

    const targetOffset = (containerSize: number, contentSize: number) => {
      if (direction === 'left' || direction === 'up') return -contentSize;
      return containerSize;
    };

    const resetStartOffset = (containerSize: number, contentSize: number) => {
      if (direction === 'left' || direction === 'up') return containerSize;
      return -contentSize;
    };

    const start = (fromOffset?: number) => {
      if (delayLocked || pausedRef.current) return;
      const { containerSize, contentSize } = getBounds();
      if (containerSize >= contentSize) {
        animating = false;
        text.style.transitionProperty = 'none';
        text.style.removeProperty('transition-duration');
        text.style.removeProperty('transform');
        return;
      }
      if (animating) return;

      const initial = fromOffset === undefined && !text.style.transform;
      const startPos =
        fromOffset !== undefined
          ? fromOffset
          : initial
            ? 0
            : resetStartOffset(containerSize, contentSize);
      const endPos = targetOffset(containerSize, contentSize);
      const distance = Math.abs(endPos - startPos);
      if (distance <= 0) return;

      const current = ++token;
      text.style.transitionProperty = 'none';
      setTranslate(startPos);
      const seconds = Math.max(0.2, distance / safeSpeed);
      void text.offsetWidth;
      animating = true;
      text.style.transitionProperty = 'transform';
      text.style.transitionDuration = `${seconds}s`;
      setTranslate(endPos);
      text.dataset.marquee = String(current);
    };

    const pauseInPlace = () => {
      if (!animating) return;
      const currentPos = readCurrentOffset(text, vertical);
      animating = false;
      token += 1;
      text.style.transitionProperty = 'none';
      text.style.removeProperty('transition-duration');
      setTranslate(currentPos);
    };

    const onEnd = (event: TransitionEvent) => {
      if (event.propertyName !== 'transform') return;
      if (text.dataset.marquee !== String(token)) return;
      animating = false;
      start();
    };

    text.addEventListener('transitionend', onEnd);
    const timer = window.setTimeout(() => {
      delayLocked = false;
      start();
    }, delay);

    const resize = new ResizeObserver(() => {
      animating = false;
      text.style.removeProperty('transform');
      start();
    });
    resize.observe(container);

    const mutation = new MutationObserver(() => {
      animating = false;
      text.style.transitionProperty = 'none';
      text.style.removeProperty('transform');
      start();
    });
    mutation.observe(text, { subtree: true, childList: true, characterData: true });

    const onPauseSync = () => {
      if (pausedRef.current) {
        pauseInPlace();
      } else if (!delayLocked && !animating) {
        const currentPos = readCurrentOffset(text, vertical);
        start(text.style.transform ? currentPos : undefined);
      }
    };

    text.addEventListener('marquee:sync', onPauseSync);

    return () => {
      window.clearTimeout(timer);
      text.removeEventListener('transitionend', onEnd);
      text.removeEventListener('marquee:sync', onPauseSync);
      resize.disconnect();
      mutation.disconnect();
    };
  }, [speed, delay, direction, vertical]);

  useEffect(() => {
    const text = textRef.current;
    if (!text) return;
    text.dispatchEvent(new CustomEvent('marquee:sync'));
  }, [isPaused]);

  const contentNode =
    items !== undefined
      ? items.map((item, index) => (renderItem ? renderItem(item, index) : (item as ReactNode)))
      : children;

  return (
    <div
      className={join(styles.bar, className)}
      style={style}
      onMouseEnter={pauseOnHover ? () => setHovered(true) : undefined}
      onMouseLeave={pauseOnHover ? () => setHovered(false) : undefined}
      onTouchStart={pauseOnTouch ? () => setTouched(true) : undefined}
      onTouchEnd={pauseOnTouch ? () => setTouched(false) : undefined}
      onTouchCancel={pauseOnTouch ? () => setTouched(false) : undefined}
    >
      <div
        ref={containerRef}
        className={join(styles.content, vertical && styles.contentVertical)}
      >
        <div ref={textRef} className={vertical ? styles.innerVertical : styles.inner}>
          {contentNode}
        </div>
      </div>
    </div>
  );
}
