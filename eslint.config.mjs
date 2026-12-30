import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettierConfig from "eslint-config-prettier";
import tailwindPlugin from "eslint-plugin-tailwindcss";
import { fileURLToPath } from "node:url";

const tailwindCssPath = fileURLToPath(
  new URL("./src/styles/globals.css", import.meta.url),
);

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettierConfig,
  tailwindPlugin.configs["flat/recommended"] ||
    tailwindPlugin.configs.recommended,
  {
    files: tailwindPlugin.configs.recommended.files,
    rules: {
      "tailwindcss/no-custom-classname": "error",
    },
    settings: {
      tailwindcss: {
        cssConfigPath: tailwindCssPath,
      },
    },
  },
  {
    files: ["emails/**/*.tsx"],
    rules: {
      // Email Tailwind wrappers do not load the application's CSS theme.
      "tailwindcss/enforces-canonical-classname": "off",
      "tailwindcss/no-unnecessary-arbitrary-value": "off",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "db/generated/**",
    "websocket-server/dist/**",
    "playwright-report/",
  ]),
]);

export default eslintConfig;
