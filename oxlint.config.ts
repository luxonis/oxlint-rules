import { defineConfig } from "oxlint";

export default defineConfig({
  categories: { correctness: "error", suspicious: "error" },
  plugins: ["eslint", "typescript", "unicorn", "oxc", "import", "promise", "vitest"],
  env: { builtin: true, node: true },
  ignorePatterns: ["dist/**"],
  jsPlugins: [{ name: "luxonis-rules", specifier: "./dist/index.js" }],
  rules: {
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "error",
    "luxonis-rules/durable-objects-sleep": "error",
    "luxonis-rules/file-statement-budget": "error",
    "luxonis-rules/no-effect-catch-succeed": "error",
    "luxonis-rules/no-effect-die-string": "error",
    "luxonis-rules/no-explaining-comments": "error",
    "luxonis-rules/no-flake-masking": "error",
    "luxonis-rules/no-identity-functions": "error",
    "luxonis-rules/no-inner-return-types": "error",
    "luxonis-rules/no-lint-suppressions": "error",
    "luxonis-rules/no-literal-fallback": "error",
    "luxonis-rules/no-nested-effect-service-yield": "error",
    "luxonis-rules/no-per-request-web-handler": "error",
    "luxonis-rules/no-use-effect": "error",
    "luxonis-rules/no-weak-assertions": "error",
    "luxonis-rules/sql-only-transactions": "error",
  },
  overrides: [
    {
      files: ["src/**/*.test.ts", "test/**/*.test.ts"],
      env: { vitest: true },
      rules: {
        "luxonis-rules/no-clock-waits": "error",
        "luxonis-rules/no-global-patching": "error",
      },
    },
  ],
});
