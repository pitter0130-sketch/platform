/** 删除 packages/ 下的子包，并可从 Verdaccio 卸掉。用法：pnpm rmPkg --name=utils [--target=prod] */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  hasFlag,
  npmrcPublishContents,
  resolveRegistryTarget,
  takeArg,
} from './registry-target.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packagesDir = path.join(root, 'packages');
const authFile = path.join(root, '.npmrc.publish');
/** 平台内核包，删前需 --force。 */
const protectedPkgs = new Set(['utils', 'sites', 'components', 'build', 'create-h5-sub']);
const usage =
  '用法：pnpm rmPkg --name=<包名> [--local | --registry] [--target=local|prod] [--force]\n' +
  '示例：pnpm rmPkg --name=utils\n' +
  '  默认同时删本地 packages/<name> 与 Verdaccio 上的 @micro-ky/<name>（默认本地源）\n' +
  '  --local               只删本地目录（不卸包）\n' +
  '  --registry            只从 Verdaccio 卸包\n' +
  '  --target=prod / --prod  卸线上源（需 VERDACCIO_PASSWORD）\n' +
  '  --force               允许删除 shared / sites 等内核包';

/** 目录名 / 包名后缀：小写字母开头，只含小写、数字、连字符。 */
function normalizeName(raw) {
  const name = raw.replace(/^@micro-ky\//, '').trim();
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error(`包名无效「${raw}」。请用小写字母、数字和连字符，例如 utils、site-utils`);
  }
  return name;
}

/** 从 `const list = ["a", "b"]` 这类数组字面量里去掉一项。 */
function removeFromArrayLiteral(filePath, constName, dirName) {
  const text = readFileSync(filePath, 'utf8');
  const match = text.match(new RegExp(`const ${constName} = \\[([^\\]]*)\\];`));
  if (!match) return false;
  const items = match[1]
    .split(',')
    .map((part) => part.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
  if (!items.includes(dirName)) return false;
  const next = items.filter((item) => item !== dirName);
  const nextLiteral = `const ${constName} = [${next.map((item) => `"${item}"`).join(', ')}];`;
  writeFileSync(filePath, text.replace(match[0], nextLiteral));
  return true;
}

/** @type {{ id: string, label: string, registry: string, user: string, password: string }} */
let target;

/** 向 Verdaccio 登录，写出发布/卸包用的 token。 */
async function ensureAuth() {
  const { registry, user, password } = target;
  const response = await fetch(`${registry}/-/user/org.couchdb.user:${user}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: user, password, email: `${user}@micro-ky`, type: 'user' }),
  });
  const body = await response.json().catch(() => ({}));
  let authToken = body.token;
  if (!authToken && response.status === 409 && existsSync(authFile)) {
    const saved = readFileSync(authFile, 'utf8').match(/_authToken=(.+)/);
    if (saved) authToken = saved[1].trim();
  }
  if (!authToken) {
    throw new Error(
      `登录 ${target.label} Verdaccio（${registry}）失败 ${response.status} ${JSON.stringify(body)}` +
        (target.id === 'local' ? '（请先到同级 verdaccio/ 执行 pnpm start）' : ''),
    );
  }
  writeFileSync(authFile, npmrcPublishContents(registry, authToken));
  return authToken;
}

/** 查询仓库是否已有该包。 */
async function publishedExists(pkgName) {
  const encoded = pkgName.replace('/', '%2f');
  const response = await fetch(`${target.registry}/${encoded}`);
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`查询 ${pkgName} 失败 ${response.status}`);
  return true;
}

/** 从 Verdaccio 卸掉整包（所有版本）。 */
async function unpublishPackage(pkgName) {
  await ensureAuth();
  const exists = await publishedExists(pkgName);
  if (!exists) {
    console.log(`${pkgName} 在 ${target.label}源 中不存在，跳过卸包`);
    return false;
  }
  const result = spawnSync('pnpm', ['unpublish', pkgName, '--force'], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      npm_config_registry: target.registry,
      npm_config_userconfig: authFile,
    },
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status) {
    throw new Error(`卸包 ${pkgName} 失败（exit ${result.status}）`);
  }
  console.log(`已从 ${target.label} Verdaccio（${target.registry}）删除 ${pkgName}`);
  return true;
}

function removeLocal(name) {
  const dir = path.join(packagesDir, name);
  if (!existsSync(dir)) {
    console.log(`本地 packages/${name} 不存在，跳过`);
    return false;
  }
  rmSync(dir, { recursive: true, force: true });
  console.log(`已删除 packages/${name}`);
  return true;
}

async function main() {
  const args = process.argv.slice(2);
  const raw = takeArg(args, 'name');
  if (!raw) {
    console.error(usage);
    process.exit(1);
  }

  // --local / --registry 表示删哪一层；源地址用 --target / --prod / VERDACCIO_TARGET。
  const fsOnly = hasFlag(args, 'local');
  const registryOnly = hasFlag(args, 'registry');
  if (fsOnly && registryOnly) {
    console.error('不能同时使用 --local 和 --registry');
    process.exit(1);
  }
  const doLocal = !registryOnly;
  const doRegistry = !fsOnly;
  const force = hasFlag(args, 'force');

  const name = normalizeName(raw);
  if (protectedPkgs.has(name) && !force) {
    console.error(
      `「${name}」是内核包，确认要删请加 --force\n例如：pnpm rmPkg --name=${name} --force`,
    );
    process.exit(1);
  }

  const pkgName = `@micro-ky/${name}`;
  let touched = false;

  if (doLocal) touched = removeLocal(name) || touched;
  if (doRegistry) {
    // 去掉作用域旗标，避免 --local 被当成发布目标。
    const targetArgs = args.filter((arg) => arg !== '--local' && arg !== '--registry');
    target = resolveRegistryTarget(targetArgs);
    console.log(`卸包目标：${target.label} → ${target.registry}`);
    touched = (await unpublishPackage(pkgName)) || touched;
  }

  if (!touched) {
    console.log(`没有需要删除的内容：${pkgName}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
