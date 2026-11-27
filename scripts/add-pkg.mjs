/** 在 packages/ 下新建一个可编译、可发布的 @micro-ky/* 子包。用法：pnpm addPkg --name=utils --desc=工具函数 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packagesDir = path.join(root, 'packages');
const usage =
  '用法：pnpm addPkg --name=<包名> --desc=<描述>\n示例：pnpm addPkg --name=utils --desc=通用工具函数';

/** 同时支持 --name=utils 和 --name utils。 */
function take(args, key) {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith(`--${key}=`)) return arg.slice(key.length + 3).trim();
    if (arg === `--${key}` && args[i + 1] && !args[i + 1].startsWith('-')) {
      return args[i + 1].trim();
    }
  }
  return '';
}

/** --desc 或 --description，写入 package.json 的 description。 */
function takeDesc(args) {
  return take(args, 'desc') || take(args, 'description');
}

/** 目录名 / 包名后缀：小写字母开头，只含小写、数字、连字符。 */
function normalizeName(raw) {
  const name = raw.replace(/^@micro-ky\//, '').trim();
  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error(`包名无效「${raw}」。请用小写字母、数字和连字符，例如 utils、site-utils`);
  }
  return name;
}

/** 把新包目录名追加进 build.mjs 的 compile 列表（若尚未包含）。 */
function registerCompile(dirName) {
  const text = readFileSync(buildScript, 'utf8');
  const match = text.match(/const compile = \[([^\]]*)\];/);
  if (!match) throw new Error(`${buildScript} 找不到 compile 列表`);
  const items = match[1]
    .split(',')
    .map((part) => part.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
  if (items.includes(dirName)) return false;
  items.push(dirName);
  const next = `const compile = [${items.map((item) => `"${item}"`).join(', ')}];`;
  writeFileSync(buildScript, text.replace(match[0], next));
  return true;
}

function writeScaffold(dir, name, description) {
  mkdirSync(path.join(dir, 'src'), { recursive: true });

  writeFileSync(
    path.join(dir, 'package.json'),
    `${JSON.stringify(
      {
        name: `@micro-ky/${name}`,
        version: '0.0.1',
        description,
        files: ['dist', 'README.md'],
        publishConfig: {
          registry: 'http://127.0.0.1:4873',
          access: 'public',
        },
        main: './dist/index.js',
        types: './dist/index.d.ts',
        exports: {
          './package.json': './package.json',
          '.': {
            types: './dist/index.d.ts',
            default: './dist/index.js',
          },
        },
        devDependencies: {
          typescript: '^5.8.3',
        },
      },
      null,
      2,
    )}\n`,
  );

  writeFileSync(
    path.join(dir, 'tsconfig.json'),
    `${JSON.stringify(
      {
        extends: '../../tsconfig.base.json',
        compilerOptions: {
          noEmit: true,
        },
        include: ['src'],
      },
      null,
      2,
    )}\n`,
  );

  writeFileSync(
    path.join(dir, 'tsconfig.build.json'),
    `${JSON.stringify(
      {
        extends: '../../tsconfig.build.json',
        compilerOptions: {
          outDir: 'dist',
          rootDir: 'src',
        },
        include: ['src'],
      },
      null,
      2,
    )}\n`,
  );

  writeFileSync(path.join(dir, 'src', 'index.ts'), `/** @micro-ky/${name} 出口。 */\nexport {};\n`);

  writeFileSync(path.join(dir, 'README.md'), `# @micro-ky/${name}\n\n${description}\n`);
}

function main() {
  const args = process.argv.slice(2);
  const raw = take(args, 'name');
  const description = takeDesc(args);
  if (!raw || !description) {
    console.error(usage);
    process.exit(1);
  }
  const name = normalizeName(raw);

  const dir = path.join(packagesDir, name);
  if (existsSync(dir)) {
    console.error(`已存在 packages/${name}，中止`);
    process.exit(1);
  }

  writeScaffold(dir, name, description);

  console.log(`已创建 packages/${name} → @micro-ky/${name}`);
  console.log(`description: ${description}`);
  console.log(`build.mjs / release.mjs 会自动识别 tsconfig.build.json 并按依赖顺序编发`);
  console.log(`下一步：改 packages/${name}/src，再 pnpm build / pnpm release`);
}

main();
