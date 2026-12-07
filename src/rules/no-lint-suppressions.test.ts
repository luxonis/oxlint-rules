import { RuleTester } from "oxlint/plugins-dev";

import { noLintSuppressionsRule } from "./no-lint-suppressions.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const suppression = { messageId: "suppression" };

tester.run("luxonis-rules/no-lint-suppressions", noLintSuppressionsRule, {
  valid: ["// SAFETY: checked above.\nconst user = value as User;", "const disable = true;"],
  invalid: [
    { name: "oxlint line", code: "// oxlint-disable-next-line no-console -- output\nconsole.log(1);", errors: [suppression] },
    { name: "eslint file", code: "/* eslint-disable */\nconst a = 1;", errors: [suppression] },
    { name: "ts-expect-error", code: "// @ts-expect-error wrong on purpose\nrun({});", errors: [suppression] },
  ],
});
