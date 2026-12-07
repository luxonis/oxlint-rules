import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

function isLiteralDefault(node: ESTree.Expression) {
  switch (node.type) {
    case "Literal":
      return node.value !== null;
    case "TemplateLiteral":
      return node.expressions.length === 0;
    case "ArrayExpression":
      return node.elements.length === 0;
    case "ObjectExpression":
      return node.properties.length === 0;
    case "UnaryExpression":
      return node.operator === "-" && node.argument.type === "Literal";
    default:
      return false;
  }
}

function isNullish(node: ESTree.Node): node is ESTree.LogicalExpression {
  return node.type === "LogicalExpression" && node.operator === "??";
}

export const noLiteralFallbackRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow inventing a value with `?? literal`, `|| literal` or a `??` ladder." },
    messages: {
      literal:
        "`{{operator}} {{fallback}}` invents a value for a missing one, so the gap never surfaces. Make the field required, give the Schema its default where the value enters, or handle the missing case by name.",
      ladder:
        "A `??` ladder guesses between sources. Decode the one source the value comes from, or model the alternatives as a union.",
    },
  },
  createOnce(context) {
    return {
      LogicalExpression(node) {
        if (node.operator === "&&") return;

        if (isNullish(node) && isNullish(node.left)) {
          if (!(isNullish(node.parent) && node.parent.left === node)) context.report({ node, messageId: "ladder" });

          return;
        }

        if (isNullish(node.parent) && node.parent.left === node && isNullish(node)) return;

        if (isLiteralDefault(node.right)) {
          context.report({
            node,
            messageId: "literal",
            data: { operator: node.operator, fallback: context.sourceCode.getText(node.right) },
          });
        }
      },
    };
  },
});
