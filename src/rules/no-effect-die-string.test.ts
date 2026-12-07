import { RuleTester } from "oxlint/plugins-dev";

import { noEffectDieStringRule } from "./no-effect-die-string.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const error = { messageId: "dieString" };

tester.run("luxonis-rules/no-effect-die-string", noEffectDieStringRule, {
  valid: [
    'Effect.die(new Error("boom"));',
    "Effect.die(cause);",
    'other.die("boom");',
  ],
  invalid: [
    { name: "string literal", code: 'Effect.die("boom");', errors: [error] },
    { name: "template literal", code: "Effect.die(`boom ${id}`);", errors: [error] },
  ],
});
