import { RuleTester } from "oxlint/plugins-dev";

import { noCrossUnitImportsRule } from "./no-cross-unit-imports.ts";

const cwd = "/repo";

const tester = new RuleTester({ cwd, languageOptions: { parserOptions: { lang: "ts" } } });

const unitFile = "/repo/apps/usage/src/api.ts";

tester.run("luxonis-rules/no-cross-unit-imports", noCrossUnitImportsRule, {
  valid: [
    { code: 'import { employee } from "./contracts.ts";', filename: unitFile },
    { code: 'import { employee } from "../shared/contracts.ts";', filename: unitFile },
    { code: 'import { verify } from "@acme/auth";', filename: unitFile },
    { code: 'import { readFile } from "node:fs/promises";', filename: unitFile },
    { code: 'import { helper } from "./helper.ts";', filename: "/repo/scripts/check.ts" },
    {
      code: 'import { other } from "../../other/src/index.ts";',
      filename: "/repo/services/api/src/index.ts",
    },
  ],
  invalid: [
    {
      name: "type import from another app",
      code: 'import type { EmployeeEntity } from "../../context/src/domain.ts";',
      filename: unitFile,
      errors: [{ messageId: "crossUnit" }],
    },
    {
      name: "re-export from another app",
      code: 'export { EmployeeEntity } from "../../context/src/domain.ts";',
      filename: unitFile,
      errors: [{ messageId: "crossUnit" }],
    },
    {
      name: "dynamic import into a deployment",
      code: 'const sync = await import("../../../deploy/worker/scripts/sync.ts");',
      filename: unitFile,
      errors: [{ messageId: "crossUnit" }],
    },
    {
      name: "package by path",
      code: 'import { verify } from "../../../packages/auth/src/index.ts";',
      filename: unitFile,
      errors: [{ messageId: "packageByPath" }],
    },
    {
      name: "package by path from the repository root",
      code: 'export * from "../packages/http/src/index.ts";',
      filename: "/repo/scripts/check.ts",
      errors: [{ messageId: "packageByPath" }],
    },
    {
      name: "custom unit roots option",
      code: 'import { other } from "../../billing/src/index.ts";',
      filename: "/repo/services/api/src/index.ts",
      options: [{ roots: ["services", "libs"], packagesRoot: "libs" }],
      errors: [{ messageId: "crossUnit" }],
    },
    {
      name: "custom packagesRoot option",
      code: 'import { shared } from "../../../libs/core/src/index.ts";',
      filename: "/repo/services/api/src/index.ts",
      options: [{ roots: ["services", "libs"], packagesRoot: "libs" }],
      errors: [{ messageId: "packageByPath" }],
    },
  ],
});
