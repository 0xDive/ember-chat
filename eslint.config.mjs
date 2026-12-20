import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions, __VERSION__: "readonly" } },
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      // IRC ACTION and text sanitizers intentionally match control characters.
      "no-control-regex": "off",
    },
  },
  {
    files: ["scripts/**/*.mjs", "tests/**/*.cjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["scripts/test-chromium.mjs"],
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions } },
  },
];
