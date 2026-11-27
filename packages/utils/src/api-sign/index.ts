/**
 * 业务接口签名（原 @yfront/wasm-api-sign）。
 * 按 path + env 算出 X-API-XXX；构建时写入 NEXT_PUBLIC_API_SIGNS。
 */
import fs from "node:fs";
import path from "node:path";

/** 默认要签的接口前缀。 */
export const DEFAULT_PREFIXES: readonly string[] = [
  "/site/api",
  "/act/api",
  "/game/api",
  "/fd/api",
  "/agent/api",
];

const WASM_PATH = path.join(__dirname, "sign_bg.wasm");

/** 与 wasm-bindgen 胶水一致的 import 名。 */
const IMPORTS = "./wasm_api_sign_bg.js";

interface WasmSignExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  __wbindgen_malloc: (size: number) => number;
  __wbindgen_add_to_stack_pointer: (offset: number) => number;
  __wbindgen_free: (ptr: number, size: number) => void;
  sign: (retptr: number, leftPtr: number, leftLen: number, rightPtr: number, rightLen: number) => void;
}

let cached: { wasm: WasmSignExports; memory: () => WebAssembly.Memory } | undefined;

function decode(memory: WebAssembly.Memory, ptr: number, len: number): string {
  return new TextDecoder().decode(new Uint8Array(memory.buffer, ptr, len));
}

async function loadWasm() {
  if (cached) return cached;
  if (!fs.existsSync(WASM_PATH)) {
    throw new Error(`缺少签名 wasm：${WASM_PATH}`);
  }
  const bytes = fs.readFileSync(WASM_PATH);
  let memory!: WebAssembly.Memory;
  const { instance } = await WebAssembly.instantiate(bytes, {
    [IMPORTS]: {
      __wbg_now_513c8208bd94c09b: () => Date.now(),
      __wbg_random_9f33d5bdc74069f8: () => Math.random(),
      __wbg_floor_a68aa7c1b572044e: (value: number) => Math.floor(value),
      __wbindgen_throw: (ptr: number, len: number) => {
        throw new Error(decode(memory, ptr, len));
      },
    },
  });
  const exports = instance.exports as WasmSignExports;
  memory = exports.memory;
  cached = { wasm: exports, memory: () => memory };
  return cached;
}

function passString(wasm: WasmSignExports, memory: WebAssembly.Memory, text: string) {
  const buf = new TextEncoder().encode(text);
  const ptr = wasm.__wbindgen_malloc(buf.length);
  new Uint8Array(memory.buffer).subarray(ptr, ptr + buf.length).set(buf);
  return { ptr, len: buf.length };
}

/**
 * 对单个接口前缀签名。
 * @param apiPath 如 `/site/api`
 * @param env 构建环境键：`dev` | `release` | `prod`（对应 fat / uat / prod）
 */
export async function sign(apiPath: string, env: string): Promise<string> {
  const { wasm } = await loadWasm();
  const memory = wasm.memory;
  const retptr = wasm.__wbindgen_add_to_stack_pointer(-16);
  const left = passString(wasm, memory, apiPath);
  const right = passString(wasm, memory, env);
  wasm.sign(retptr, left.ptr, left.len, right.ptr, right.len);
  const view = new Int32Array(memory.buffer);
  const start = view[retptr / 4];
  const size = view[retptr / 4 + 1];
  const text = decode(memory, start, size);
  wasm.__wbindgen_add_to_stack_pointer(16);
  wasm.__wbindgen_free(start, size);
  return text;
}

/**
 * 按前缀批量签名，得到 `NEXT_PUBLIC_API_SIGNS` 用的表。
 * 未知 env 或 wasm 不可用时返回空串。
 */
export async function signMap(
  env: string,
  prefixes: readonly string[] = DEFAULT_PREFIXES,
): Promise<Record<string, string>> {
  if (!env) return {};
  const signs: Record<string, string> = {};
  for (const prefix of prefixes) {
    try {
      signs[prefix] = await sign(prefix, env);
    } catch {
      signs[prefix] = "";
    }
  }
  return signs;
}
