/**
 * 解析 Verdaccio 发布目标。默认 local。
 * 参数：--target=local|prod、--prod
 * 环境变量：VERDACCIO_TARGET、VERDACCIO_URL、VERDACCIO_USER、VERDACCIO_PASSWORD
 */
const PRESETS = {
  local: {
    id: 'local',
    label: '本地',
    registry: 'http://127.0.0.1:4873',
    user: 'micro',
    password: 'micro',
  },
  prod: {
    id: 'prod',
    label: '线上',
    registry: 'https://npm.micro-ky.com',
    user: 'pitter',
    password: '',
  },
};

/** 同时支持 --key=value 和 --key value。 */
export function takeArg(args, key) {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith(`--${key}=`)) return arg.slice(key.length + 3).trim();
    if (arg === `--${key}` && args[i + 1] && !args[i + 1].startsWith('-')) {
      return args[i + 1].trim();
    }
  }
  return '';
}

export function hasFlag(args, name) {
  return args.includes(`--${name}`);
}

/** 从 registry URL 取出写进 .npmrc 的 host（含端口）。 */
export function registryHost(registryUrl) {
  return new URL(registryUrl).host;
}

/** 写出发布用 .npmrc 内容。 */
export function npmrcPublishContents(registryUrl, token) {
  const host = registryHost(registryUrl);
  return `registry=${registryUrl}\n//${host}/:_authToken=${token}\n`;
}

/**
 * @param {string[]} [argv] process.argv.slice(2)
 * @returns {{ id: 'local'|'prod', label: string, registry: string, user: string, password: string }}
 */
export function resolveRegistryTarget(argv = process.argv.slice(2)) {
  const fromFlag = takeArg(argv, 'target').toLowerCase();
  const fromEnv = (process.env.VERDACCIO_TARGET || '').trim().toLowerCase();
  let id = fromFlag || fromEnv || '';
  if (hasFlag(argv, 'prod') || hasFlag(argv, 'online')) id = 'prod';
  if (hasFlag(argv, 'local')) id = 'local';
  if (!id) id = 'local';
  if (id !== 'local' && id !== 'prod') {
    throw new Error(`未知发布目标「${id}」。可用：local、prod`);
  }

  const preset = PRESETS[id];
  const registry = (process.env.VERDACCIO_URL || '').trim() || preset.registry;
  const user = (process.env.VERDACCIO_USER || '').trim() || preset.user;
  const password = (process.env.VERDACCIO_PASSWORD || '').trim() || preset.password;

  if (id === 'prod' && !password) {
    throw new Error(
      '线上发布需要账号密码：export VERDACCIO_PASSWORD=...（可选 VERDACCIO_USER，默认 pitter）',
    );
  }

  return { id, label: preset.label, registry, user, password };
}
