import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const TEST_FUNCTIONS = new Set(["test", "it", "describe", "suite", "beforeAll", "beforeEach", "afterAll", "afterEach"]);

const FACTORY_MEMBERS = new Set(["each", "for", "extend", "scoped", "override"]);

const TIMEOUT_KEYS = new Set(["timeout", "testTimeout", "hookTimeout"]);

function keyName(property: ESTree.Node) {
  if (property.type !== "Property" || property.computed) return undefined;

  if (property.key.type === "Identifier") return property.key.name;

  return property.key.type === "Literal" ? String(property.key.value) : undefined;
}

function rootName(callee: ESTree.Node): string | undefined {
  if (callee.type === "Identifier") return callee.name;

  if (callee.type === "MemberExpression") return rootName(callee.object);

  return callee.type === "CallExpression" ? rootName(callee.callee) : undefined;
}

function memberNames(callee: ESTree.Node): ReadonlyArray<string> {
  if (callee.type === "MemberExpression") return [...memberNames(callee.object), ...(callee.property.type === "Identifier" ? [callee.property.name] : [])];

  return callee.type === "CallExpression" ? memberNames(callee.callee) : [];
}

function isTestCall(node: ESTree.CallExpression) {
  const root = rootName(node.callee);

  return root !== undefined && TEST_FUNCTIONS.has(root) && !memberNames(node.callee).some((name) => FACTORY_MEMBERS.has(name));
}

function isSetConfig(node: ESTree.CallExpression) {
  const callee = node.callee;

  return callee.type === "MemberExpression" && callee.object.type === "Identifier" && callee.object.name === "vi" && callee.property.type === "Identifier" && callee.property.name === "setConfig";
}

function isFunction(node: ESTree.Node | undefined) {
  return node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression";
}

export const noFlakeMaskingRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Fix slow or flaky tests at their cause instead of retrying them or raising their time limit." },
    messages: {
      retry: "A test that passes on a retry is a flake. Await the event it depends on instead of running it again.",
      timeout:
        "A raised time limit hides why the test is slow, and every CI run pays for it. Await events instead of polling or sleeping, and boot shared setup once in `beforeAll`.",
    },
  },
  createOnce(context) {
    function inspect(options: ESTree.Node | undefined) {
      if (options?.type !== "ObjectExpression") return;

      for (const property of options.properties) {
        const key = keyName(property);

        if (key === "retry") context.report({ node: property, messageId: "retry" });
        else if (key !== undefined && TIMEOUT_KEYS.has(key)) context.report({ node: property, messageId: "timeout" });
      }
    }

    return {
      Property(node) {
        if (keyName(node) === "test" && node.parent.type === "ObjectExpression" && node.parent.parent?.type === "CallExpression") inspect(node.value);
      },
      CallExpression(node) {
        if (isSetConfig(node)) {
          inspect(node.arguments[0]);

          return;
        }

        if (!isTestCall(node)) return;

        for (const argument of node.arguments) inspect(argument);
        const last = node.arguments.at(-1);

        if (last !== undefined && last.type !== "ObjectExpression" && !isFunction(last) && isFunction(node.arguments.at(-2))) context.report({ node: last, messageId: "timeout" });
      },
    };
  },
});
