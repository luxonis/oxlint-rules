import { RuleTester } from "oxlint/plugins-dev";

import { noExplainingCommentsRule } from "./no-explaining-comments.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const explains = { messageId: "explains" };

tester.run("luxonis-rules/no-explaining-comments", noExplainingCommentsRule, {
  valid: [
    "// SAFETY: the decoder above checked the tag.\nconst user = value as User;",
    "// SAFETY: the decoder above checked the tag,\n// so the cast keeps the narrowed type.\nconst user = value as User;",
    "// oxlint-disable-next-line no-console -- the CLI's output\nconsole.log(text);",
    "// @ts-expect-error the fixture omits a required field\nrun({});",
    "// @effect-diagnostics-next-line processEnvInEffect:off\nconst path = process.env.PATH;",
    "// @effect-diagnostics processEnvInEffect:off globalFetchInEffect:warning\nconst path = process.env.PATH;",
    "// See https://developers.cloudflare.com/workers/platform/limits/\nconst limit = 3;",
    "// https://developers.cloudflare.com/workers/platform/limits/\nconst batch = 50;",
    "/** ([limits](https://developers.cloudflare.com/workers/platform/limits/)) */\nexport const limit = 3;",
    "// https://developers.cloudflare.com/workers/platform/limits/\n// https://developers.cloudflare.com/workers/platform/storage-options/\nconst batch = 50;",
    "/// <reference types=\"vite/client\" />\nconst x = 1;",
    "const handler = /* @__PURE__ */ create();",
    "#!/usr/bin/env node\nconst a = 1;",
  ],
  invalid: [
    { name: "line comment", code: "// Load the user first.\nconst user = load();", errors: [explains] },
    { name: "adjacent lines count once", code: "// Load the user first,\n// then the team.\nconst user = load();", errors: [explains] },
    { name: "separated lines count apart", code: "// One.\nconst a = 1;\n// Two.\nconst b = 2;", errors: [explains, explains] },
    {
      name: "prose beside an Effect diagnostics directive",
      code: "// @effect-diagnostics-next-line processEnvInEffect:off -- the child inherits PATH\nconst path = process.env.PATH;",
      errors: [explains],
    },
    { name: "doc comment", code: "/** Loads the user. */\nexport function load() {}", errors: [explains] },
    {
      name: "prose beside a URL",
      code: "// Cloudflare caps a Worker's subrequests: https://developers.cloudflare.com/workers/platform/limits/\nconst batch = 50;",
      errors: [explains],
    },
    { name: "prose on a line beside a link", code: "// https://developers.cloudflare.com/workers/platform/limits/\n// Load the user first.\nconst user = load();", errors: [explains] },
  ],
});
