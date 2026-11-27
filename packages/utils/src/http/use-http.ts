'use client';

/**
 * 唯一 SWR 钩子（仅客户端）。底层一律走 `http`；失败抛错交给 SWR `error`。
 */
import * as swrPkg from 'swr';
import type { Key, SWRConfiguration, SWRResponse } from 'swr';
import { http, type HttpInput } from './http';

type UseSWRFn = typeof swrPkg.default;
type PreloadFn = typeof swrPkg.preload;

/**
 * 兼容 MF 共享模块在 ESM/CJS 拼接及 webpack `n.t(mod, 2)` 包装后对 default/named 导出的多层嵌套。
 */
function resolveSwrExport<T>(mod: unknown, named?: string): T {
  let cur: unknown = mod;
  for (let i = 0; i < 4 && cur != null; i += 1) {
    if (
      named &&
      typeof cur === 'object' &&
      named in cur &&
      (cur as Record<string, unknown>)[named] !== undefined
    ) {
      return (cur as Record<string, unknown>)[named] as T;
    }
    if (!named && typeof cur === 'function') {
      return cur as T;
    }
    if (typeof cur === 'object' && 'default' in cur) {
      cur = (cur as Record<string, unknown>).default;
    } else {
      break;
    }
  }
  return cur as T;
}

/**
 * 用 SWR 缓存一次 `http` 调用。
 * @param key - SWR 键；`null` 时不请求
 * @param input - 交给 `http` 的参数（勿用 `parse:'raw'`，钩子需要可序列化 data）
 */
export function useHttp<T>(
  key: Key,
  input: HttpInput,
  options?: SWRConfiguration<T>,
): SWRResponse<T> {
  const useSWR = resolveSwrExport<UseSWRFn>(swrPkg);
  return useSWR<T>(key, () => http<T>({ ...input, onError: 'throw' }), {
    revalidateOnFocus: false,
    ...options,
  });
}

/**
 * 提前触发一次 `useHttp` 请求并写入共享 SWR 缓存（Render-as-you-fetch）。
 * @param key - 与对应 `useHttp` 一致的 SWR 键
 * @param input - 交给 `http` 的参数
 */
export function preloadHttp<T>(key: Key, input: HttpInput): Promise<T | undefined> {
  if (!key) return Promise.resolve(undefined);
  const swrPreload = resolveSwrExport<PreloadFn>(swrPkg, 'preload');
  return swrPreload(key, () => http<T>({ ...input, onError: 'throw' }));
}
