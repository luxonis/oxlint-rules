import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const isEffectDie = (callee: ESTree.Expression) =>
  callee.type === "MemberExpression"
  && !callee.computed
  && callee.object.type === "Identifier"
  && callee.object.name === "Effect"
  && callee.property.type === "Identifier"
  && callee.property.name === "die";

const isStringLiteralOrTemplate = (node: ESTree.Argument) =>
  node.type === "TemplateLiteral"
  || (node.type === "Literal" && node.raw !== undefined && node.raw !== null && (node.raw.startsWith("\"") || node.raw.startsWith("'")));

export const noEffectDieStringRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Require Error instances in Effect.die so defects preserve stack traces.",
    },
    messages: {
      dieString: "Pass `new Error(...)` to `Effect.die` instead of a bare string so defects preserve a stack trace.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        const first = node.arguments[0];

        if (isEffectDie(node.callee) && first !== undefined && isStringLiteralOrTemplate(first)) {
          context.report({ node: first, messageId: "dieString" });
        }
      },
    };
  },
});
