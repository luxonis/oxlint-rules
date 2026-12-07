import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const DEFAULT_WRAPPERS = ["lazyWebHandler"] as const;

const isToWebHandler = (callee: ESTree.Expression | ESTree.Super) =>
  callee.type === "MemberExpression" &&
  !callee.computed &&
  callee.object.type === "Identifier" &&
  callee.object.name === "HttpRouter" &&
  callee.property.type === "Identifier" &&
  callee.property.name === "toWebHandler";

const parseWrappers = (raw: ReadonlyArray<unknown>) => {
  const first = raw[0];

  if (typeof first !== "object" || first === null) return new Set<string>(DEFAULT_WRAPPERS);

  const rawWrappers = "wrappers" in first ? first.wrappers : undefined;

  return Array.isArray(rawWrappers) && rawWrappers.every((item): item is string => typeof item === "string")
    ? new Set<string>(rawWrappers)
    : new Set<string>(DEFAULT_WRAPPERS);
};

const isAllowedWrapperCall = (node: ESTree.CallExpression, wrappers: ReadonlySet<string>) =>
  node.callee.type === "Identifier" && wrappers.has(node.callee.name);

const isExemptFile = (filename: string) => {
  const normalized = `/${filename.replaceAll("\\", "/").replace(/^\/+/, "")}`;

  return (
    /\/scripts\//u.test(normalized) ||
    /\/test\//u.test(normalized) ||
    /\.test\.tsx?$/u.test(normalized) ||
    /\.test-[^/]+\.ts$/u.test(normalized)
  );
};

export const noPerRequestWebHandlerRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Build HttpRouter.toWebHandler at module scope or inside a lazy initializer instead of compiling routes per request.",
    },
    schema: [
      {
        type: "object",
        properties: {
          wrappers: { type: "array", items: { type: "string" } },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      perRequest:
        "Build `HttpRouter.toWebHandler` at module scope or inside {{wrappers}} and pass per-request bindings through a `Context.Service`, rather than compiling routes inside a function.",
    },
  },
  createOnce(context) {
    const stack: Array<ESTree.Node> = [];

    const isAllowedScope = (wrappers: ReadonlySet<string>) => {
      const functions = stack.filter(
        (node) =>
          node.type === "FunctionDeclaration" ||
          node.type === "FunctionExpression" ||
          node.type === "ArrowFunctionExpression",
      );

      if (functions.length === 0) return true;

      if (functions.length !== 1) return false;

      const fn = functions[0];

      if (fn === undefined) return false;

      const fnIndex = stack.indexOf(fn);
      const parent = fnIndex > 0 ? stack[fnIndex - 1] : undefined;

      return parent?.type === "CallExpression" && isAllowedWrapperCall(parent, wrappers) && parent.arguments[0] === fn;
    };

    const push = (node: ESTree.Node) => {
      stack.push(node);
    };

    const pop = () => {
      stack.pop();
    };

    return {
      Program() {
        stack.length = 0;
      },
      CallExpression(node) {
        if (isToWebHandler(node.callee) && !isExemptFile(context.filename)) {
          const wrappers = parseWrappers(context.options);

          if (!isAllowedScope(wrappers)) {
            const label = wrappers.size === 0
              ? "a lazy module-scope initializer"
              : [...wrappers].map((name) => `\`${name}(() => ...)\``).join(" or ");

            context.report({ node, messageId: "perRequest", data: { wrappers: label } });
          }
        }

        stack.push(node);
      },
      "CallExpression:exit": pop,
      FunctionDeclaration: push,
      "FunctionDeclaration:exit": pop,
      FunctionExpression: push,
      "FunctionExpression:exit": pop,
      ArrowFunctionExpression: push,
      "ArrowFunctionExpression:exit": pop,
    };
  },
});
