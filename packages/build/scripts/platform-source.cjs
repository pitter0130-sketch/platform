/**
 * 判断当前 build 脚本是否仍在 platform 源码树里执行。
 * 已发布到应用仓的 `node_modules/@micro-ky/build` 时为 false，
 * 此时禁止用 `../../sites`、`../../shared` 这类相对路径（分仓后不存在）。
 * @param {string} [dir] - 一般传调用方 `__dirname`
 * @returns {boolean}
 */
function isPlatformSourceTree(dir = __dirname) {
  const normalized = String(dir).replace(/\\/g, "/");
  if (normalized.includes("/node_modules/")) return false;
  return normalized.includes("/packages/build/");
}

module.exports = { isPlatformSourceTree };
