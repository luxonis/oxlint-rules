import { RuleTester } from "oxlint/plugins-dev";

import { noEffectCatchSucceedRule } from "./no-effect-catch-succeed.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

tester.run("luxonis-rules/no-effect-catch-succeed", noEffectCatchSucceedRule, {
  valid: [
    "effect.pipe(Effect.catch(Effect.succeed));",
    "effect.pipe(Effect.orElseSucceed(() => fallback));",
    "effect.pipe(Effect.catch((error) => Effect.succeed(format(error))));",
    "effect.pipe(Effect.catch(() => Effect.fail(other)));",
  ],
  invalid: [
    { name: "identity catch succeed", code: "effect.pipe(Effect.catch((response) => Effect.succeed(response)));", errors: [{ messageId: "useMerge" }] },
    { name: "constant catch succeed", code: "effect.pipe(Effect.catch(() => Effect.succeed(fallback)));", errors: [{ messageId: "useOrElseSucceed" }] },
    { name: "ignored param catch succeed", code: "effect.pipe(Effect.catch((_error) => Effect.succeed(undefined)));", errors: [{ messageId: "useOrElseSucceed" }] },
    { name: "data-first catch succeed", code: "Effect.catch(effect, () => Effect.succeed(false));", errors: [{ messageId: "useOrElseSucceed" }] },
  ],
});
