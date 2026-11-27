/**
 * 登录 Verdaccio，内容有变再发布。
 * 入口：pnpm release [-- --target=local|prod] [-- --name=shared]
 * --target=local（默认）：同号覆盖（先卸再发），不改 package.json 的 version。
 * --target=prod：相对线上 latest 升补丁并写回 version（需 VERDACCIO_PASSWORD）。
 * --name：只发指定包（目录名或 @micro-ky/xxx，逗号分隔多个）。
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverPackages } from './package-graph.mjs';
import { npmrcPublishContents, resolveRegistryTarget, takeArg } from './registry-target.mjs';

const buildScript = path.join(path.dirname(fileURLToPath(import.meta.url)), 'build.mjs');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const authFile = path.join(root, '.npmrc.publish');
const packagesDir = path.join(root, 'packages');
const depFields = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

/** @type {{ id: string, label: string, registry: string, user: string, password: string }} */
let target;

/** 向 Verdaccio 登录，拿出发布用的 token。 */
async function token() {
  const { registry, user, password } = target;
  const response = await fetch(`${registry}/-/user/org.couchdb.user:${user}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: user, password, email: `${user}@micro-ky`, type: 'user' }),
  });
  const body = await response.json().catch(() => ({}));
  if (body.token) return body.token;
  if (response.status === 409 && existsSync(authFile)) {
    const saved = readFileSync(authFile, 'utf8').match(/_authToken=(.+)/);
    if (saved) return saved[1].trim();
  }
  throw new Error(
    `登录 ${target.label} Verdaccio（${registry}）失败 ${response.status} ${JSON.stringify(body)}`,
  );
}

/** 包名写成仓库路径。@micro-ky/sites → @micro-ky%2fsites。 */
function registryName(name) {
  return name.replace('/', '%2f');
}

/** 比较 x.y.z。只看前三段。 */
export function compareSemver(left, right) {
  const a = left.split('.').map((part) => Number(part));
  const b = right.split('.').map((part) => Number(part));
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0);
  }
  return 0;
}

/** 补丁号加一。0.1.0 → 0.1.1。 */
export function bumpPatch(version) {
  const matched = version.match(/^(\d+)\.(\d+)\.(\d+)(.*)$/);
  if (!matched) throw new Error(`无法解析版本号 ${version}`);
  return `${matched[1]}.${matched[2]}.${Number(matched[3]) + 1}${matched[4]}`;
}

/** 本地版本已经比仓库新时沿用本地，否则在仓库版本上加一号补丁。 */
export function nextVersion(local, latest) {
  if (!latest || compareSemver(local, latest) > 0) return local;
  return bumpPatch(latest);
}

/** 递归对纯对象按键名排序，消除 pnpm publish 替换 workspace: 时重排键顺序造成的哈希抖动。 */
function sortKeys(value) {
  if (Array.isArray(value) || !value || typeof value !== 'object') return value;
  const out = {};
  for (const key of Object.keys(value).sort()) {
    out[key] = sortKeys(value[key]);
  }
  return out;
}

/** 去掉版本号，并把 workspace: 协议换成已发布包里的范围，避免每次都被当成改动。 */
function normalizeManifest(raw, remoteRaw) {
  const pkg = JSON.parse(raw);
  delete pkg.version;
  const remote = remoteRaw ? JSON.parse(remoteRaw) : null;
  for (const field of depFields) {
    if (!pkg[field]) continue;
    for (const [name, spec] of Object.entries(pkg[field])) {
      if (typeof spec === 'string' && spec.startsWith('workspace:')) {
        pkg[field][name] = remote?.[field]?.[name] ?? spec;
      }
    }
  }
  return JSON.stringify(sortKeys(pkg));
}

/** 列出要发布的文件，路径相对包根目录。 */
function listFiles(rootDir, entries) {
  const found = [];
  function walk(rel) {
    const abs = path.join(rootDir, rel);
    if (!existsSync(abs)) throw new Error(`${rootDir} 缺少要发布的 ${rel}`);
    if (!statSync(abs).isDirectory()) {
      found.push(rel.split(path.sep).join('/'));
      return;
    }
    for (const name of readdirSync(abs)) walk(path.join(rel, name));
  }
  for (const entry of entries) walk(entry);
  found.sort();
  return found;
}

/** 对 package.json 和 files 里的文件做内容哈希。 */
export function contentHash(rootDir, files, remoteManifest) {
  const hash = createHash('sha256');
  const manifest = readFileSync(path.join(rootDir, 'package.json'), 'utf8');
  hash.update('package.json\0');
  hash.update(normalizeManifest(manifest, remoteManifest));
  for (const rel of listFiles(rootDir, files)) {
    hash.update(rel);
    hash.update('\0');
    hash.update(readFileSync(path.join(rootDir, rel)));
  }
  return hash.digest('hex');
}

/** pnpm / npm 调用时共用的 registry 环境。 */
function registryEnv() {
  return {
    ...process.env,
    npm_config_registry: target.registry,
    npm_config_userconfig: authFile,
  };
}

/** 读仓库元数据。404 返回 null。 */
async function packageMeta(name) {
  const response = await fetch(`${target.registry}/${registryName(name)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`读取 ${name} 失败 ${response.status}`);
  return response.json();
}

/** 读仓库里的 latest。没发过返回空。 */
async function latestPublished(name) {
  const body = await packageMeta(name);
  if (!body) return null;
  const version = body['dist-tags']?.latest;
  const tarball = version ? body.versions?.[version]?.dist?.tarball : '';
  if (!version || !tarball) return null;
  return { version, tarball };
}

/** 读指定版本；不存在返回 null。 */
async function publishedAtVersion(name, version) {
  const body = await packageMeta(name);
  if (!body) return null;
  const tarball = body.versions?.[version]?.dist?.tarball;
  if (!tarball) return null;
  return { version, tarball };
}

/** 下载并解开已发布的 tarball，返回解压目录和包根。 */
async function extractPublished(tarball) {
  const response = await fetch(tarball);
  if (!response.ok) throw new Error(`下载 ${tarball} 失败 ${response.status}`);
  const dir = mkdtempSync(path.join(tmpdir(), 'micro-release-'));
  const file = path.join(dir, 'pkg.tgz');
  writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  const result = spawnSync('tar', ['-xzf', file, '-C', dir], { encoding: 'utf8' });
  if (result.status) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(result.stderr || `解压 ${tarball} 失败`);
  }
  return { dir, packageRoot: path.join(dir, 'package') };
}

/** 把 package.json 的 version 换成新版本，其它字段不动。 */
function writeVersion(manifestPath, version) {
  const text = readFileSync(manifestPath, 'utf8');
  const updated = text.replace(/"version":\s*"[^"]+"/, `"version": "${version}"`);
  if (updated === text) throw new Error(`${manifestPath} 没有 version 字段`);
  writeFileSync(manifestPath, updated);
}

/** 对比本地与已发布 tarball 内容是否一致。 */
async function isUnchanged(dir, files, published) {
  if (!published) return false;
  const extracted = await extractPublished(published.tarball);
  try {
    const remoteManifest = readFileSync(path.join(extracted.packageRoot, 'package.json'), 'utf8');
    const localHash = contentHash(dir, files, remoteManifest);
    let remoteHash = '';
    try {
      remoteHash = contentHash(extracted.packageRoot, files, remoteManifest);
    } catch {
      remoteHash = '';
    }
    return localHash === remoteHash;
  } finally {
    rmSync(extracted.dir, { recursive: true, force: true });
  }
}

/** 卸掉指定版本（本地同号覆盖用）。 */
function unpublishVersion(pkgName, version) {
  const result = spawnSync('pnpm', ['unpublish', `${pkgName}@${version}`, '--force'], {
    cwd: root,
    encoding: 'utf8',
    env: registryEnv(),
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status) {
    throw new Error(`卸包 ${pkgName}@${version} 失败（exit ${result.status}）`);
  }
}

/** 发布一个包。版本已存在则视为跳过（线上）；本地应先 unpublish。 */
function publishPackage(dir) {
  const result = spawnSync('pnpm', ['publish', '--no-git-checks', '--access', 'public'], {
    cwd: dir,
    encoding: 'utf8',
    env: registryEnv(),
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  if (result.status && !output.includes('previously published versions')) {
    return false;
  }
  return true;
}

/** 目录名 / @micro-ky/xxx → packages 下目录名。 */
function normalizePkgName(raw) {
  const name = raw.replace(/^@micro-ky\//, '').trim();
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error(`包名无效「${raw}」。请用目录名或 @micro-ky/xxx，例如 shared、@micro-ky/sites`);
  }
  return name;
}

/** 解析 --name=shared 或 --name=shared,csr；未指定则发全部。 */
function selectedNames(argv) {
  const raw = takeArg(argv, 'name');
  if (!raw) return null;
  const names = raw
    .split(',')
    .map((part) => normalizePkgName(part))
    .filter(Boolean);
  if (names.length === 0) {
    throw new Error('请指定包名：--name=shared 或 --name=shared,csr');
  }
  return names;
}

/** 按依赖拓扑顺序排列要发布的目录；可按 --name 过滤。 */
function packageDirs(only) {
  const ordered = discoverPackages(packagesDir).map((node) => node.dirName);
  if (only) {
    const missing = only.filter((name) => !ordered.includes(name));
    if (missing.length) {
      throw new Error(`找不到包：${missing.join(', ')}（目录应在 packages/ 下）`);
    }
  }
  const picked = only ? ordered.filter((name) => only.includes(name)) : ordered;
  return picked.map((name) => path.join(packagesDir, name));
}

/** 本地：同号覆盖。线上：升补丁。 */
async function releaseOne(dir) {
  const manifestPath = path.join(dir, 'package.json');
  const original = readFileSync(manifestPath, 'utf8');
  const pkg = JSON.parse(original);
  if (pkg.private) return null;
  const files = pkg.files;
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error(`${pkg.name} 缺少 files，无法判断发布内容`);
  }

  const localMode = target.id === 'local';

  if (localMode) {
    const same = await publishedAtVersion(pkg.name, pkg.version);
    if (await isUnchanged(dir, files, same)) {
      console.log(`${pkg.name} 无改动，跳过 ${pkg.version}（本地同号）`);
      return null;
    }
    if (same) {
      console.log(`${pkg.name} 内容有变，本地覆盖 ${pkg.version}`);
      unpublishVersion(pkg.name, pkg.version);
    } else {
      console.log(`${pkg.name} 本地尚无 ${pkg.version}，发布`);
    }
    if (!publishPackage(dir)) process.exit(1);
    return { name: pkg.name, version: pkg.version };
  }

  const published = await latestPublished(pkg.name);
  if (await isUnchanged(dir, files, published)) {
    console.log(`${pkg.name} 无改动，跳过 ${published.version}`);
    return null;
  }

  const version = nextVersion(pkg.version, published?.version);
  if (version !== pkg.version) {
    writeVersion(manifestPath, version);
    console.log(`${pkg.name} 内容有变，${pkg.version} → ${version}`);
  } else {
    console.log(`${pkg.name} 内容有变，发布 ${version}`);
  }
  if (!publishPackage(dir)) {
    writeFileSync(manifestPath, original);
    process.exit(1);
  }
  return { name: pkg.name, version };
}

/** 先按同样的 --name 编译（未指定则只编有改动的包）。 */
function runBuild(argv) {
  const buildArgs = [];
  const name = takeArg(argv, 'name');
  if (name) buildArgs.push(`--name=${name}`);
  const result = spawnSync(process.execPath, [buildScript, ...buildArgs], {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.status) process.exit(result.status ?? 1);
}

async function main() {
  const argv = process.argv.slice(2);
  target = resolveRegistryTarget(argv);
  const only = selectedNames(argv);
  const modeHint =
    target.id === 'local' ? '本地同号覆盖，不升 version' : '线上升补丁并写回 version';
  const scopeHint = only ? `只发 ${only.map((n) => `@micro-ky/${n}`).join(', ')}` : '全部包';
  console.log(
    `发布目标：${target.label} → ${target.registry}（账号 ${target.user}；${modeHint}；${scopeHint}）`,
  );

  runBuild(argv);

  const authToken = await token();
  writeFileSync(authFile, npmrcPublishContents(target.registry, authToken));

  const released = [];
  for (const dir of packageDirs(only)) {
    const item = await releaseOne(dir);
    if (item) released.push(item);
  }

  console.log('');
  if (released.length === 0) {
    console.log('本次无包发布（均无改动或已跳过）。');
  } else {
    console.log(`本次发布完成（共 ${released.length} 个包）：`);
    for (const item of released) {
      console.log(`  - ${item.name}@${item.version}`);
    }
  }

  if (target.id === 'local' && released.length > 0) {
    console.log(
      "应用侧请执行 pnpm sync:platform（或 pnpm update '@micro-ky/*' --force）刷新同版本缓存。",
    );
  }
}

const isDirect =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  await main();
}
