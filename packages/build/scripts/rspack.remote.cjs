/**
 * 子应用 Rspack 工厂。站点来自 CLI 写入的 SITE_ID / APP_ENV，产物落到 dist/<site>-<env>。
 * 使用 Rspack 内置 SWC 编译 TS/TSX 与 CssExtractRspackPlugin，替代 Webpack + ts-loader。
 */
const fs = require("fs");
const path = require("path");

/** 包是从源码链过来的，依赖要在子应用目录里找。 */
function fromApp(name) {
  return require(require.resolve(name, { paths: [process.cwd()] }));
}

const rspack = fromApp("@rspack/core");
const ReactRefreshPlugin = fromApp("@rspack/plugin-react-refresh");
const { ModuleFederationPlugin } = fromApp("@module-federation/enhanced/rspack");
const { resolveAppAssets, resolveSiteAssets, resolveSiteCss } = require("./site-alias.cjs");
const { resolveSingleSiteConfig, resolveApiSiteId } = require("./site-config.cjs");
const versions = require("../versions.json");
const RoutePreloadPlugin = require("./route-preload-plugin.cjs");
const { API_PROXY_PREFIXES, resolveApiOrigin } = require("./resolve-api-origin.cjs");
const { createCssRules } = require("./webpack/css-rules.cjs");
const { createSharedDeps } = require("./webpack/shared-deps.cjs");
const {
  SharedFaviconPlugin,
  createChunkPriorityBannerPlugin,
  createRemoteVersionBannerPlugin,
} = require("./webpack/plugins.cjs");

const CONTRACT_KEYS = [
  "react",
  "react-dom",
  "mobx",
  "mobx-react-lite",
  "i18next",
  "react-i18next",
  "react-router",
  "swr",
  "@micro-ky/store",
  "@micro-ky/utils",
  "@micro-ky/components",
];

function pickContractVersions() {
  const out = {};
  for (const key of CONTRACT_KEYS) {
    if (versions[key]) out[key] = versions[key];
  }
  return out;
}

function parseApiSignsEnv() {
  const raw = process.env.MF_API_SIGNS;
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** opts.name = MF 容器名；opts.port = 本机端口；opts.cssPrefix = CSS Modules 前缀。 */
module.exports = function createRemoteRspack(opts) {
  const SITE_ID = process.env.SITE_ID || "ayx";
  const APP_ENV = process.env.APP_ENV || "fat";
  const RUN_MODE = process.env.RUN_MODE || "server";
  const MF_LOCAL = process.env.MF_LOCAL === "0" ? "0" : "1";
  const devPort = Number(process.env.PORT) || opts.port;
  const remotePkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
  const buildVersion = process.env.BUILD_VERSION || `${remotePkg.version || "0.0.0"}-${SITE_ID}-${APP_ENV}`;
  const apiOrigin = resolveApiOrigin({ site: SITE_ID, env: APP_ENV });
  const apiSiteId = resolveApiSiteId(SITE_ID, APP_ENV, [process.cwd(), __dirname]);
  const apiSigns = parseApiSignsEnv();
  const appAssets = resolveAppAssets(SITE_ID);
  const siteAssets = resolveSiteAssets(SITE_ID);
  const imageRoots = [appAssets, siteAssets].filter(Boolean);
  const isProd = RUN_MODE === "prod";

  const utilsEsmAlias = {};
  for (const pkgName of ["@micro-ky/store", "@micro-ky/utils"]) {
    try {
      const pkgEsm = path.join(
        path.dirname(require.resolve(`${pkgName}/package.json`, { paths: [process.cwd()] })),
        "dist/esm/index.js",
      );
      if (fs.existsSync(pkgEsm)) {
        utilsEsmAlias[`${pkgName}$`] = pkgEsm;
      }
    } catch {
      /* ignore */
    }
  }
  const i18nextEsm = path.join(
    path.dirname(require.resolve("i18next/package.json", { paths: [process.cwd()] })),
    "dist/esm/i18next.js",
  );
  const basePostcss = require("../postcss.h5.cjs");
  const postcssLoader = {
    loader: require.resolve("postcss-loader", { paths: [process.cwd()] }),
    options: {
      postcssOptions: {
        ...basePostcss,
        plugins: {
          ...(basePostcss.plugins || {}),
          [require.resolve("./postcss-mf-layer.cjs")]: { layer: "remote" },
        },
      },
    },
  };

  return {
    entry: "./src/index.tsx",
    mode: isProd ? "production" : "development",
    devtool: isProd ? (process.env.SOURCE_MAP === "0" ? false : "hidden-source-map") : "source-map",
    experiments: {
      css: false,
    },
    devServer: {
      port: devPort,
      hot: true,
      liveReload: false,
      client: {
        overlay: false,
        webSocketURL: {
          hostname: "0.0.0.0",
          port: devPort,
          pathname: "/ws",
        },
      },
      historyApiFallback: true,
      allowedHosts: "all",
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
      proxy: [
        {
          context: API_PROXY_PREFIXES,
          target: apiOrigin,
          changeOrigin: true,
          secure: false,
        },
      ],
    },
    cache: !isProd,
    output: {
      uniqueName: opts.name,
      publicPath: "auto",
      clean: true,
      path: path.resolve(process.cwd(), "dist", `${SITE_ID}-${APP_ENV}`),
      chunkFilename: isProd ? "chunks/[name].[contenthash:8].js" : "chunks/[name].js",
    },
    optimization: {
      splitChunks: {
        chunks: "async",
        minSize: 20 * 1024,
      },
    },
    resolve: {
      extensions: [".tsx", ".ts", ".js"],
      alias: {
        "@": path.resolve(process.cwd(), "src"),
        "@micro-ky/sites/theme/sites.css": resolveSiteCss(SITE_ID),
        "@site": siteAssets,
        ...(appAssets ? { "@app": appAssets } : {}),
        ...utilsEsmAlias,
        "i18next$": i18nextEsm,
      },
    },
    module: {
      rules: [
        {
          test: /\.m?js$/,
          resolve: {
            fullySpecified: false,
          },
        },
        {
          test: /\.tsx?$/,
          exclude: /node_modules/,
          use: [
            {
              loader: "builtin:swc-loader",
              options: {
                jsc: {
                  parser: {
                    syntax: "typescript",
                    tsx: true,
                  },
                  transform: {
                    react: {
                      runtime: "automatic",
                      development: !isProd,
                      refresh: !isProd,
                    },
                  },
                },
              },
            },
          ],
        },
        ...createCssRules({
          cssPrefix: opts.cssPrefix,
          siteId: SITE_ID,
          postcssLoader,
          MiniCssExtractPlugin: rspack.CssExtractRspackPlugin,
        }),
        {
          test: /\.svg$/i,
          include: imageRoots,
          type: "javascript/auto",
          use: [
            {
              loader: path.join(__dirname, "site-image-loader.cjs"),
              options: {
                filename: isProd ? "assets/[name].[contenthash:8][ext]" : "assets/[name][ext]",
              },
            },
          ],
        },
        {
          test: /\.(png|jpe?g|gif|webp|ico)$/i,
          include: imageRoots,
          type: "javascript/auto",
          use: [
            {
              loader: path.join(__dirname, "site-image-loader.cjs"),
              options: {
                filename: isProd ? "assets/[name].[contenthash:8][ext]" : "assets/[name][ext]",
                thumbFilename: isProd
                  ? "assets/[name].[contenthash:8].thumb.webp"
                  : "assets/[name].thumb.webp",
              },
            },
          ],
        },
      ],
    },
    plugins: [
      ...(isProd
        ? []
        : [
            new ReactRefreshPlugin({ overlay: false }),
            new rspack.EntryPlugin(process.cwd(), path.join(__dirname, "refresh-inject.js"), {
              name: undefined,
            }),
          ]),
      new rspack.DefinePlugin({
        __MF_SITE_ID__: JSON.stringify(SITE_ID),
        __MF_APP_ENV__: JSON.stringify(APP_ENV),
        __MF_RUN_MODE__: JSON.stringify(RUN_MODE),
        __MF_LOCAL__: JSON.stringify(MF_LOCAL),
        __MF_BUILD_VERSION__: JSON.stringify(buildVersion),
        __MF_API_SITE_ID__: JSON.stringify(apiSiteId),
        __MF_API_SIGNS__: JSON.stringify(apiSigns),
        __MF_SITE_CONFIG__: JSON.stringify(resolveSingleSiteConfig(SITE_ID, APP_ENV, [process.cwd(), __dirname])),
        ...(isProd ? {} : { __MF_CONTAINER_NAME__: JSON.stringify(opts.name) }),
      }),
      new ModuleFederationPlugin({
        name: opts.name,
        filename: "remoteEntry.js",
        exposes: {
          "./App": "./src/App.tsx",
        },
        shared: createSharedDeps(versions),
      }),
      new rspack.CssExtractRspackPlugin({
        filename: isProd ? "assets/[name].[contenthash:8].css" : "assets/[name].css",
        chunkFilename: isProd ? "chunks/[name].[contenthash:8].css" : "chunks/[name].css",
        ignoreOrder: true,
      }),
      new rspack.HtmlRspackPlugin({
        template: "./public/index.html",
        publicPath: "/",
        chunks: ["main"],
      }),
      new SharedFaviconPlugin(rspack),
      new RoutePreloadPlugin(rspack),
      createChunkPriorityBannerPlugin(rspack),
      createRemoteVersionBannerPlugin(rspack, opts.name, buildVersion, pickContractVersions()),
    ],
  };
};
