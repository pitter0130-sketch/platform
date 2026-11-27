/**
 * 唯一请求入口。浏览器与服务端共用；客户端列表再用 `useHttp`。
 *
 * 默认（可覆盖）：
 * - `parse`：`envelope`
 * - `auth`：信封用 `api`，`json`/`raw` 用 `false`
 * - URL 解析：客户端统一发相对路径（走同源 Nginx 转发）；服务端自动拼接 `serverBase` 全路径
 * - `onError`：服务端 `null`（`raw` 仍默认 `throw`）；浏览器 `throw`
 */
import { appEvents } from '../events/bus';
import { authStore } from '@micro-ky/store';
import { getApiClientConfig } from './api-config';

export interface HttpQuery {
  [key: string]: string | number | boolean | null | undefined;
}

export interface HttpInput {
  /** 路径或绝对 URL */
  url: string;
  method?: 'GET' | 'POST';
  query?: HttpQuery;
  /** JSON 正文；`parse:'envelope'` 且 GET 时并进 query（与旧业务请求一致） */
  body?: Record<string, unknown>;
  headers?: HeadersInit;
  timeout?: number;
  cache?: RequestCache;
  /**
   * 默认：`envelope` → `api`；`json`/`raw` → `false`。
   * - `api`：`X-API-*`（有登录态时再带 token）
   * - `bearer`：`Authorization: Bearer …`
   * - `false`：不加鉴权头
   */
  auth?: 'api' | 'bearer' | false;
  /** 默认 `envelope`。`json` 解 JSON；`raw` 返回 Response */
  parse?: 'envelope' | 'json' | 'raw';
  /** 默认：服务端 `null`（`raw` 除外）；浏览器 `throw` */
  onError?: 'throw' | 'null';
  /** 业务信封失败是否建议弹 toast（经 `onApiStatus`） */
  showMessage?: boolean;
  /** `parse:'json'|'raw'` 时失败不发 `http:error` */
  silent?: boolean;
}

export interface ApiStatusEvent {
  code: number;
  message: string;
  path: string;
  showMessage: boolean;
}

interface ApiEnvelope<T> {
  status_code?: number | string;
  data?: T;
  message?: string;
}

const CLIENT_ID_KEY = 'h5-client-id';
const listeners = new Set<(event: ApiStatusEvent) => void>();

class ApiHandled extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiHandled';
  }
}

/**
 * 订阅业务信封失败事件。
 */
export function onApiStatus(listener: (event: ApiStatusEvent) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitApiStatus(
  event: Omit<ApiStatusEvent, 'showMessage'>,
  showMessage: boolean | undefined,
) {
  const next: ApiStatusEvent = { ...event, showMessage: showMessage === true };
  listeners.forEach((listener) => listener(next));
}

function toSearch(query: HttpQuery | undefined) {
  const params = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    params.set(key, String(value));
  });
  const text = params.toString();
  return text ? `?${text}` : '';
}

function adaptEnvelopeBody(path: string, body: Record<string, unknown> | undefined) {
  if (!body) return undefined;
  const transform = getApiClientConfig().transformEnvelopeBody;
  return transform ? transform(path, body) : body;
}

function clientId() {
  if (typeof window === 'undefined') return '';
  const saved = window.localStorage.getItem(CLIENT_ID_KEY);
  if (saved) return saved;
  const next = window.crypto.randomUUID();
  window.localStorage.setItem(CLIENT_ID_KEY, next);
  return next;
}

function realToken() {
  authStore.hydrate();
  const token = authStore.token;
  if (!token || token === 'demo-token') return undefined;
  return token;
}

function resolveApiSign(path: string) {
  const { signs, resolveSignPrefix } = getApiClientConfig();
  const prefix = resolveSignPrefix ? resolveSignPrefix(path) : path.match(/\/\w+\/\w+/i)?.[0] || '';
  return signs[prefix] || '';
}

function resolveUrl(url: string, query: HttpQuery | undefined, server: boolean) {
  const search = toSearch(query);
  if (/^https?:/i.test(url)) return `${url}${search}`;

  const path = url.startsWith('/') ? url : `/${url}`;

  if (server) {
    const origin = getApiClientConfig().serverBase.replace(/\/$/, '');
    if (!origin) return '';
    return `${origin}${path}${search}`;
  }

  return `${path}${search}`;
}

function isServerRuntime() {
  return typeof window === 'undefined';
}

/**
 * 按运行环境与 parse 填默认值；调用方显式传入的字段优先。
 */
function withDefaults(input: HttpInput) {
  const server = isServerRuntime();
  const parse = input.parse ?? 'envelope';
  const auth = input.auth !== undefined ? input.auth : parse === 'envelope' ? 'api' : false;
  const onError =
    input.onError !== undefined
      ? input.onError
      : parse === 'raw'
        ? ('throw' as const)
        : server
          ? ('null' as const)
          : ('throw' as const);
  const cache =
    input.cache !== undefined ? input.cache : server ? ('no-store' as const) : undefined;
  const timeout = input.timeout ?? (server ? 12000 : 20000);
  return { server, parse, auth, onError, cache, timeout };
}

function buildHeaders(
  headersInit: HeadersInit | undefined,
  auth: HttpInput['auth'],
  pathForSign: string,
) {
  const headers = new Headers(headersInit);

  if (auth === 'api') {
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    headers.set('X-API-CLIENT', 'h5');
    headers.set('X-API-VERSION', '1.0.0');
    headers.set('X-API-SITE', getApiClientConfig().siteId);
    headers.set('X-API-TYPE', 'h5');
    const sign = resolveApiSign(pathForSign);
    if (sign) headers.set('X-API-XXX', sign);
    const uuid = isServerRuntime() ? crypto.randomUUID() : clientId();
    if (uuid) headers.set('X-API-UUID', uuid);
    const token = realToken();
    if (token) headers.set('X-API-TOKEN', token);
  } else if (auth === 'bearer') {
    authStore.hydrate();
    const token = authStore.token;
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  return headers;
}

function notifyHttpError(status: number, url: string, silent: boolean | undefined) {
  if (silent) return;
  appEvents.emit('http:error', { status, url });
  if (status === 401) appEvents.emit('auth:logout', { reason: 'expired' });
}

/**
 * 统一发请求。多数业务调用只需 `{ url, method, body }`。
 */
export async function http(input: HttpInput & { parse: 'raw' }): Promise<Response>;
export async function http<T>(input: HttpInput & { onError: 'throw' }): Promise<T>;
export async function http<T>(input: HttpInput): Promise<T | null>;
export async function http<T>(input: HttpInput): Promise<T | Response | null> {
  const { server, parse, auth, onError, cache, timeout } = withDefaults(input);
  const method = input.method ?? (input.body ? 'POST' : 'GET');
  const pathForSign = input.url;

  let query = { ...input.query };
  let body = input.body;
  if (parse === 'envelope') {
    body = adaptEnvelopeBody(pathForSign, body);
    if (method === 'GET' && body) {
      Object.entries(body).forEach(([key, value]) => {
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          query[key] = value;
        }
      });
      body = undefined;
    }
  }

  const url = resolveUrl(input.url, query, server);
  if (!url) {
    if (onError === 'null') return null;
    throw new Error('http: empty url (missing serverBase?)');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      method,
      headers: buildHeaders(input.headers, auth, pathForSign),
      body: method === 'POST' && body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      cache,
    });

    if (parse === 'raw') return response;

    if (parse === 'envelope') {
      if (!response.ok) {
        const message = `请求失败 ${response.status}`;
        if (onError === 'null') return null;
        emitApiStatus({ code: response.status, message, path: pathForSign }, input.showMessage);
        throw new ApiHandled(message);
      }
      const envelope = (await response.json()) as ApiEnvelope<T>;
      const code = Number(envelope.status_code);
      if (code === 6000 || code === 200) {
        if (onError === 'null') return (envelope.data as T) ?? null;
        return envelope.data as T;
      }
      if (onError === 'null') return null;
      const message = envelope.message || '系统异常，请稍后重试';
      emitApiStatus(
        { code: Number.isFinite(code) ? code : 0, message, path: pathForSign },
        input.showMessage,
      );
      throw new ApiHandled(message);
    }

    // json
    if (!response.ok) {
      notifyHttpError(response.status, url, input.silent);
      if (onError === 'null') return null;
      throw new Error(`${response.status} ${url}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (onError === 'null') return null;
    if (parse === 'envelope' && !(error instanceof ApiHandled)) {
      const aborted = error instanceof Error && error.name === 'AbortError';
      const message = aborted ? '请求超时，请稍后重试' : '网络异常，请您稍后重试';
      emitApiStatus({ code: 0, message, path: pathForSign }, input.showMessage);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
