import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const WEAK = new Set(["toBeDefined", "toBeTruthy", "toBeFalsy"]);

const WEAK_NEGATED = new Set(["toBeNull", "toBeUndefined", "toThrow"]);

function isNegated(member: ESTree.MemberExpression) {
  const object = member.object;

  return object.type === "MemberExpression" && object.property.type === "Identifier" && object.property.name === "not";
}

function isZero(node: ESTree.Node | undefined) {
  return node?.type === "Literal" && node.value === 0;
}

export const noWeakAssertionsRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow assertions that pass for almost any value." },
    messages: {
      weak: "`{{matcher}}` passes for almost any value, so the test proves little. Assert the exact value with `toEqual` or `toBe`.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        const callee = node.callee;

        if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") return;
        const name = callee.property.name;

        const weak =
          (WEAK.has(name) && node.arguments.length === 0) ||
          (WEAK_NEGATED.has(name) && node.arguments.length === 0 && isNegated(callee)) ||
          (name === "toBeGreaterThan" && isZero(node.arguments[0]));

        if (weak) context.report({ node, messageId: "weak", data: { matcher: isNegated(callee) ? `not.${name}` : name } });
      },
    };
  },
});
