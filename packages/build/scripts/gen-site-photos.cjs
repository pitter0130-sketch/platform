/**
 * 生成主应用首页的示意 JPEG（hero / banner / poster）。共用图不要写到这里。
 * 分仓后必须显式指定输出目录，例如：
 *   H5_MAIN_ASSETS=/path/to/h5-main/assets/sites node gen-site-photos.cjs
 * 或：node gen-site-photos.cjs /path/to/h5-main/assets/sites
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const ROOT = process.env.H5_MAIN_ASSETS || process.argv[2];
if (!ROOT) {
  console.error("请设置 H5_MAIN_ASSETS 或传入主应用 assets/sites 绝对路径（分仓后不再默认读兄弟目录）。");
  process.exit(1);
}
const MIN = 200 * 1024;
const W = 1600;
const H = 1000;

const SITES = {
  ayx: { r: 210, g: 183, b: 156 },
  hth: { r: 47, g: 107, b: 255 },
  jn: { r: 196, g: 60, b: 52 },
  ky: { r: 0, g: 122, b: 68 },
  leyu: { r: 28, g: 136, b: 255 },
  ml: { r: 180, g: 40, b: 50 },
  ml2: { r: 180, g: 40, b: 50 },
  yx: { r: 47, g: 107, b: 255 },
};

const SHOTS = [
  { name: "hero.jpg", seed: 3, shift: 0 },
  { name: "banner.jpg", seed: 11, shift: 18 },
  { name: "poster.jpg", seed: 29, shift: -22 },
];

/** 把颜色分量限制在 0 到 255。 */
function clamp(n) {
  return Math.max(0, Math.min(255, n | 0));
}

/** 按颜色和种子画一张大于 200KB 的示意 JPEG。 */
async function makeJpeg(color, seed) {
  const raw = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 3;
      const n = ((x * 13 + y * 7 + seed * 17) % 72) - 36;
      const wave = Math.sin(x / 42 + seed) * 28 + Math.cos(y / 28) * 18;
      raw[i] = clamp(color.r + n + wave);
      raw[i + 1] = clamp(color.g + n * 0.6 + wave * 0.4);
      raw[i + 2] = clamp(color.b + n * 0.4);
    }
  }
  let quality = 92;
  let buf = await sharp(raw, { raw: { width: W, height: H, channels: 3 } })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
  while (buf.length < MIN && quality < 100) {
    quality += 2;
    buf = await sharp(raw, { raw: { width: W, height: H, channels: 3 } })
      .jpeg({ quality, mozjpeg: true })
      .toBuffer();
  }
  return buf;
}

async function main() {
  for (const [site, color] of Object.entries(SITES)) {
    const dir = path.join(ROOT, site);
    fs.mkdirSync(dir, { recursive: true });
    for (const shot of SHOTS) {
      const file = path.join(dir, shot.name);
      const buf = await makeJpeg(
        {
          r: clamp(color.r + shot.shift),
          g: clamp(color.g + shot.shift * 0.5),
          b: clamp(color.b - shot.shift * 0.3),
        },
        shot.seed,
      );
      fs.writeFileSync(file, buf);
      console.log(file, buf.length);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
