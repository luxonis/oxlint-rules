import { RuleTester } from "oxlint/plugins-dev";

import { noWeakAssertionsRule } from "./no-weak-assertions.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const weak = { messageId: "weak" };

tester.run("luxonis-rules/no-weak-assertions", noWeakAssertionsRule, {
  valid: [
    "expect(user).toEqual({ id: 1 });",
    "expect(result).toBe(true);",
    "expect(value).toBeNull();",
    "expect(() => run()).toThrow(NotFound);",
    "expect(count).toBeGreaterThan(2);",
  ],
  invalid: [
    { name: "defined", code: "expect(user).toBeDefined();", errors: [weak] },
    { name: "truthy", code: "expect(user).toBeTruthy();", errors: [weak] },
    { name: "falsy", code: "expect(error).toBeFalsy();", errors: [weak] },
    { name: "not null", code: "expect(user).not.toBeNull();", errors: [weak] },
    { name: "not undefined", code: "expect(user).not.toBeUndefined();", errors: [weak] },
    { name: "not throw", code: "expect(() => run()).not.toThrow();", errors: [weak] },
    { name: "non-empty", code: "expect(rows.length).toBeGreaterThan(0);", errors: [weak] },
  ],
});
