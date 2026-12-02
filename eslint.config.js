import js from "@eslint/js";
import nextVitals from "eslint-config-next/core-web-vitals";
import globals from "globals";
import tseslint from "typescript-eslint";

const WEB_FILES = ["web/**/*.{js,jsx,mjs,ts,tsx}"];

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "web/.next/**", "web/out/**", "web/next-env.d.ts", "data/**", "coverage/**"],
  },
  {
    files: ["bot/**/*.ts", "*.js"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  // Next.js rules, scoped to the dashboard workspace.
  ...nextVitals
    .filter((c) => !c.ignores)
    .map((c) => ({ ...c, files: WEB_FILES, settings: { ...c.settings, next: { rootDir: "web/" } } })),
);
