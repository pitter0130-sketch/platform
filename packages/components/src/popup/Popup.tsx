'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { acquireScrollLock, nextOverlayZIndex } from '../internal/overlay-manager';
import styles from './Popup.module.css';

export type PopupPosition = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface PopupProps {
  /** 是否显示弹出层 */
  open: boolean;
  /** 弹出方向：顶部 / 底部 / 左侧 / 右侧 / 居中，默认 `'bottom'` */
  position?: PopupPosition;
  /** 关闭回调（点击遮罩或按 Esc 时触发） */
  onClose?: () => void;
  /** 弹出内容（弹窗样式完全由内容自身决定） */
  children?: ReactNode;
  /** 点击遮罩是否触发 `onClose`，默认 `true` */
  maskClosable?: boolean;
  /** 按下 Esc 键是否触发 `onClose`，默认 `true` */
  closeOnEsc?: boolean;
  /** 关闭动画结束后是否卸载子节点，默认 `true` */
  destroyOnClose?: boolean;
  /** 打开时是否锁定页面滚动，默认 `true` */
  lockScroll?: boolean;
  /** 自定义挂载节点，默认 `document.body` */
  container?: Element | null;
  /** 外层遮罩附加类名 */
  className?: string;
  /** 外层遮罩内联样式 */
  style?: CSSProperties;
  /** 内容包裹层附加类名 */
  contentClassName?: string;
  /** 内容包裹层内联样式 */
  contentStyle?: CSSProperties;
}

const EXIT_MS = 260;

const ROOT_POS_CLASS: Record<PopupPosition, string> = {
  top: styles.posTop,
  bottom: styles.posBottom,
  left: styles.posLeft,
  right: styles.posRight,
  center: styles.posCenter,
};

const CONTENT_POS_CLASS: Record<PopupPosition, string> = {
  top: styles.contentTop,
  bottom: styles.contentBottom,
  left: styles.contentLeft,
  right: styles.contentRight,
  center: styles.contentCenter,
};

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

/**
 * 原生 App 风格弹出层：支持从顶部 / 底部 / 左侧 / 右侧 / 居中弹出，外观完全由 `children` 决定。
 */
export function Popup({
  open,
  position = 'bottom',
  onClose,
  children,
  maskClosable = true,
  closeOnEsc = true,
  destroyOnClose = true,
  lockScroll = true,
  container,
  className,
  style,
  contentClassName,
  contentStyle,
}: PopupProps) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [overlayZIndex, setOverlayZIndex] = useState<number>(() =>
    open ? nextOverlayZIndex() : 1000,
  );
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      setOverlayZIndex(nextOverlayZIndex());
      setMounted(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    if (!destroyOnClose) return undefined;
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, destroyOnClose]);

  useEffect(() => {
    if (!open || !closeOnEsc) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeOnEsc]);

  useEffect(() => {
    if (!open || !lockScroll) return undefined;
    return acquireScrollLock();
  }, [open, lockScroll]);

  if (typeof document === 'undefined') return null;
  if (!mounted && destroyOnClose) return null;

  const target = container ?? document.body;
  const hiddenWhenKept = !open && !visible && !destroyOnClose;

  return createPortal(
    <div
      className={join(styles.root, ROOT_POS_CLASS[position], className)}
      style={{
        ...({ '--mf-overlay-z-index': String(overlayZIndex) } as CSSProperties),
        ...(hiddenWhenKept ? { pointerEvents: 'none', visibility: 'hidden' } : {}),
        ...style,
      }}
      role='dialog'
      aria-modal={open ? 'true' : undefined}
    >
      <div
        className={join(styles.mask, visible && styles.maskOpen)}
        onClick={maskClosable ? () => onCloseRef.current?.() : undefined}
      />
      <div
        className={join(
          styles.content,
          CONTENT_POS_CLASS[position],
          visible && styles.contentOpen,
          contentClassName,
        )}
        style={contentStyle}
      >
        {children}
      </div>
    </div>,
    target,
  );
}
