/**
 * 生成子应用 Module Federation `shared` 配置，版本与主应用 runtime 对齐。
 * 子路径清单统一从 `shared-manifest.json` 读取，避免主/子应用双份硬编码漂移。
 * @param {Record<string, string>} versions - `@micro-ky/build/versions.json`
 */
const sharedManifest = require("../../shared-manifest.json");

const COMPONENT_SUBPATHS = sharedManifest.componentSubpaths;

function createSharedDeps(versions) {
  const shared = {
    react: { singleton: true, eager: false, requiredVersion: false, version: versions.react },
    "react-dom": { singleton: true, eager: false, requiredVersion: false, version: versions["react-dom"] },
    i18next: { singleton: true, eager: false, requiredVersion: false, version: versions.i18next },
    "react-i18next": {
      singleton: true,
      eager: false,
      requiredVersion: false,
      version: versions["react-i18next"],
    },
    mobx: { singleton: true, requiredVersion: false, eager: false, version: versions.mobx },
    "mobx-react-lite": {
      singleton: true,
      requiredVersion: false,
      eager: false,
      version: versions["mobx-react-lite"],
    },
    "@micro-ky/store": {
      singleton: true,
      eager: false,
      requiredVersion: false,
      version: versions["@micro-ky/store"],
      shareKey: "@micro-ky/store",
    },
    "@micro-ky/utils": {
      singleton: true,
      eager: false,
      requiredVersion: false,
      version: versions["@micro-ky/utils"],
      shareKey: "@micro-ky/utils",
    },
    "react-router": {
      singleton: true,
      eager: false,
      requiredVersion: false,
      version: versions["react-router"],
    },
    swr: {
      singleton: true,
      eager: false,
      requiredVersion: false,
      version: versions.swr,
    },
  };

  for (const pkgPath of COMPONENT_SUBPATHS) {
    shared[pkgPath] = {
      singleton: true,
      eager: false,
      requiredVersion: false,
      version: versions["@micro-ky/components"],
      shareKey: pkgPath,
    };
  }

  return shared;
}

module.exports = { createSharedDeps, COMPONENT_SUBPATHS };
