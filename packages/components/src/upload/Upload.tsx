'use client';

import { useRef, type ChangeEvent, type CSSProperties, type ReactNode } from 'react';
import styles from './Upload.module.css';

export type UploadStatus = 'ready' | 'uploading' | 'done' | 'error';

export interface UploadFile {
  uid: string;
  file: File;
  name: string;
  size: number;
  status: UploadStatus;
  percent: number;
  response?: unknown;
  error?: Error;
}

export interface UploadRequestOption {
  file: File;
  onProgress: (percent: number) => void;
  onSuccess: (response?: unknown) => void;
  onError: (error: Error) => void;
}

export interface UploadProps {
  /** 未点击时展示的触发内容（点击后唤起文件选择） */
  children?: ReactNode;
  /** 是否支持多选上传，默认 `false` */
  multiple?: boolean;
  /** 允许的文件后缀或 MIME，如 `['.png', '.jpg']` 或 `'.png,.jpg'` 或 `'image/*'` */
  accept?: string | string[];
  /** 最大可选文件数（多选时生效） */
  maxCount?: number;
  /** 单文件最大字节数（例如 `5 * 1024 * 1024`） */
  maxSize?: number;
  /** 默认表单上传地址（未传 `customRequest` 时使用 `fetch POST FormData`） */
  action?: string;
  /** 表单文件字段名，默认 `'file'` */
  name?: string;
  /** 附加请求头（传 `action` 时生效） */
  headers?: Record<string, string>;
  /** 附加表单字段（传 `action` 时生效） */
  data?: Record<string, string | Blob>;
  /** 跨域是否携带凭证（传 `action` 时生效） */
  withCredentials?: boolean;
  /** 移动端相机调用 */
  capture?: boolean | 'user' | 'environment';
  /** 是否禁用 */
  disabled?: boolean;
  /** 上传前校验钩子；返回 `false` 阻止该文件上传 */
  beforeUpload?: (file: File, fileList: File[]) => boolean | File | Promise<boolean | File>;
  /** 自定义上传实现（优先级高于 `action`） */
  customRequest?: (option: UploadRequestOption) => void | Promise<unknown>;
  /** 文件列表状态变化回调 */
  onChange?: (files: UploadFile[]) => void;
  /** 单文件上传成功回调 */
  onSuccess?: (response: unknown, file: UploadFile) => void;
  /** 单文件上传失败回调 */
  onError?: (error: Error, file: UploadFile) => void;
  /** 文件被拦截（后缀不符 / 超出大小 / 超出数量）时的回调 */
  onReject?: (files: File[], reason: 'accept' | 'maxSize' | 'maxCount') => void;
  /** 触发容器附加类名 */
  className?: string;
  /** 触发容器内联样式 */
  style?: CSSProperties;
}

let uidSeq = 0;

function nextUid(): string {
  uidSeq += 1;
  return `upload-${Date.now()}-${uidSeq}`;
}

function join(...names: Array<string | false | undefined>): string {
  return names.filter(Boolean).join(' ');
}

function normalizeAcceptList(accept?: string | string[]): string[] {
  if (!accept) return [];
  const raw = Array.isArray(accept) ? accept : accept.split(',');
  return raw.map((item) => item.trim().toLowerCase()).filter(Boolean);
}

function matchesAccept(file: File, rules: string[]): boolean {
  if (rules.length === 0) return true;
  const fileName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith('.')) return fileName.endsWith(rule);
    if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1));
    return mime === rule;
  });
}

/**
 * 通用文件上传组件：支持单选/多选、后缀与大小校验、外部自定义触发视图，以及默认 FormData 或自定义上传。
 */
export function Upload({
  children,
  multiple = false,
  accept,
  maxCount,
  maxSize,
  action,
  name = 'file',
  headers,
  data,
  withCredentials = false,
  capture,
  disabled = false,
  beforeUpload,
  customRequest,
  onChange,
  onSuccess,
  onError,
  onReject,
  className,
  style,
}: UploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const acceptRules = normalizeAcceptList(accept);
  const acceptAttr = acceptRules.length > 0 ? acceptRules.join(',') : undefined;

  const openPicker = () => {
    if (disabled) return;
    if (inputRef.current) {
      inputRef.current.value = '';
      inputRef.current.click();
    }
  };

  const runDefaultUpload = async (
    targetFile: File,
    onProgress: (percent: number) => void,
    onDone: (res?: unknown) => void,
    onFail: (err: Error) => void,
  ) => {
    if (!action) {
      onProgress(100);
      onDone();
      return;
    }
    try {
      const formData = new FormData();
      formData.append(name, targetFile);
      if (data) {
        for (const [key, val] of Object.entries(data)) {
          formData.append(key, val);
        }
      }
      const res = await fetch(action, {
        method: 'POST',
        body: formData,
        headers,
        credentials: withCredentials ? 'include' : 'same-origin',
      });
      if (!res.ok) {
        throw new Error(`Upload failed with status ${res.status}`);
      }
      const contentType = res.headers.get('content-type') || '';
      const payload = contentType.includes('application/json') ? await res.json() : await res.text();
      onProgress(100);
      onDone(payload);
    } catch (err) {
      onFail(err instanceof Error ? err : new Error(String(err)));
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const rawList = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (rawList.length === 0) return;

    const accepted: File[] = [];
    const badAccept: File[] = [];
    const badSize: File[] = [];

    for (const file of rawList) {
      if (!matchesAccept(file, acceptRules)) {
        badAccept.push(file);
        continue;
      }
      if (typeof maxSize === 'number' && file.size > maxSize) {
        badSize.push(file);
        continue;
      }
      accepted.push(file);
    }

    if (badAccept.length > 0) onReject?.(badAccept, 'accept');
    if (badSize.length > 0) onReject?.(badSize, 'maxSize');

    let finalFiles = multiple ? accepted : accepted.slice(0, 1);
    if (multiple && typeof maxCount === 'number' && finalFiles.length > maxCount) {
      onReject?.(finalFiles.slice(maxCount), 'maxCount');
      finalFiles = finalFiles.slice(0, maxCount);
    }
    if (finalFiles.length === 0) return;

    const uploadItems: UploadFile[] = [];
    for (const file of finalFiles) {
      let processed: File = file;
      if (beforeUpload) {
        const result = await beforeUpload(file, finalFiles);
        if (result === false) continue;
        if (result instanceof File) processed = result;
      }
      uploadItems.push({
        uid: nextUid(),
        file: processed,
        name: processed.name,
        size: processed.size,
        status: action || customRequest ? 'uploading' : 'ready',
        percent: 0,
      });
    }

    if (uploadItems.length === 0) return;

    const emitSnapshot = () => {
      onChange?.(uploadItems.map((item) => ({ ...item })));
    };
    emitSnapshot();

    if (!action && !customRequest) return;

    await Promise.all(
      uploadItems.map((item) => {
        const onProgress = (percent: number) => {
          item.percent = percent;
          item.status = 'uploading';
          emitSnapshot();
        };
        const onDone = (response?: unknown) => {
          item.status = 'done';
          item.percent = 100;
          item.response = response;
          emitSnapshot();
          onSuccess?.(response, { ...item });
        };
        const onFail = (error: Error) => {
          item.status = 'error';
          item.error = error;
          emitSnapshot();
          onError?.(error, { ...item });
        };

        if (customRequest) {
          return Promise.resolve(
            customRequest({
              file: item.file,
              onProgress,
              onSuccess: onDone,
              onError: onFail,
            }),
          ).catch((err) => {
            if (item.status !== 'error') {
              onFail(err instanceof Error ? err : new Error(String(err)));
            }
          });
        }

        return runDefaultUpload(item.file, onProgress, onDone, onFail);
      }),
    );
  };

  return (
    <div
      role='button'
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      className={join(styles.trigger, disabled && styles.disabled, className)}
      style={style}
      onClick={openPicker}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPicker();
        }
      }}
    >
      <input
        ref={inputRef}
        type='file'
        className={styles.input}
        multiple={multiple}
        accept={acceptAttr}
        capture={capture}
        disabled={disabled}
        onChange={handleFileChange}
      />
      {children}
    </div>
  );
}
