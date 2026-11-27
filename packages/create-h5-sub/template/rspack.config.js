/** 子应用 Rspack 配置。MF / 端口 / CSS 前缀读 package.json 的 micro（脚手架写入）。 */
const path = require("path");

const pkg = require(path.join(__dirname, "package.json"));
const micro = pkg.micro || {};
let resolveAppPort;
try {
  ({ resolveAppPort } = require("@micro-ky/sites/app-ports"));
} catch {
  resolveAppPort = () => undefined;
}

const buildRoot = path.dirname(require.resolve("@micro-ky/build/package.json"));
const createRemoteRspack = require(path.join(buildRoot, "scripts/rspack.remote.cjs"));

module.exports = createRemoteRspack({
  name: micro.mfName || "__MF_NAME__",
  port: resolveAppPort(pkg.name) || Number(micro.port) || __PORT__,
  cssPrefix: micro.cssPrefix || "__CSS_PREFIX__",
});
