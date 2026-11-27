const fs = require("fs");
const path = require("path");
const { isPlatformSourceTree } = require("../platform-source.cjs");

function resolveSharedFavicon() {
  try {
    return require.resolve("@micro-ky/sites/favicon.ico", { paths: [process.cwd(), __dirname] });
  } catch (error) {
    if (isPlatformSourceTree(__dirname)) {
      const inPlatform = path.resolve(__dirname, "../../../sites/favicon.ico");
      if (fs.existsSync(inPlatform)) return inPlatform;
    }
    throw error;
  }
}

/** 把 @micro-ky/sites 的 favicon.ico 打到站点根，独立打开子应用时用这一份。 */
class SharedFaviconPlugin {
  constructor(bundler) {
    this.bundler = bundler;
  }

  apply(compiler) {
    const file = resolveSharedFavicon();
    const bundler = this.bundler || compiler.webpack;
    compiler.hooks.thisCompilation.tap("SharedFaviconPlugin", (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: "SharedFaviconPlugin",
          stage: bundler.Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL,
        },
        () => {
          if (compilation.getAsset("favicon.ico")) return;
          compilation.emitAsset("favicon.ico", new bundler.sources.RawSource(fs.readFileSync(file)));
        },
      );
    });
  }
}

/**
 * 精准改写 remoteEntry.js 内 Rspack/Webpack 动态插入 chunk `<script>` 时的 fetchpriority 赋值，
 * 使未显式声明 fetchpriority 的分包默认带上 `"high"`（与预加载一致，避免 Chrome 取消飞行请求），
 * 彻底消除对 `Document.prototype.createElement` 的全局猴子补丁。
 */
class ChunkPriorityPlugin {
  constructor(bundler) {
    this.bundler = bundler;
  }

  apply(compiler) {
    const bundler = this.bundler || compiler.webpack;
    const { Compilation, sources } = bundler;
    const pattern =
      /([a-zA-Z0-9_$]+)\s*&&\s*([a-zA-Z0-9_$]+)\.setAttribute\(\s*(["'])fetchpriority\3\s*,\s*\1\s*\)/g;

    compiler.hooks.thisCompilation.tap("ChunkPriorityPlugin", (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: "ChunkPriorityPlugin",
          stage: Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_INLINE,
        },
        () => {
          for (const asset of compilation.getAssets()) {
            if (!/(?:^|\/)remoteEntry\.js$/.test(asset.name)) continue;
            const raw = asset.source.source().toString();
            const patched = raw.replace(pattern, '$2.setAttribute($3fetchpriority$3,$1||"high")');
            if (patched !== raw) {
              compilation.updateAsset(asset.name, new sources.RawSource(patched));
            }
          }
        },
      );
    });
  }
}

function createChunkPriorityBannerPlugin(bundler) {
  return new ChunkPriorityPlugin(bundler);
}

/**
 * 在 remoteEntry.js 注入当前子应用构建版本号与共享契约版本，供主应用 RUM 归因与运行期版本漂移检查。
 */
function createRemoteVersionBannerPlugin(webpack, name, version, sharedVersions) {
  const contractScript = sharedVersions
    ? `w.__MF_REMOTE_CONTRACTS__=w.__MF_REMOTE_CONTRACTS__||{};w.__MF_REMOTE_CONTRACTS__[${JSON.stringify(name)}]=${JSON.stringify(sharedVersions)};`
    : "";
  return new webpack.BannerPlugin({
    raw: true,
    entryOnly: true,
    test: /remoteEntry\.js$/,
    banner: `(function(){var w=window;w.__MF_REMOTE_VERSIONS__=w.__MF_REMOTE_VERSIONS__||{};w.__MF_REMOTE_VERSIONS__[${JSON.stringify(name)}]=${JSON.stringify(version)};${contractScript}})();`,
  });
}

module.exports = {
  SharedFaviconPlugin,
  ChunkPriorityPlugin,
  createChunkPriorityBannerPlugin,
  createRemoteVersionBannerPlugin,
};
