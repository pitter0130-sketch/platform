import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const COMMON_IGNORES = [
  "**/dist/**",
  "**/.next/**",
  "**/node_modules/**",
  "**/public/**",
  "**/.__mf__temp/**",
  "**/next-env.d.ts",
];

const CROSS_REPO_RESTRICTIONS = [
  {
    group: ["**/h5-main/**", "**/h5-sub-*/**", "**/platform/**"],
    message: "禁止跨仓库相对路径引用，请通过 @micro-ky/* 私有包或 Module Federation 通信。",
  },
];

function createBaseConfig({ extraRestrictedImports = [] } = {}) {
  return tseslint.config(
    { ignores: COMMON_IGNORES },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
      files: ["**/*.{ts,tsx}"],
      languageOptions: {
        ecmaVersion: 2022,
        sourceType: "module",
        globals: {
          ...globals.browser,
          ...globals.node,
        },
      },
      plugins: {
        "react-hooks": reactHooks,
      },
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
        "@typescript-eslint/no-unused-vars": [
          "warn",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
        "@typescript-eslint/no-explicit-any": "warn",
        "@typescript-eslint/consistent-type-imports": [
          "warn",
          { prefer: "type-imports", fixStyle: "inline-type-imports" },
        ],
        "no-restricted-imports": [
          "error",
          {
            patterns: [...CROSS_REPO_RESTRICTIONS, ...extraRestrictedImports],
          },
        ],
      },
    },
    {
      files: ["**/*.{js,cjs,mjs}"],
      languageOptions: {
        ecmaVersion: 2022,
        globals: {
          ...globals.node,
          ...globals.browser,
        },
      },
      rules: {
        "@typescript-eslint/no-require-imports": "off",
        "@typescript-eslint/no-unused-vars": [
          "warn",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
      },
    },
  );
}

/**
 * 主应用（h5-main）共享 ESLint 配置。
 */
export function createHostEslintConfig(overrides = []) {
  return [...createBaseConfig(), ...overrides];
}

/**
 * 子应用（h5-sub-*）共享 ESLint 配置：额外禁止引入 next/* 与重复请求库/跨仓相对引用。
 */
export function createRemoteEslintConfig(overrides = []) {
  return [
    ...createBaseConfig({
      extraRestrictedImports: [
        {
          group: ["next", "next/*"],
          message: "子应用为独立 React CSR 容器，禁止直接依赖 next/*，请使用 @micro-ky/components 或 react-router。",
        },
        {
          group: ["axios"],
          message: "请统一使用 @micro-ky/utils 提供的 http / useHttp，避免重复请求客户端。",
        },
        {
          group: ["./*.css", "./*.scss", "../*.css", "../*.scss", "@/*.css", "@/*.scss", "!*.module.css", "!*.module.scss"],
          message: "子应用禁止直接引入非模块化全局样式，请使用 *.module.css / *.module.scss 以保证 CSS 命名空间隔离。",
        },
      ],
    }),
    {
      files: ["src/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-syntax": [
          "error",
          {
            selector: "CallExpression[callee.object.name='i18next'][callee.property.name='createInstance']",
            message: "子应用必须复用主应用共享的 i18next 单例（i18n.addResourceBundle），禁止新建独立实例。",
          },
          {
            selector: "CallExpression[callee.object.property.name='history'][callee.property.name=/^(pushState|replaceState)$/]",
            message: "子应用禁止直接调用 history.pushState/replaceState，请使用 react-router、CsrLink 或 navStore，以免破坏壳层路由同步。",
          },
        ],
      },
    },
    ...overrides,
  ];
}
