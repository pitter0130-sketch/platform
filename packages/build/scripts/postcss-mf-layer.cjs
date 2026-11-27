/**
 * PostCSS 插件：让 `@layer reset, theme, components, host, remote;` 在构建期真正落地。
 * - `@micro-ky/sites` 中的基础样式已有 reset / theme 层，跳过
 * - `@micro-ky/components` 自动包入 `@layer components`
 * - 宿主应用包入 `@layer host`，子应用包入 `@layer remote`
 * - 已显式声明顶层 `@layer` 的文件跳过，避免重复嵌套
 */
const PRESERVED_PREFIX_AT_RULES = new Set(["charset", "import", "namespace"]);

function resolveTargetLayer(filePath, defaultLayer) {
  if (!filePath) return defaultLayer || "";
  const norm = filePath.replace(/\\/g, "/");
  if (norm.includes("/@micro-ky/sites/") || norm.includes("/packages/sites/")) {
    return "";
  }
  if (norm.includes("/@micro-ky/components/") || norm.includes("/packages/components/")) {
    return "components";
  }
  return defaultLayer || "";
}

module.exports = (opts = {}) => ({
  postcssPlugin: "postcss-mf-layer",
  OnceExit(root, { AtRule }) {
    const file = root.source?.input?.file || "";
    const layerName = resolveTargetLayer(file, opts.layer);
    if (!layerName) return;

    const nodes = [...root.nodes];
    if (nodes.length === 0) return;

    const alreadyLayered = nodes.some((node) => node.type === "atrule" && node.name === "layer");
    if (alreadyLayered) return;

    const preamble = [];
    const body = [];
    for (const node of nodes) {
      if (body.length === 0 && node.type === "atrule" && PRESERVED_PREFIX_AT_RULES.has(node.name)) {
        preamble.push(node);
      } else {
        body.push(node);
      }
    }

    if (body.length === 0) return;

    const layerRule = new AtRule({ name: "layer", params: layerName });
    for (const node of body) {
      node.remove();
      layerRule.append(node);
    }
    root.append(layerRule);
    if (preamble.length > 0) {
      for (const node of preamble.reverse()) {
        node.remove();
        root.prepend(node);
      }
    }
  },
});

module.exports.postcss = true;
