/**
 * 写出 route-preload.json：当前地址要预拉的脚本和图片（兼容 Webpack 5 与 Rspack）。
 * 列表页只带路由壳，详情页再带自己的 chunk，避免刷新列表时把其它页面下下来。
 */
const fs = require("fs");

/** 从模块上取出源文件路径，用来判断它属于哪个页面。 */
function modulePath(module) {
  if (module.resource) return module.resource;
  if (module.nameForCondition && typeof module.nameForCondition === "function") {
    const cond = module.nameForCondition();
    if (cond) return cond;
  }
  const rawName = typeof module.name === "string" ? module.name : "";
  const id = rawName || (typeof module.identifier === "function" ? module.identifier() : "");
  const match = id.match(/((?:\/|\\)src(?:\/|\\)pages(?:\/|\\).+\.tsx)/);
  return match ? match[1] : "";
}

/** 连同拼接进来的子模块一起遍历。 */
function walkModules(module, visit) {
  if (!module) return;
  if (Array.isArray(module.modules)) {
    for (const child of module.modules) walkModules(child, visit);
  }
  visit(module);
}

/** 把 pages 下的文件路径换成路由，例如 Detail/[id] 变成 /detail/:id。 */
function pageRoute(resource) {
  const norm = resource.replace(/\\/g, "/");
  const marker = "/src/pages/";
  const at = norm.lastIndexOf(marker);
  if (at < 0 || !norm.endsWith("/index.tsx")) return null;
  const relative = norm.slice(at + marker.length).replace(/\/index\.tsx$/, "");
  const segments = relative.split("/").flatMap((part) => {
    if (part === "Home") return [];
    const dynamic = /^\[(.+)\]$/.exec(part);
    if (dynamic) return [`:${dynamic[1]}`];
    return [part.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()];
  });
  return `/${segments.join("/")}` || "/";
}

/** 取出这个 chunk 里需要预加载的 JS 或 CSS 文件名。 */
function chunkFiles(chunk, ext) {
  const files = chunk.files ? [...chunk.files] : [];
  return files.filter((file) => file.endsWith(ext) && file.startsWith("chunks/"));
}

/** 从源码里找出这一页引用的 @site、@app 图片。 */
function siteImages(resource) {
  let text = "";
  try {
    text = fs.readFileSync(resource, "utf8");
  } catch {
    return [];
  }
  return [...text.matchAll(/@(?:site|app)\/([A-Za-z0-9_-]+)\.(?:jpe?g|png|gif|webp)/g)].map((match) => match[1]);
}

/** 在产物里找出这张图转成的 WebP，缩略图除外。 */
function emittedWebp(assets, base) {
  const found = [];
  for (const asset of assets) {
    const name = asset.name.replace(/\\/g, "/");
    if (!name.endsWith(".webp") || name.includes(".thumb.")) continue;
    if (name.includes(`/${base}.`) || name.startsWith(`${base}.`)) found.push(name);
  }
  return found;
}

class RoutePreloadPlugin {
  constructor(bundler) {
    this.bundler = bundler;
  }

  /** 构建结束时写出 route-preload.json，并放进产物，开发服务器才能直接访问。 */
  apply(compiler) {
    const bundler = this.bundler || compiler.webpack;
    const { Compilation, sources } = bundler;

    /** 按当前编译结果生成清单。 */
    const buildPlan = (compilation) => {
      const exposeFiles = new Set();
      const chunksList = [...compilation.chunks];
      for (const chunk of chunksList) {
        if (chunk.name && chunk.name.startsWith("__federation_expose_")) {
          for (const file of chunkFiles(chunk, ".js")) exposeFiles.add(file);
        }
      }

      const shellFiles = new Set();
      const shellCss = new Set();
      const shell = chunksList.find((chunk) => chunk.name === "shell");
      if (shell && shell.groupsIterable) {
        for (const group of shell.groupsIterable) {
          for (const chunk of group.chunks) {
            for (const file of chunkFiles(chunk, ".js")) shellFiles.add(file);
            for (const file of chunkFiles(chunk, ".css")) shellCss.add(file);
          }
        }
      }

      const routes = {};
      const assets = compilation.getAssets();
      const recordModule = (chunk, current) => {
        const resource = modulePath(current);
        if (!resource) return;
        const route = pageRoute(resource);
        if (!route) return;
        const bucket = routes[route] || { js: [], css: [], images: [] };
        if (route !== "/") {
          for (const file of chunkFiles(chunk, ".js")) {
            if (!shellFiles.has(file) && !bucket.js.includes(file)) bucket.js.push(file);
          }
          for (const file of chunkFiles(chunk, ".css")) {
            if (!shellCss.has(file) && !bucket.css.includes(file)) bucket.css.push(file);
          }
        }
        for (const base of siteImages(resource)) {
          for (const file of emittedWebp(assets, base)) {
            if (!bucket.images.includes(file)) bucket.images.push(file);
          }
        }
        routes[route] = bucket;
      };

      let matchedAny = false;
      if (compilation.chunkGraph && typeof compilation.chunkGraph.getChunkModules === "function") {
        for (const chunk of chunksList) {
          for (const module of compilation.chunkGraph.getChunkModules(chunk)) {
            walkModules(module, (current) => {
              matchedAny = true;
              recordModule(chunk, current);
            });
          }
        }
      }

      // 兜底：若特定 Rspack 版本的 chunkGraph.getChunkModules 未暴露底层模块，则从 stats 读取。
      if (!matchedAny && typeof compilation.getStats === "function") {
        const stats = compilation.getStats().toJson({
          all: false,
          chunks: true,
          chunkModules: true,
          chunkGroups: true,
          nestedModules: true,
        });
        const chunkById = new Map((stats.chunks || []).map((c) => [c.id, c]));
        if (shellFiles.size === 0 && stats.namedChunkGroups?.shell?.chunks) {
          for (const cid of stats.namedChunkGroups.shell.chunks) {
            const c = chunkById.get(cid);
            if (!c) continue;
            for (const file of chunkFiles(c, ".js")) shellFiles.add(file);
            for (const file of chunkFiles(c, ".css")) shellCss.add(file);
          }
        }
        for (const chunk of stats.chunks || []) {
          for (const mod of chunk.modules || []) {
            walkModules(mod, (current) => recordModule(chunk, current));
          }
        }
      }

      if (!routes["/"]) routes["/"] = { js: [], css: [], images: [] };
      return JSON.stringify({
        exposes: [...exposeFiles],
        shell: [...shellFiles],
        shellCss: [...shellCss],
        routes,
      });
    };

    compiler.hooks.thisCompilation.tap("RoutePreload", (compilation) => {
      compilation.hooks.processAssets.tap(
        { name: "RoutePreload", stage: Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL },
        () => {
          const json = buildPlan(compilation);
          const source = new sources.RawSource(json);
          if (compilation.getAsset("route-preload.json")) compilation.updateAsset("route-preload.json", source);
          else compilation.emitAsset("route-preload.json", source);
        },
      );
    });
  }
}

module.exports = RoutePreloadPlugin;
