/**
 * 统一解析命令行。
 * --site=ayx|hth|jn|ky|leyu|ml|ml2|yx   业务站点
 * --env=fat|uat|prod                     环境（含接口）：主/子本机 /api 反代到该环境业务域
 * --mode=server|prod                     server=开发服务；prod=生产构建后启动
 * --port=<端口>                          自定义启动端口（优先级：--port > PORT > 应用默认端口）
 * --local=true|false                     子应用 MF 地址：true=本机 IP:端口（默认）；false=ops-origins 线上域名
 * --same-origin=true|false               --local 且 mode=prod 时是否同域 /mf；默认 true
 * MAIN_API_ORIGIN                        可选，覆盖本机 /api 上游（例：http://127.0.0.1:8080 强制 mock）
 * --build-only                           只构建不启动
 * --skip-build                           产物已在则跳过 webpack / next build（本地重启用）
 * --no-precompress                       子应用 prod 跳过旁路 gzip/brotli
 * --warm-images / --no-warm-images       prod 构建前是否预热站点图 sharp 缓存；缺省预热
 * --no-typecheck                         prod 构建跳过 tsc 类型检查；缺省校验
 */
const SITES = ["ayx", "hth", "jn", "ky", "leyu", "ml", "ml2", "yx"];
const ENVS = ["fat", "uat", "prod"];
const MODES = ["server", "prod"];

/** 同时支持 --site=ayx 和 --site ayx。 */
function take(args, name) {
  let value;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith(`--${name}=`)) value = arg.slice(name.length + 3);
    else if (arg === `--${name}` && args[i + 1] && !args[i + 1].startsWith("-")) {
      value = args[i + 1];
      i += 1;
    }
  }
  return value;
}

/** 把 dev/development、production 归一成 server | prod。 */
function normalizeMode(raw) {
  if (!raw) return undefined;
  if (raw === "dev" || raw === "development") return "server";
  if (raw === "production") return "prod";
  return raw;
}

/** --same-origin、--same-origin=true、--same-origin false 都认。缺省用环境变量，再缺省 true。 */
function parseSameOrigin(argv) {
  const bare = argv.includes("--same-origin");
  const raw = take(argv, "same-origin") ?? (bare ? "true" : undefined) ?? process.env.MF_SAME_ORIGIN;
  if (raw === undefined || raw === "") return true;
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  throw new Error("--same-origin 只能是 true 或 false");
}

/**
 * --local：只标识子应用 MF 从哪加载。
 * true（默认）→ 本机 IP:端口（remotes.ports.json）；false → ops-origins 各环境线上地址。
 * 与接口无关（接口看 --env）。
 */
function parseLocal(argv) {
  const bare = argv.includes("--local");
  const raw = take(argv, "local") ?? (bare ? "true" : undefined) ?? process.env.MF_LOCAL;
  if (raw === undefined || raw === "") return true;
  if (raw === "true" || raw === "1") return true;
  if (raw === "false" || raw === "0") return false;
  throw new Error("--local 只能是 true 或 false");
}

/** 解析 --port=<n> 或 PORT 环境变量；未传返回 undefined。 */
function parsePort(argv) {
  const raw = take(argv, "port") ?? process.env.PORT;
  if (raw === undefined || String(raw).trim() === "") return undefined;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`端口无效 --port=${raw}，必须是 1~65535 的整数`);
  }
  return port;
}

/** 解析 --site / --env / --mode / --local / --port，缺省 ayx + fat + server + local。 */
function parseCli(argv = process.argv.slice(2)) {
  const site = take(argv, "site") || process.env.SITE_ID || "ayx";
  const env = take(argv, "env") || process.env.APP_ENV || "fat";
  const mode = normalizeMode(take(argv, "mode") || process.env.RUN_MODE) || "server";
  const port = parsePort(argv);
  const buildOnly = argv.includes("--build-only");
  const skipBuild = argv.includes("--skip-build");
  const noPrecompress = argv.includes("--no-precompress");
  const typecheck = !argv.includes("--no-typecheck");
  const warmImages = argv.includes("--warm-images")
    ? true
    : argv.includes("--no-warm-images")
      ? false
      : true;
  const sameOrigin = parseSameOrigin(argv);
  const local = parseLocal(argv);

  if (!SITES.includes(site)) {
    throw new Error(`未知站点 --site=${site}，可选：${SITES.join(", ")}`);
  }
  if (!ENVS.includes(env)) {
    throw new Error(`未知环境 --env=${env}，可选：${ENVS.join(", ")}`);
  }
  if (!MODES.includes(mode)) {
    throw new Error(`未知模式 --mode=${mode}，可选：server（开发服务）| prod（生产）`);
  }

  return { site, env, mode, port, buildOnly, skipBuild, noPrecompress, typecheck, warmImages, sameOrigin, local };
}

/** 写进 process.env，供 next.config / webpack / 运行时代码读取 */
function applyCliEnv(cli) {
  process.env.SITE_ID = cli.site;
  process.env.APP_ENV = cli.env;
  process.env.RUN_MODE = cli.mode;
  if (cli.port !== undefined) {
    process.env.PORT = String(cli.port);
  }
  process.env.NEXT_PUBLIC_SITE_ID = cli.site;
  process.env.NEXT_PUBLIC_APP_ENV = cli.env;
  process.env.NEXT_PUBLIC_RUN_MODE = cli.mode;
  process.env.NEXT_PUBLIC_BIZ_SITE = cli.site;
  process.env.MF_SAME_ORIGIN = cli.sameOrigin ? "1" : "0";
  process.env.NEXT_PUBLIC_MF_SAME_ORIGIN = cli.sameOrigin ? "1" : "0";
  process.env.MF_LOCAL = cli.local ? "1" : "0";
  process.env.NEXT_PUBLIC_MF_LOCAL = cli.local ? "1" : "0";
  // 本机 /api 与 SSR：未显式 MAIN_API_ORIGIN 时按 --env 写 platform-map 业务域（可用 MAIN_API_ORIGIN 覆盖为 mock）
  if (!process.env.MAIN_API_ORIGIN) {
    const { resolveApiOrigin } = require("./resolve-api-origin.cjs");
    process.env.MAIN_API_ORIGIN = resolveApiOrigin({ site: cli.site, env: cli.env });
  }
  return cli;
}

module.exports = { parseCli, applyCliEnv, SITES, ENVS, MODES };
