/**
 * 打印 / 返回应在 CI 间保留的构建缓存路径（相对应用根目录）。
 * 用法：node ci-cache-paths.cjs [--json] [--site=ayx] [--env=fat]
 */
const path = require("path");
const { parseCli } = require("./parse-cli.cjs");

/**
 * @param {{ site?: string, env?: string, cwd?: string }} opts
 * @returns {string[]} 相对 cwd 的路径
 */
function listCiCachePaths(opts = {}) {
  const site = opts.site || process.env.SITE_ID || "ayx";
  const env = opts.env || process.env.APP_ENV || "fat";
  return [
    "node_modules/.cache/webpack",
    "node_modules/.cache/site-image",
    "node_modules/.cache/api-signs",
    path.join("dist", `${site}-${env}`, "cache"),
  ];
}

function main() {
  const argv = process.argv.slice(2);
  const asJson = argv.includes("--json");
  const cli = parseCli(argv);
  const paths = listCiCachePaths({ site: cli.site, env: cli.env });
  if (asJson) {
    process.stdout.write(`${JSON.stringify({ paths }, null, 2)}\n`);
    return;
  }
  paths.forEach((p) => process.stdout.write(`${p}\n`));
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message || error);
    process.exit(1);
  }
}

module.exports = { listCiCachePaths };
