/**
 * 构建结束后把可压缩文本压成 .gz 和 .br。
 * serve-dist 按 Accept-Encoding 直接发，不再每个请求现压。
 * 已有旁路且不早于源文件时跳过；并行压缩；brotli 用中等质量换速度。
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { promisify } = require("util");

const compressible = new Set([".js", ".css", ".json", ".html", ".svg", ".map"]);
const gzipAsync = promisify(zlib.gzip);
const brotliAsync = promisify(zlib.brotliCompress);

/** gzip 默认 6 已够用，9 多花时间几乎无收益。 */
const GZIP_LEVEL = 6;
/** brotli 11 极慢；5～6 体积接近、构建快一个数量级。 */
const BROTLI_QUALITY = 5;
/** 并行文件数：别把机器打满。 */
const CONCURRENCY = Math.max(2, Math.min(8, (os.cpus() || []).length || 4));

/**
 * 源文件旁路是否仍可用（存在且 mtime >= 源）。
 * @param {string} source - 源文件路径
 * @param {fs.Stats} sourceStat - 源文件 stat
 * @param {string} side - .gz / .br 路径
 */
function sideIsFresh(source, sourceStat, side) {
  try {
    const sideStat = fs.statSync(side);
    return sideStat.mtimeMs >= sourceStat.mtimeMs;
  } catch {
    return false;
  }
}

/** 收集目录下需要压缩的文本文件。 */
function collectFiles(dir) {
  const files = [];
  const walk = (current) => {
    for (const name of fs.readdirSync(current)) {
      if (name.endsWith(".gz") || name.endsWith(".br")) continue;
      const file = path.join(current, name);
      const stat = fs.statSync(file);
      if (stat.isDirectory()) {
        walk(file);
        continue;
      }
      if (!compressible.has(path.extname(file))) continue;
      files.push({ file, stat });
    }
  };
  walk(dir);
  return files;
}

/**
 * 压缩单个文件；旁路都新鲜则跳过。
 * @returns {Promise<boolean>} 是否真正写了旁路
 */
async function compressOne({ file, stat }) {
  const gz = `${file}.gz`;
  const br = `${file}.br`;
  const needGz = !sideIsFresh(file, stat, gz);
  const needBr = !sideIsFresh(file, stat, br);
  if (!needGz && !needBr) return false;

  const buf = fs.readFileSync(file);
  const jobs = [];
  if (needGz) {
    jobs.push(
      gzipAsync(buf, { level: GZIP_LEVEL }).then((out) => {
        fs.writeFileSync(gz, out);
      }),
    );
  }
  if (needBr) {
    jobs.push(
      brotliAsync(buf, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY },
      }).then((out) => {
        fs.writeFileSync(br, out);
      }),
    );
  }
  await Promise.all(jobs);
  return true;
}

/**
 * 遍历目录，给 js / css / json / html / svg / map 写旁路压缩文件。
 * @param {string} dir - 产物目录，如 dist/ayx-uat
 * @returns {Promise<number>} 实际压缩的文件数
 */
async function precompressDir(dir) {
  if (!fs.existsSync(dir)) return 0;
  const files = collectFiles(dir);
  let written = 0;
  let skipped = 0;
  let cursor = 0;

  const workers = Array.from({ length: Math.min(CONCURRENCY, files.length || 1) }, async () => {
    while (cursor < files.length) {
      const index = cursor;
      cursor += 1;
      const did = await compressOne(files[index]);
      if (did) written += 1;
      else skipped += 1;
    }
  });
  await Promise.all(workers);

  console.log(`[precompress] ${written} written, ${skipped} cached in ${dir}`);
  return written;
}

module.exports = { precompressDir };
