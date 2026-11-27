/**
 * 本地图 loader。
 * - 位图在打包时转成 webp，宽边不超过 780
 * - 体积 <= 4KB：打进 JS 的 data URL（小图标 / 缩略图，少一次请求）
 * - 更大：emit 独立文件
 * - import 带 ?thumb 才生成缩略图
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require(require.resolve("sharp", { paths: [__dirname] }));

/** webpack 默认 8KB 偏大，H5 + 多 remote 会重复进包；4KB 够 logo / 缩略图。 */
const INLINE_MAX = 4 * 1024;
/** 设计稿 390，二倍图 780 足够手机屏。 */
const FULL_WIDTH = 780;
const FULL_QUALITY = 75;
const THUMB_WIDTH = 64;
const THUMB_QUALITY = 40;

const MIME = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

const RASTER = /\.(png|jpe?g|gif|webp)$/i;

/** ?thumb / ?thumb=1 / ?thumb=true 才生成；?thumb=0 当没写。 */
function wantsThumb(query) {
  const params = new URLSearchParams(String(query || "").replace(/^\?/, ""));
  if (!params.has("thumb")) return false;
  const value = params.get("thumb");
  return value === "" || value === "1" || value === "true";
}

/** ?original / ?original=1：原样发出，不转 webp。底部选中态 APNG 依赖这个。 */
function wantsOriginal(query) {
  const params = new URLSearchParams(String(query || "").replace(/^\?/, ""));
  if (!params.has("original")) return false;
  const value = params.get("original");
  return value === "" || value === "1" || value === "true";
}

/** PNG 里有 acTL 块就是动图，转 webp 会只剩第一帧。 */
function isApng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return false;
  if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return false;
  return buf.includes(Buffer.from("acTL"));
}

/** 多帧 GIF 也原样保留，避免丢掉动画。 */
function isAnimatedGif(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 6) return false;
  const head = buf.slice(0, 6).toString("ascii");
  if (head !== "GIF87a" && head !== "GIF89a") return false;
  let frames = 0;
  for (let i = 0; i < buf.length - 1; i += 1) {
    if (buf[i] === 0x00 && buf[i + 1] === 0x21) frames += 1;
    if (frames > 1) return true;
  }
  return false;
}

/** 把文件名模板里的占位换成真实名字、哈希和后缀。 */
function fillName(template, { name, hash, ext }) {
  return template
    .replace(/\[name\]/g, name)
    .replace(/\[contenthash:8\]/g, hash)
    .replace(/\[hash\]/g, hash)
    .replace(/\[ext\]/g, ext)
    .replace(/\.(png|jpe?g|gif|webp)$/i, ext);
}

/** 把小图编成 data URL，打进 JS，不再单独请求。 */
function toDataUrl(buf, ext) {
  const mime = MIME[String(ext).toLowerCase()] || "application/octet-stream";
  return `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
}

/** 小图返回 JSON 字符串（data URL），大图 emit 后返回 __webpack_public_path__ + 文件名。 */
function emitOrInline(loader, content, file, ext, max) {
  if (content.length <= max) {
    return JSON.stringify(toDataUrl(content, ext));
  }
  loader.emitFile(file, content, null, { immutable: true, sourceFilename: loader.resourcePath });
  return `__webpack_public_path__ + ${JSON.stringify(file)}`;
}

/** sharp 结果落盘，二次构建同 hash/宽/质量直接读。 */
function imageCacheDir() {
  return path.join(process.cwd(), "node_modules/.cache/site-image");
}

/**
 * 把位图收成指定宽度和质量的 WebP；命中磁盘缓存则跳过 sharp。
 * @param {Buffer} content - 源图字节
 * @param {string} contentHash - 源图 md5 前 8 位
 * @param {number} width - 最长边
 * @param {number} quality - webp 质量
 */
function toWebp(content, contentHash, width, quality) {
  const cacheFile = path.join(imageCacheDir(), `${contentHash}-w${width}-q${quality}.webp`);
  try {
    if (fs.existsSync(cacheFile)) return Promise.resolve(fs.readFileSync(cacheFile));
  } catch {
    // 读失败就重压
  }
  return sharp(content)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toBuffer()
    .then((out) => {
      try {
        fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
        fs.writeFileSync(cacheFile, out);
      } catch {
        // 写缓存失败不影响构建
      }
      return out;
    });
}

module.exports = function siteImageLoader() {
  const callback = this.async();
  const options = this.getOptions ? this.getOptions() : {};
  const filenameTpl = options.filename || "assets/[name].[contenthash:8][ext]";
  const thumbTpl = options.thumbFilename || "assets/[name].[contenthash:8].thumb.webp";
  const inlineMax = Number(options.inlineMax) > 0 ? Number(options.inlineMax) : INLINE_MAX;
  const parsed = path.parse(this.resourcePath);
  this.cacheable();
  this.addDependency(this.resourcePath);
  // Next 可能把二进制当 utf8 传进来，直接读源文件
  const content = fs.readFileSync(this.resourcePath);
  const hash = crypto.createHash("md5").update(content).digest("hex").slice(0, 8);

  // 非位图、显式 ?original、APNG / 动图 GIF：原样发出，避免丢掉动画或透明帧
  const keepOriginal =
    !RASTER.test(this.resourcePath) ||
    wantsOriginal(this.resourceQuery) ||
    isApng(content) ||
    isAnimatedGif(content);

  if (keepOriginal) {
    const srcFile = fillName(filenameTpl, { name: parsed.name, hash, ext: parsed.ext });
    const srcExpr = emitOrInline(this, content, srcFile, parsed.ext, inlineMax);
    callback(null, `export default ${srcExpr};`);
    return;
  }

  const thumb = wantsThumb(this.resourceQuery);
  Promise.all([
    toWebp(content, hash, FULL_WIDTH, FULL_QUALITY),
    thumb ? toWebp(content, hash, THUMB_WIDTH, THUMB_QUALITY) : Promise.resolve(null),
  ])
    .then(([full, thumbBuf]) => {
      const srcFile = fillName(filenameTpl, { name: parsed.name, hash, ext: ".webp" });
      const srcExpr = emitOrInline(this, full, srcFile, ".webp", inlineMax);
      if (!thumbBuf) {
        callback(null, `export default ${srcExpr};`);
        return;
      }
      const thumbFile = fillName(thumbTpl, { name: parsed.name, hash, ext: ".webp" });
      const thumbExpr = emitOrInline(this, thumbBuf, thumbFile, ".webp", inlineMax);
      callback(null, `export default { src: ${srcExpr}, thumb: ${thumbExpr} };`);
    })
    .catch(callback);
};

module.exports.raw = true;
module.exports.wantsThumb = wantsThumb;
module.exports.INLINE_MAX = INLINE_MAX;
module.exports.toWebp = toWebp;
module.exports.FULL_WIDTH = FULL_WIDTH;
module.exports.FULL_QUALITY = FULL_QUALITY;
module.exports.THUMB_WIDTH = THUMB_WIDTH;
module.exports.THUMB_QUALITY = THUMB_QUALITY;
module.exports.imageCacheDir = imageCacheDir;
module.exports.isApng = isApng;
module.exports.isAnimatedGif = isAnimatedGif;
module.exports.RASTER = RASTER;
