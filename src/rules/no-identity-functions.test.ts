import { RuleTester } from "oxlint/plugins-dev";

import { noIdentityFunctionsRule } from "./no-identity-functions.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const error = { messageId: "identity" };

tester.run("luxonis-rules/no-identity-functions", noIdentityFunctionsRule, {
  valid: [
    "const first = (rows: ReadonlyArray<Row>) => rows[0];",
    "const trim = (value: string) => value.trim();",
    "const pick = (left: number, right: number) => left;",
    "const defined = <const T extends Config>(config: T) => config;",
    "const read = ({ value }: Box) => value;",
    "function log(value: string) { console.log(value); return value; }",
  ],
  invalid: [
    { name: "arrow", code: "const same = (value) => value;", errors: [error] },
    {
      name: "typed test helper",
      code: "const slackMember = (fields: SlackMember): SlackMember => fields;",
      errors: [error],
    },
    { name: "cast wrapper", code: "const asUser = (value: unknown) => value as User;", errors: [error] },
    { name: "block body", code: "function same(value: string) { return value; }", errors: [error] },
    { name: "callback", code: "items.map((item) => item);", errors: [error] },
    { name: "unconstrained generic", code: "const same = <T,>(value: T): T => value;", errors: [error] },
  ],
});
