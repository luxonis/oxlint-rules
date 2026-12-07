import { RuleTester } from "oxlint/plugins-dev";

import { noFlakeMaskingRule } from "./no-flake-masking.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const retry = { messageId: "retry" };

const timeout = { messageId: "timeout" };

tester.run("luxonis-rules/no-flake-masking", noFlakeMaskingRule, {
  valid: [
    "test('a', async () => {});",
    "it.effect('a', () => Effect.void);",
    "test.each([1, 2])('a %i', async () => {}, 5_000);",
    "const client = HttpClient.make({ timeout: 5_000 });",
    "await fetchWithTimeout(url, { timeout: 1_000 });",
    "export default defineConfig({ test: { include: ['**/*.test.ts'] } });",
  ],
  invalid: [
    { name: "number after the body", code: "test('a', async () => {}, 60_000);", errors: [timeout] },
    { name: "named limit after the body", code: "it('a', async () => {}, workerTimeout);", errors: [timeout] },
    { name: "hook limit", code: "beforeAll(async () => {}, 120_000);", errors: [timeout] },
    { name: "options object", code: "test('a', { timeout: 10_000 }, async () => {});", errors: [timeout] },
    { name: "effect test", code: "it.effect('a', () => Effect.void, { timeout: 30_000 });", errors: [timeout] },
    { name: "retry option", code: "test('a', { retry: 2 }, async () => {});", errors: [retry] },
    { name: "vi.setConfig", code: "vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });", errors: [timeout, timeout] },
    { name: "vitest config", code: "export default defineConfig({ test: { testTimeout: 30_000, retry: 1 } });", errors: [timeout, retry] },
  ],
});
