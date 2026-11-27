/**
 * H5 视觉稿按 390 宽写 px，构建时转 vw（主应用与所有子应用统一使用此基准）。
 * 源码继续写 px；1px 边框不转，避免头发丝发糊。
 * 某行不想转：上一行加注释 px-to-viewport-ignore-next
 * 必须用对象格式，Next 才能吃到这份配置。
 */
module.exports = {
  plugins: {
    "postcss-px-to-viewport-8-plugin": {
      viewportWidth: 390,
      viewportUnit: "vw",
      fontViewportUnit: "vw",
      unitPrecision: 5,
      minPixelValue: 2,
      mediaQuery: false,
      selectorBlackList: [".ignore-px"],
    },
    autoprefixer: {},
  },
};
