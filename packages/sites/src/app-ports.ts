/**
 * 本机端口工具（无种子表）。
 * 端口只来自：h5-main remotes.ports.json / 环境变量 REMOTE_PORTS、或子应用 package.json micro.port。
 * 上线 CSR 由 nginx 解析，不读这里的端口。
 */

/** 主应用本机默认端口（联调）。 */
export const MAIN_PORT = 3000;

/** 短名：开放字符串。 */
export type RemoteKey = string;

export type AppKey = string;

/**
 * 读本机子应用端口表：仅环境变量（由 h5-main 把 remotes.ports.json 合并进来）。
 * 浏览器里没有 process 时返回空表。
 * @returns key → port
 */
export function readRemotePorts(): Record<string, number> {
  const ports: Record<string, number> = {};
  if (typeof process === 'undefined' || !process.env) return ports;
  const raw = process.env.REMOTE_PORTS || process.env.NEXT_PUBLIC_REMOTE_PORTS;
  if (!raw) return ports;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return ports;
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      const port = Number(value);
      if (Number.isFinite(port) && port > 0) ports[key] = port;
    }
  } catch {
    return ports;
  }
  return ports;
}

/** @deprecated 兼容旧名；恒为空对象，真实端口见 remotes.ports.json / 环境变量 */
export const REMOTE_PORTS: Record<string, number> = {};

/** @deprecated 已无包内种子；请用 Object.keys(readRemotePorts()) */
export const REMOTE_KEYS: RemoteKey[] = [];

/** 主应用端口；子应用端口不在包内维护。 */
export const APP_PORTS: Record<string, number> = {
  main: MAIN_PORT,
};

/**
 * 把包名或短名收成端口表里的 key。
 * @param name - 如 `h5-sub-activity` / `activity` / `h5-main`
 */
export function normalizeAppKey(name: string): AppKey | undefined {
  const raw = String(name || '').trim();
  if (!raw) return undefined;
  if (raw === 'main' || raw === 'h5-main' || raw === 'h5_main') return 'main';
  const short = raw
    .replace(/^h5-sub-/, '')
    .replace(/^h5_sub_/, '')
    .replace(/^h5-/, '');
  if (short === 'main') return 'main';
  if (!/^[a-z][a-z0-9-]*$/.test(short)) return undefined;
  return short;
}

/**
 * 查本机端口：环境变量表 → 无则 undefined（run-app 再回落 package.json micro.port）。
 * @param name - 包名或短名
 */
export function resolveAppPort(name: string): number | undefined {
  const key = normalizeAppKey(name);
  if (!key) return undefined;
  if (key === 'main') return MAIN_PORT;
  return readRemotePorts()[key];
}
