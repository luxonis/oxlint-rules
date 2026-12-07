import { RuleTester } from "oxlint/plugins-dev";

import { noNestedEffectServiceYieldRule } from "./no-nested-effect-service-yield.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const error = { messageId: "nestedYield" };

tester.run("luxonis-rules/no-nested-effect-service-yield", noNestedEffectServiceYieldRule, {
  valid: [
    "Effect.gen(function* () { const store = yield* Store; return yield* store.find(); });",
    "Effect.gen(function* () { const http = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk); return http; });",
    "Effect.gen(function* () { const found = (yield* accounts.list).find((a) => a.id === id); return found; });",
  ],
  invalid: [
    { name: "nested method call", code: "Effect.gen(function* () { return yield* (yield* Store).find(); });", errors: [error] },
    { name: "nested property read", code: "Effect.gen(function* () { return (yield* Caller).email; });", errors: [error] },
    { name: "qualified service tag", code: "Effect.gen(function* () { return yield* (yield* Foo.Service).run(); });", errors: [error] },
  ],
});
