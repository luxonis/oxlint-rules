import { RuleTester } from "oxlint/plugins-dev";

import { noJsonParseRule } from "./no-json-parse.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const error = { messageId: "jsonParse" };

const bodyError = { messageId: "bodyJson" };

tester.run("luxonis-rules/no-json-parse", noJsonParseRule, {
  valid: [
    "const text = JSON.stringify(value);",
    "const JSON = { parse: (text: string) => text.length }; JSON.parse(input);",
    "const decoded = Schema.decodeUnknownEffect(Schema.fromJsonString(User))(input);",
    "const { stringify } = JSON;",
    "return Response.json({ ok: true });",
    "const text = await response.text();",
  ],
  invalid: [
    { name: "direct call", code: "const value = JSON.parse(text);", errors: [error] },
    { name: "computed call", code: 'const value = JSON["parse"](text);', errors: [error] },
    { name: "cast result", code: "const user = JSON.parse(text) as User;", errors: [error] },
    { name: "passed as a callback", code: "const values = lines.map(JSON.parse);", errors: [error] },
    { name: "through globalThis", code: "const value = globalThis.JSON.parse(text);", errors: [error] },
    { name: "destructured", code: "const { parse } = JSON; parse(text);", errors: [error] },
    { name: "untyped body read", code: "const user: User = await response.json();", errors: [bodyError] },
  ],
});
