'use client';

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CompositionEvent,
  type InputHTMLAttributes,
  type Ref,
} from 'react';
import styles from './Input.module.css';

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'onChange'> {
  /** 受控输入值 */
  value?: string;
  /** 非受控初始值 */
  defaultValue?: string;
  /** 格式化函数：传入时，输入框显示的 value 为 `format` 处理后的返回值 */
  format?: (value: string) => string;
  /** 值变化回调（直接返回经过 `format` 处理后的字符串） */
  onValueChange?: (value: string) => void;
  /** 原生 onChange 回调（在输入法合成结束后才触发，避免 Safari 中文重复输入） */
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  /** 透传底层 input ref，方便通过 `ref.current.value` 读取当前值 */
  ref?: Ref<HTMLInputElement>;
}

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

function applyFormat(raw: string, format?: (value: string) => string): string {
  return format ? format(raw) : raw;
}

/**
 * 轻量输入框组件：样式完全由外层容器决定，内置 Safari 中文输入法防重复提交处理，支持 `format` 格式化。
 */
export function Input({
  value,
  defaultValue = '',
  format,
  onValueChange,
  onChange,
  onCompositionStart,
  onCompositionEnd,
  className,
  ref,
  ...rest
}: InputProps) {
  const isControlled = value !== undefined;
  const composingRef = useRef(false);
  const [composing, setComposing] = useState(false);
  const [innerValue, setInnerValue] = useState(() =>
    applyFormat(isControlled ? String(value) : defaultValue, format),
  );

  // 受控模式下，非合成态时同步外部 value（并经过 format 处理）
  useEffect(() => {
    if (!isControlled || composingRef.current) return;
    setInnerValue(applyFormat(String(value), format));
  }, [isControlled, value, format]);

  const emitFormatted = (
    raw: string,
    target: HTMLInputElement,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const next = applyFormat(raw, format);
    if (target.value !== next) {
      target.value = next;
    }
    setInnerValue(next);
    onValueChange?.(next);
    onChange?.(event);
  };

  const handleCompositionStart = (event: CompositionEvent<HTMLInputElement>) => {
    composingRef.current = true;
    setComposing(true);
    setInnerValue(event.currentTarget.value);
    onCompositionStart?.(event);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.currentTarget.value;
    if (composingRef.current) {
      // Safari 中文输入合成期间仅同步 DOM 态，不触发 format 与外部 onChange，防止重复上屏
      setInnerValue(raw);
      return;
    }
    emitFormatted(raw, event.currentTarget, event);
  };

  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    composingRef.current = false;
    setComposing(false);
    const target = event.currentTarget;
    emitFormatted(target.value, target, event as unknown as ChangeEvent<HTMLInputElement>);
    onCompositionEnd?.(event);
  };

  const displayValue = composing
    ? innerValue
    : isControlled
      ? applyFormat(String(value), format)
      : innerValue;

  return (
    <input
      {...rest}
      ref={ref}
      value={displayValue}
      className={join(styles.input, className)}
      onCompositionStart={handleCompositionStart}
      onCompositionEnd={handleCompositionEnd}
      onChange={handleChange}
    />
  );
}
