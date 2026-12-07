import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const GLOBALS = new Set(["globalThis", "window", "self", "global"]);

const PATCHED_MEMBERS: ReadonlyArray<readonly [string, string]> = [
  ["Date", "now"],
  ["Math", "random"],
  ["performance", "now"],
  ["process", "env"],
];

const STUBS = new Set(["stubGlobal", "stubEnv"]);

const MOCKS = new Set(["mockImplementation", "mockImplementationOnce", "mockReturnValue", "mockReturnValueOnce", "mockResolvedValue", "mockResolvedValueOnce", "mockRejectedValue", "mockRejectedValueOnce"]);

function rootOf(node: ESTree.Node): ESTree.Node {
  return node.type === "MemberExpression" ? rootOf(node.object) : node;
}

function isNamedMember(node: ESTree.Node, object: string, property: string) {
  return node.type === "MemberExpression" && !node.computed && node.object.type === "Identifier" && node.object.name === object && node.property.type === "Identifier" && node.property.name === property;
}

function patchesGlobal(target: ESTree.Node) {
  if (target.type !== "MemberExpression") return false;
  const root = rootOf(target);

  if (root.type === "Identifier" && GLOBALS.has(root.name)) return true;

  for (let member: ESTree.Node = target; member.type === "MemberExpression"; member = member.object) {
    if (PATCHED_MEMBERS.some(([object, property]) => isNamedMember(member, object, property))) return true;
  }

  return false;
}

function isSpy(node: ESTree.Node) {
  return node.type === "CallExpression" && isNamedMember(node.callee, "vi", "spyOn");
}

export const noGlobalPatchingRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow tests that replace globals or a dependency's behavior instead of passing a fake through the code's own seam." },
    messages: {
      global:
        "Patching a global leaks into every test that shares the worker and hides which dependency the code really has. Pass the fake in where the code takes the dependency (a `fetch` parameter, an `HttpClient` or `Clock` layer, a `ConfigProvider`).",
      mock: "Replacing a dependency's behavior with `{{name}}` tests the replacement. Observe with a plain spy, or pass a fake through the code's own seam.",
    },
  },
  createOnce(context) {
    return {
      AssignmentExpression(node) {
        if (patchesGlobal(node.left)) context.report({ node, messageId: "global" });
      },
      UnaryExpression(node) {
        if (node.operator === "delete" && patchesGlobal(node.argument)) context.report({ node, messageId: "global" });
      },
      CallExpression(node) {
        const callee = node.callee;

        if (callee.type !== "MemberExpression" || callee.computed || callee.property.type !== "Identifier") return;
        const name = callee.property.name;

        if (callee.object.type === "Identifier" && callee.object.name === "vi" && STUBS.has(name)) {
          context.report({ node, messageId: "global" });

          return;
        }

        if (isNamedMember(callee, "Object", "defineProperty") || isNamedMember(callee, "Object", "assign")) {
          const [target] = node.arguments;

          if (target !== undefined && ((target.type === "Identifier" && GLOBALS.has(target.name)) || patchesGlobal(target))) context.report({ node, messageId: "global" });

          return;
        }

        if (MOCKS.has(name) && isSpy(callee.object)) context.report({ node, messageId: "mock", data: { name } });
      },
    };
  },
});
