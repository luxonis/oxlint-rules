import { RuleTester } from "oxlint/plugins-dev";

import { noGlobalPatchingRule } from "./no-global-patching.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const global = { messageId: "global" };

const mock = { messageId: "mock" };

tester.run("luxonis-rules/no-global-patching", noGlobalPatchingRule, {
  valid: [
    "const fetch: typeof globalThis.fetch = async () => new Response('ok'); await handler(request, { fetch });",
    "const log = vi.spyOn(console, 'log'); run(); expect(log).toHaveBeenCalledWith('done');",
    "const env = { ...process.env, HOME: home }; spawn('git', [], { env });",
    "const now = Date.now();",
    "state.fetch = fakeFetch;",
    "const upstream = vi.fn(async () => new Response('ok')); await handler(request, { fetch: upstream });",
  ],
  invalid: [
    { name: "globalThis.fetch", code: "globalThis.fetch = async () => new Response('ok');", errors: [global] },
    { name: "Date.now", code: "Date.now = () => at;", errors: [global] },
    { name: "a global's nested member", code: "window.location.href = 'https://example.com';", errors: [global] },
    { name: "an environment variable", code: "process.env.DATABASE_URL = url;", errors: [global] },
    { name: "deleting an environment variable", code: "delete process.env.DATABASE_URL;", errors: [global] },
    { name: "Object.assign onto the environment", code: "Object.assign(process.env, { HOME: home });", errors: [global] },
    { name: "defineProperty on window", code: "Object.defineProperty(window, 'matchMedia', { value: () => ({}) });", errors: [global] },
    { name: "vi.stubGlobal", code: "vi.stubGlobal('fetch', vi.fn());", errors: [global] },
    { name: "vi.stubEnv", code: "vi.stubEnv('HOME', home);", errors: [global] },
    { name: "a spy that replaces behavior", code: "vi.spyOn(console, 'log').mockImplementation(() => undefined);", errors: [mock] },
    { name: "a spy with a canned value", code: "vi.spyOn(clock, 'now').mockReturnValue(5);", errors: [mock] },
  ],
});
