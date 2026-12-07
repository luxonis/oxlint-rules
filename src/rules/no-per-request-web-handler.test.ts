import { RuleTester } from "oxlint/plugins-dev";

import { noPerRequestWebHandlerRule } from "./no-per-request-web-handler.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const perRequest = { messageId: "perRequest" };

tester.run("luxonis-rules/no-per-request-web-handler", noPerRequestWebHandlerRule, {
  valid: [
    {
      filename: "apps/files/src/http.ts",
      code: "const handler = lazyWebHandler(() => HttpRouter.toWebHandler(routes, { disableLogger: true }));",
    },
    {
      filename: "apps/files/src/http.ts",
      code: "const handler = HttpRouter.toWebHandler(routes, { disableLogger: true });",
    },
    {
      filename: "apps/files/src/http.test.ts",
      code: "const make = () => HttpRouter.toWebHandler(routes, { disableLogger: true });",
    },
    {
      filename: "apps/files/src/http.ts",
      options: [{ wrappers: ["createLazyHandler"] }],
      code: "const handler = createLazyHandler(() => HttpRouter.toWebHandler(routes));",
    },
  ],
  invalid: [
    {
      name: "toWebHandler inside a helper factory function",
      filename: "apps/calls/src/http.ts",
      code: "export const readHandler = (services: Layer) => HttpRouter.toWebHandler(routes(services));",
      errors: [perRequest],
    },
    {
      name: "toWebHandler inside default export fetch arrow",
      filename: "apps/calls/src/worker.ts",
      code: "export default { fetch: async (request: Request, env: Env) => { const h = HttpRouter.toWebHandler(routes(env)); return h.handler(request); } };",
      errors: [perRequest],
    },
    {
      name: "toWebHandler inside nested lazyWebHandler inside fetch",
      filename: "apps/calls/src/worker.ts",
      code: "export default { fetch: (request: Request) => lazyWebHandler(() => HttpRouter.toWebHandler(routes))(request, ctx) };",
      errors: [perRequest],
    },
  ],
});
