import { RuleTester } from "oxlint/plugins-dev";

import { noClockWaitsRule } from "./no-clock-waits.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const poll = { messageId: "poll" };

const sleep = { messageId: "sleep" };

tester.run("luxonis-rules/no-clock-waits", noClockWaitsRule, {
  valid: [
    "await done.promise;",
    "await Deferred.await(released);",
    "const timer = setTimeout(() => controller.abort(), 1000);",
    "await new Promise((resolve) => server.once('listening', resolve));",
    "import { setTimeout } from 'node:timers'; setTimeout(() => {}, 10);",
    "it.effect('expires', () => Effect.gen(function* () { const fiber = yield* Effect.fork(Effect.sleep('1 hour')); yield* TestClock.adjust('1 hour'); }));",
  ],
  invalid: [
    { name: "expect.poll", code: "await expect.poll(() => calls.length).toBe(1);", errors: [poll] },
    { name: "vi.waitFor", code: "await vi.waitFor(() => expect(calls).toHaveLength(1), { timeout: 20_000 });", errors: [poll] },
    { name: "promise around setTimeout", code: "await new Promise((resolve) => setTimeout(resolve, 200));", errors: [sleep] },
    { name: "promise around a resolving callback", code: "await new Promise((r) => { globalThis.setTimeout(() => r(undefined), 50); });", errors: [sleep] },
    { name: "timers/promises under any name", code: "import { setTimeout as delay } from 'node:timers/promises'; await delay(2_000);", errors: [sleep] },
    { name: "a sleep in a helper counts too", code: "import { setTimeout } from 'node:timers/promises'; const settle = () => setTimeout(10);", errors: [sleep] },
    { name: "Effect.sleep on the live clock", code: "await Effect.runPromise(Effect.sleep('20 millis'));", errors: [sleep] },
    {
      name: "TestClock.withLive sleeps for real",
      code: "yield* TestClock.adjust('1 minute'); while (posted.length < 2) yield* TestClock.withLive(Effect.sleep('20 millis'));",
      errors: [sleep],
    },
    { name: "scheduler.wait", code: "await scheduler.wait(100);", errors: [sleep] },
  ],
});
