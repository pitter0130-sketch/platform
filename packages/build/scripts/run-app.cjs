/**
 * 主应用 / 子应用统一入口：解析 --site --mode --env 再拉起对应命令。
 * server：热更新开发服务
 * prod：先构建再生产启动（主应用 standalone node server.js / 子应用托管 dist/<site>-<env>）
 */
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { parseCli, applyCliEnv } = require("./parse-cli.cjs");

const cwd = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8"));
const cli = applyCliEnv(parseCli());

/** 等一小段时间，给端口释放留空档。 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 查出占用端口的监听进程 PID（不含自身）。
 * macOS / Linux 用 lsof；Windows 用 netstat + 解析。
 * @param {number} port
 * @returns {string[]}
 */
function listListenPids(port) {
  const self = String(process.pid);
  try {
    if (process.platform === "win32") {
      const out = execFileSync("netstat", ["-ano", "-p", "TCP"], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
      const pids = new Set();
      for (const line of out.split(/\r?\n/)) {
        if (!line.includes("LISTENING")) continue;
        const parts = line.trim().split(/\s+/);
        const local = parts[1] || "";
        const pid = parts[parts.length - 1];
        if ((local.endsWith(`:${port}`) || local.endsWith(`]:${port}`)) && /^\d+$/.test(pid)) {
          pids.add(pid);
        }
      }
      return [...pids].filter((pid) => pid !== self);
    }
    const out = execFileSync("lsof", [`-tiTCP:${port}`, "-sTCP:LISTEN"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return [...new Set(out.trim().split(/\s+/).filter(Boolean))].filter((pid) => pid !== self);
  } catch {
    return [];
  }
}

/**
 * 启动前若端口已被占用，先 SIGTERM，仍占着再 SIGKILL，避免 EADDRINUSE。
 * @param {number} port
 */
async function ensurePortFree(port) {
  let pids = listListenPids(port);
  if (!pids.length) return;
  console.log(`[${pkg.name}] 端口 ${port} 已被占用，结束进程 ${pids.join(", ")}`);
  for (const pid of pids) {
    try {
      if (process.platform === "win32") {
        execFileSync("taskkill", ["/PID", pid, "/T", "/F"], { stdio: "ignore" });
      } else {
        process.kill(Number(pid), "SIGTERM");
      }
    } catch {
      /* 进程可能已退出 */
    }
  }
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    await sleep(100);
    pids = listListenPids(port);
    if (!pids.length) return;
  }
  for (const pid of pids) {
    try {
      if (process.platform === "win32") {
        execFileSync("taskkill", ["/PID", pid, "/T", "/F"], { stdio: "ignore" });
      } else {
        process.kill(Number(pid), "SIGKILL");
      }
    } catch {
      /* ignore */
    }
  }
  await sleep(100);
  pids = listListenPids(port);
  if (pids.length) {
    throw new Error(`端口 ${port} 仍被占用（pid ${pids.join(", ")}），无法启动`);
  }
}

/** 跑一条命令，继承当前环境。非 0 退出时拒绝。 */
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      env: process.env,
      stdio: "inherit",
      shell: false,
    });
    child.on("exit", (code) => {
      if (code) reject(new Error(`${cmd} ${args.join(" ")} -> ${code}`));
      else resolve();
    });
  });
}

/** 从当前应用往上找 .bin。独立仓库在本目录，工作区可能提升到仓库根。 */
function execBin(bin, args) {
  const exe = process.platform === "win32" ? `${bin}.cmd` : bin;
  let dir = cwd;
  while (true) {
    const file = path.join(dir, "node_modules", ".bin", exe);
    if (fs.existsSync(file)) return run(file, args);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(`找不到命令 ${bin}`);
}

/** 站点产物目录：dist/<site>-<env>，和 next.config distDir 对齐。 */
function mainDistDir(site, env) {
  return path.join("dist", `${site}-${env}`);
}

/**
 * standalone 里的 server.js。
 * 主应用独立仓：`outputFileTracingRoot` 为本应用目录，一般在 standalone/server.js。
 * 兼容旧产物多一层目录名（standalone/<包名>/server.js）。
 */
function findStandaloneServer(site, env) {
  const standaloneRoot = path.join(cwd, mainDistDir(site, env), "standalone");
  const candidates = [
    path.join(standaloneRoot, "server.js"),
    path.join(standaloneRoot, path.basename(cwd), "server.js"),
    path.join(standaloneRoot, pkg.name || "", "server.js"),
  ];
  if (fs.existsSync(standaloneRoot)) {
    for (const name of fs.readdirSync(standaloneRoot)) {
      candidates.push(path.join(standaloneRoot, name, "server.js"));
    }
  }
  const hit = candidates.find((file) => fs.existsSync(file));
  if (hit) return hit;
  throw new Error(`standalone server.js 不存在：${standaloneRoot}`);
}

/** 把 static / public 拷进 standalone。Next 默认不带这两份，要自己补。 */
function prepareStandalone(site, env) {
  const serverFile = findStandaloneServer(site, env);
  const serverDir = path.dirname(serverFile);
  const distRel = mainDistDir(site, env);
  const copies = [
    [path.join(cwd, distRel, "static"), path.join(serverDir, distRel, "static")],
    [path.join(cwd, "public"), path.join(serverDir, "public")],
  ];
  copies.forEach(([src, dest]) => {
    if (!fs.existsSync(src)) return;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(src, dest, { recursive: true });
  });
  console.log(`[h5-main] standalone ${serverFile}`);
  return serverFile;
}

/** 按 SITE_ID 重写首页场馆皮肤 scss，只带当前站图片。 */
function writeGameSkins() {
  const script = path.join(cwd, "scripts/game-skins.cjs");
  if (!fs.existsSync(script)) return;
  const result = spawn(process.execPath, [script], {
    cwd,
    env: process.env,
    stdio: "inherit",
    shell: false,
  });
  return new Promise((resolve, reject) => {
    result.on("exit", (code) => {
      if (code) reject(new Error(`game-skins -> ${code}`));
      else resolve();
    });
  });
}

/** 端口工具在 @micro-ky/sites/app-ports（无种子表，只读环境变量 / 主应用 ports json）。 */
function loadAppPorts() {
  try {
    return require("@micro-ky/sites/app-ports");
  } catch (error) {
    throw new Error(`读不到 @micro-ky/sites/app-ports：${error.message || error}`);
  }
}

/**
 * 解析当前应用本机端口：--port / PORT → 环境 ports → package.json micro.port → 默认。
 * @param {number} fallback - 表里没有时的兜底
 * @returns {number}
 */
function resolvePort(fallback) {
  if (cli.port !== undefined) return cli.port;
  const { resolveAppPort } = loadAppPorts();
  const fromEnv = resolveAppPort(pkg.name);
  if (fromEnv) return fromEnv;
  const fromPkg = pkg.micro && pkg.micro.port;
  return Number(fromPkg) || fallback;
}

/**
 * 主应用已有可用 standalone 时，--skip-build 可直接起服务。
 * @param {string} site - 业务站点
 * @param {string} env - fat | uat | prod
 * @returns {boolean}
 */
function mainHasBuild(site, env) {
  try {
    findStandaloneServer(site, env);
    return true;
  } catch {
    return false;
  }
}

/** prod 构建前预热站点图 sharp 缓存，冷构建少跑 resize/webp。 */
async function maybeWarmImages() {
  if (!cli.warmImages) {
    console.log(`[${pkg.name}] 跳过 warm-site-images（--no-warm-images）`);
    return;
  }
  const { warmSiteImages } = require("./warm-site-images.cjs");
  const result = await warmSiteImages({ cwd, siteId: cli.site });
  console.log(
    `[${pkg.name}] warm-site-images files=${result.files} warmed=${result.warmed} animated-skipped=${result.skipped}`,
  );
}

/**
 * 子应用 dist/<site>-<env>/remoteEntry.js 在才算可复用产物。
 * @param {string} site - 业务站点
 * @param {string} env - fat | uat | prod
 * @returns {boolean}
 */
function remoteHasBuild(site, env) {
  return fs.existsSync(path.join(cwd, "dist", `${site}-${env}`, "remoteEntry.js"));
}

/** 主应用：server → next dev --webpack；prod → standalone 后 node server.js。 */
async function runMain() {
  const port = resolvePort(3000);
  const { resolveApiOrigin } = require("./resolve-api-origin.cjs");
  const apiOrigin = resolveApiOrigin({ site: cli.site, env: cli.env });
  console.log(
    `[h5-main] site=${cli.site} env=${cli.env} mode=${cli.mode} local=${cli.local} sameOrigin=${cli.sameOrigin} port=${port} api=${apiOrigin}` +
      (cli.skipBuild ? " skipBuild=1" : "") +
      (cli.warmImages ? "" : " noWarmImages=1"),
  );
  await writeGameSkins();
  if (cli.mode === "server") {
    await ensurePortFree(port);
    await execBin("next", ["dev", "--webpack", "-p", String(port)]);
    return;
  }
  if (cli.skipBuild && mainHasBuild(cli.site, cli.env)) {
    console.log(`[h5-main] 复用已有 standalone（--skip-build）`);
  } else {
    if (cli.skipBuild) console.log(`[h5-main] 无可用产物，仍执行 next build`);
    if (cli.typecheck) {
      await execBin("tsc", ["--noEmit", "--pretty", "false"]);
    }
    await maybeWarmImages();
    await execBin("next", ["build", "--webpack"]);
  }
  const serverFile = prepareStandalone(cli.site, cli.env);
  if (cli.buildOnly) return;
  process.env.PORT = String(port);
  process.env.HOSTNAME = process.env.HOSTNAME || "0.0.0.0";
  await ensurePortFree(port);
  await run(process.execPath, [serverFile]);
}

/** 子应用（Rspack）。prod 构建后用 serve-dist 托管 dist/<site>-<env>。 */
async function runRemote(port) {
  const { resolveApiOrigin } = require("./resolve-api-origin.cjs");
  const { ENV_KEY } = require("./site-config.cjs");
  const { loadCachedApiSigns } = require("./api-signs-cache.cjs");
  const apiOrigin = resolveApiOrigin({ site: cli.site, env: cli.env });
  if (!process.env.MF_API_SIGNS) {
    try {
      const signs = await loadCachedApiSigns(cwd, ENV_KEY[cli.env] || "");
      process.env.MF_API_SIGNS = JSON.stringify(signs);
    } catch {
      process.env.MF_API_SIGNS = "{}";
    }
  }
  const bundlerBin = "rspack";
  console.log(
    `[${pkg.name}] bundler=${bundlerBin} site=${cli.site} env=${cli.env} mode=${cli.mode} local=${cli.local} port=${port} api=${apiOrigin}` +
      (cli.skipBuild ? " skipBuild=1" : "") +
      (cli.noPrecompress ? " noPrecompress=1" : "") +
      (cli.warmImages ? "" : " noWarmImages=1"),
  );
  if (cli.mode === "server") {
    process.env.PORT = String(port);
    await ensurePortFree(port);
    await execBin(bundlerBin, ["serve", "--mode", "development"]);
    return;
  }
  const distDir = path.join(cwd, "dist", `${cli.site}-${cli.env}`);
  if (cli.skipBuild && remoteHasBuild(cli.site, cli.env)) {
    console.log(`[${pkg.name}] 复用已有 ${path.relative(cwd, distDir)}（--skip-build）`);
  } else {
    if (cli.skipBuild) console.log(`[${pkg.name}] 无 remoteEntry，仍执行 ${bundlerBin}`);
    if (cli.typecheck) {
      await execBin("tsc", ["--noEmit", "--pretty", "false"]);
    }
    await maybeWarmImages();
    await execBin(bundlerBin, ["--mode", "production"]);
  }
  if (!cli.noPrecompress) {
    await require("./precompress.cjs").precompressDir(distDir);
  } else {
    console.log(`[${pkg.name}] 跳过 precompress（--no-precompress）`);
  }
  if (cli.buildOnly) return;
  process.env.PORT = String(port);
  await ensurePortFree(port);
  await run(process.execPath, [path.join(__dirname, "serve-dist.cjs")]);
}

(async () => {
  try {
    if (pkg.micro && pkg.micro.role === "host") await runMain();
    else await runRemote(resolvePort(3001));
  } catch (error) {
    console.error(error.message || error);
    process.exit(1);
  }
})();
