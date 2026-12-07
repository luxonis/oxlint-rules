import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const isServiceReference = (argument: ESTree.Expression | null) => {
  if (argument === null) return false;

  if (argument.type === "Identifier") return /^[A-Z]/u.test(argument.name);

  if (argument.type === "MemberExpression" && !argument.computed && argument.property.type === "Identifier") {
    return /^[A-Z]/u.test(argument.property.name);
  }

  return false;
};

const isPipeMember = (node: ESTree.MemberExpression) =>
  !node.computed && node.property.type === "Identifier" && node.property.name === "pipe";

export const noNestedEffectServiceYieldRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Bind Effect services to a named variable before calling methods or reading properties in Effect.gen.",
    },
    messages: {
      nestedYield: "Bind the Effect service to a named variable first (`const service = yield* Service`) instead of `(yield* Service).member`.",
    },
  },
  createOnce(context) {
    return {
      MemberExpression(node) {
        if (isPipeMember(node)) return;

        if (node.object.type === "YieldExpression" && node.object.delegate && isServiceReference(node.object.argument)) {
          context.report({ node, messageId: "nestedYield" });
        }
      },
    };
  },
});
