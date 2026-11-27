'use client';

import type { CSSProperties, ReactNode } from 'react';
import styles from './Header.module.css';

export interface HeaderProps {
  /** 左侧自定义渲染内容；不传时默认渲染返回按钮，传 `null` 或 `false` 时不渲染，传入自定义内容时点击事件由传入方决定 */
  left?: ReactNode;
  /** 中间自定义渲染内容；优先级高于 `title` */
  center?: ReactNode;
  /** 中间默认标题文本/节点（当未传 `center` 时使用） */
  title?: ReactNode;
  /** 右侧自定义渲染内容；不传时不渲染 */
  right?: ReactNode;
  /** 点击默认返回按钮的回调；不传时默认调用 `window.history.back()` */
  onBack?: () => void;
  /** 默认返回按钮的无障碍标签 */
  backLabel?: string;
  /** 是否显示底部分割线，默认 `true` */
  bordered?: boolean;
  /** 是否适配顶部安全区（`env(safe-area-inset-top)`），默认 `false` */
  safeAreaTop?: boolean;
  /** 外层容器附加类名 */
  className?: string;
  /** 外层容器内联样式 */
  style?: CSSProperties;
}

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

function BackIcon() {
  return (
    <svg
      className={styles.backIcon}
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth={2.2}
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
    >
      <path d='M15 18l-6-6 6-6' />
    </svg>
  );
}

/**
 * 原生 App 风格页面头部（左 / 中 / 右三段式布局，高度由外层容器决定）。
 */
export function Header({
  left,
  center,
  title,
  right,
  onBack,
  backLabel = '返回',
  bordered = true,
  safeAreaTop = false,
  className,
  style,
}: HeaderProps) {
  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined') {
      window.history.back();
    }
  };

  const renderLeft = () => {
    if (left === null || left === false) return null;
    if (left !== undefined) return left;
    return (
      <button type='button' className={styles.backBtn} aria-label={backLabel} onClick={handleBack}>
        <BackIcon />
      </button>
    );
  };

  const renderCenter = () => {
    if (center === null || center === false) return null;
    if (center !== undefined) return center;
    if (title !== undefined && title !== null && title !== false) {
      return <div className={styles.title}>{title}</div>;
    }
    return null;
  };

  const renderRight = () => {
    if (right === null || right === false || right === undefined) return null;
    return right;
  };

  return (
    <header
      className={join(
        styles.header,
        bordered && styles.bordered,
        safeAreaTop && styles.safeTop,
        className,
      )}
      style={style}
    >
      <div className={styles.left}>{renderLeft()}</div>
      <div className={styles.center}>{renderCenter()}</div>
      <div className={styles.right}>{renderRight()}</div>
    </header>
  );
}
