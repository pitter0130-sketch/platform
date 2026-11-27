/**
 * 自动扫描 packages/* 并按内部 @micro-ky/* 依赖关系做拓扑排序。
 * 供 build.mjs 与 release.mjs 共用，避免硬编码包顺序。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * 扫描 packages/ 下的全部包并按依赖拓扑排序（被依赖者在前）。
 * @param packagesRoot - `platform/packages` 绝对路径
 * @returns 排序后的包元信息列表
 */
export function discoverPackages(packagesRoot) {
  const dirs = readdirSync(packagesRoot).filter((name) =>
    existsSync(path.join(packagesRoot, name, 'package.json')),
  );

  const byPkgName = new Map();
  const nodes = new Map();

  for (const dirName of dirs) {
    const dir = path.join(packagesRoot, dirName);
    const pkg = JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
    byPkgName.set(pkg.name, dirName);
    nodes.set(dirName, {
      dirName,
      dir,
      pkg,
      pkgName: pkg.name,
      isPrivate: Boolean(pkg.private),
      hasTsBuild: existsSync(path.join(dir, 'tsconfig.build.json')),
      deps: new Set(),
    });
  }

  for (const node of nodes.values()) {
    const merged = {
      ...(node.pkg.dependencies || {}),
      ...(node.pkg.peerDependencies || {}),
    };
    for (const depName of Object.keys(merged)) {
      const targetDir = byPkgName.get(depName);
      if (targetDir && targetDir !== node.dirName) {
        node.deps.add(targetDir);
      }
    }
  }

  const inDegree = new Map();
  const dependents = new Map();
  for (const node of nodes.values()) {
    inDegree.set(node.dirName, node.deps.size);
    dependents.set(node.dirName, []);
  }
  for (const node of nodes.values()) {
    for (const depDir of node.deps) {
      dependents.get(depDir).push(node.dirName);
    }
  }

  const queue = [...nodes.keys()]
    .filter((name) => inDegree.get(name) === 0)
    .sort();
  const ordered = [];

  while (queue.length > 0) {
    const current = queue.shift();
    ordered.push(nodes.get(current));
    for (const next of dependents.get(current)) {
      const deg = inDegree.get(next) - 1;
      inDegree.set(next, deg);
      if (deg === 0) {
        queue.push(next);
        queue.sort();
      }
    }
  }

  // 若存在意外环依赖，追加剩余节点避免静默丢包
  if (ordered.length < nodes.size) {
    for (const name of [...nodes.keys()].sort()) {
      if (!ordered.some((item) => item.dirName === name)) {
        ordered.push(nodes.get(name));
      }
    }
  }

  return ordered;
}
