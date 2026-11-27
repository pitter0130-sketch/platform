const { brandSassAdditionalData } = require("../sass-brand-data.cjs");

/**
 * 生成子应用 CSS/SCSS/CSS Modules 处理规则。
 */
function createCssRules({ cssPrefix, siteId, postcssLoader, MiniCssExtractPlugin }) {
  const cssUse = (modules, sass) => [
    MiniCssExtractPlugin.loader,
    modules
      ? {
          loader: "css-loader",
          options: {
            modules: {
              localIdentName: `${cssPrefix}__[local]__[hash:base64:5]`,
            },
          },
        }
      : "css-loader",
    postcssLoader,
    ...(sass
      ? [
          {
            loader: "sass-loader",
            options: {
              additionalData: (content, loaderContext) =>
                brandSassAdditionalData(siteId, content, loaderContext),
            },
          },
        ]
      : []),
  ];

  return [
    {
      test: /\.module\.scss$/,
      use: cssUse(true, true),
    },
    {
      test: /\.module\.css$/,
      use: cssUse(true, false),
    },
    {
      test: /\.scss$/,
      exclude: /\.module\.scss$/,
      use: cssUse(false, true),
    },
    {
      test: /\.css$/,
      exclude: /\.module\.css$/,
      use: cssUse(false, false),
    },
  ];
}

module.exports = { createCssRules };
