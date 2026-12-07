import { RuleTester } from "oxlint/plugins-dev";

import { noLiteralFallbackRule } from "./no-literal-fallback.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const literal = { messageId: "literal" };

const ladder = { messageId: "ladder" };

tester.run("luxonis-rules/no-literal-fallback", noLiteralFallbackRule, {
  valid: [
    "const value = input ?? fallback;",
    "const value = row.link ?? undefined;",
    "const value = row.link ?? null;",
    "const ready = loaded && 0;",
    "groups[key] ??= [];",
  ],
  invalid: [
    { name: "zero", code: "const total = row.cost ?? 0;", errors: [literal] },
    { name: "empty string", code: "const name = user.name ?? '';", errors: [literal] },
    { name: "empty template", code: "const name = user.name ?? ``;", errors: [literal] },
    { name: "empty array", code: "const items = page.items ?? [];", errors: [literal] },
    { name: "empty object", code: "const meta = row.meta ?? {};", errors: [literal] },
    { name: "negative number", code: "const index = found ?? -1;", errors: [literal] },
    { name: "or with literal", code: "const label = title || 'Untitled';", errors: [literal] },
    { name: "ladder", code: "const cost = a.cost ?? a.estimate ?? 0;", errors: [ladder] },
    { name: "long ladder reports once", code: "const cost = a ?? b ?? c ?? d;", errors: [ladder] },
  ],
});
