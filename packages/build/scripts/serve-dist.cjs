/**
 * 子应用生产模式：托管 dist/<SITE_ID>-<APP_ENV>，并把 /api 反代到当前 --env 业务域（本机联调）。
 * 线上由 nginx 托管同一目录，不会走这个脚本。
 */
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { parseCli, applyCliEnv } = require("./parse-cli.cjs");
const { isApiProxyPath, resolveApiOrigin } = require("./resolve-api-origin.cjs");

applyCliEnv(parseCli());

const port = Number(process.env.PORT || 3001);
const siteId = process.env.SITE_ID || "ayx";
const appEnv = process.env.APP_ENV || "fat";
const dist = path.join(process.cwd(), "dist", `${siteId}-${appEnv}`);
const apiTarget = resolveApiOrigin({ site: siteId, env: appEnv });

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

const compressible = new Set([".js", ".css", ".json", ".html", ".svg", ".map"]);

/** 浏览器带 br 就走 brotli，否则 gzip。图片本身已是 webp，不再压。 */
function pickEncoding(req, ext) {
  if (!compressible.has(ext)) return null;
  const accept = String(req.headers["accept-encoding"] || "");
  if (/\bbr\b/.test(accept)) return "br";
  if (/\bgzip\b/.test(accept)) return "gzip";
  return null;
}

/** 构建时写好的旁路文件。没有再退回现场压缩。 */
function precompressed(file, encoding) {
  if (encoding === "br" && fs.existsSync(`${file}.br`)) return `${file}.br`;
  if (encoding === "gzip" && fs.existsSync(`${file}.gz`)) return `${file}.gz`;
  return null;
}

/** 按源文件体积和修改时间生成 ETag。编码写进标签，避免 br 和原文共用一个校验值。 */
function fileEtag(file, encoding) {
  const stat = fs.statSync(file);
  const stamp = Math.floor(stat.mtimeMs).toString(16);
  return `"${stat.size.toString(16)}-${stamp}-${encoding || "raw"}"`;
}

/** If-None-Match 里有这个标签，或是 *，就可以 304。 */
function etagMatches(header, tag) {
  if (!header) return false;
  if (header.trim() === "*") return true;
  return header.split(",").some((part) => part.trim() === tag);
}

/** 静态文件 + CORS。带内容哈希的 chunk / 图片可以长期缓存。remoteEntry 靠 ETag 做 304。 */
function sendFile(req, res, file) {
  const ext = path.extname(file);
  const hashed = file.includes(`${path.sep}chunks${path.sep}`) || /[.-][a-f0-9]{8}[.-]/.test(file);
  const encoding = pickEncoding(req, ext);
  const ready = encoding ? precompressed(file, encoding) : null;
  const headers = {
    "Content-Type": mime[ext] || "application/octet-stream",
    "Access-Control-Allow-Origin": "*",
    Vary: "Accept-Encoding",
    ETag: fileEtag(file, encoding),
    "Cache-Control": hashed ? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate",
  };
  if (etagMatches(req.headers["if-none-match"], headers.ETag)) {
    res.writeHead(304, headers);
    res.end();
    return;
  }
  if (encoding) headers["Content-Encoding"] = encoding;
  if (ready) headers["Content-Length"] = fs.statSync(ready).size;
  if (req.method === "HEAD") {
    res.writeHead(200, headers);
    res.end();
    return;
  }
  res.writeHead(200, headers);
  const stream = fs.createReadStream(ready || file);
  if (ready || !encoding) stream.pipe(res);
  else if (encoding === "br") stream.pipe(zlib.createBrotliCompress()).pipe(res);
  else stream.pipe(zlib.createGzip()).pipe(res);
}

/** 本机联调：把 /api 转到当前 --env 业务域（MAIN_API_ORIGIN 可覆盖）。 */
function proxyApi(req, res) {
  const target = new URL(req.url, apiTarget);
  const lib = target.protocol === "https:" ? https : http;
  const upstream = lib.request(
    {
      hostname: target.hostname,
      port: target.port || (target.protocol === "https:" ? 443 : 80),
      path: target.pathname + target.search,
      method: req.method,
      headers: { ...req.headers, host: target.host },
      rejectUnauthorized: false,
    },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on("error", () => {
    res.writeHead(502);
    res.end("api proxy failed");
  });
  req.pipe(upstream);
}

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    if (isApiProxyPath(urlPath)) {
      proxyApi(req, res);
      return;
    }
    const safe = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
    const file = path.join(dist, safe === path.sep ? "index.html" : safe);
    if (fs.existsSync(file) && fs.statSync(file).isFile()) {
      sendFile(req, res, file);
      return;
    }
    // 前端路由刷新落到 index.html，对齐 historyApiFallback
    const index = path.join(dist, "index.html");
    if (fs.existsSync(index)) {
      sendFile(req, res, index);
      return;
    }
    res.writeHead(404);
    res.end("not found");
  })
  .listen(port, "0.0.0.0", () => {
    console.log(
      `[serve-dist] site=${siteId} env=${appEnv} ${dist} -> http://127.0.0.1:${port} api=${apiTarget}`,
    );
  });
