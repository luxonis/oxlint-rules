import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const isEffectCall = (callee: ESTree.Expression, method: string) =>
  callee.type === "MemberExpression"
  && !callee.computed
  && callee.object.type === "Identifier"
  && callee.object.name === "Effect"
  && callee.property.type === "Identifier"
  && callee.property.name === method;

const succeedArgument = (body: ESTree.ArrowFunctionExpression["body"]) => {
  if (body.type !== "CallExpression" || !isEffectCall(body.callee, "succeed") || body.arguments.length !== 1) return null;

  const first = body.arguments[0];

  return first === undefined ? null : first;
};

export const noEffectCatchSucceedRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Prefer Effect.catch(Effect.succeed) or Effect.orElseSucceed over redundant Effect.catch lambdas.",
    },
    messages: {
      useMerge: "Use `Effect.catch(Effect.succeed)` instead of `Effect.catch((value) => Effect.succeed(value))`.",
      useOrElseSucceed: "Use `Effect.orElseSucceed(() => value)` instead of `Effect.catch(() => Effect.succeed(value))`.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (!isEffectCall(node.callee, "catch")) return;

        let handler: ESTree.Argument | undefined;

        if (node.arguments.length === 1) handler = node.arguments[0];
        else if (node.arguments.length === 2) handler = node.arguments[1];

        if (handler === undefined || handler.type !== "ArrowFunctionExpression") return;

        const arg = succeedArgument(handler.body);

        if (arg === null) return;

        if (handler.params.length === 0) {
          context.report({ node, messageId: "useOrElseSucceed" });

          return;
        }

        const param = handler.params[0];

        if (handler.params.length === 1 && param !== undefined && param.type === "Identifier") {
          if (arg.type === "Identifier" && arg.name === param.name) {
            context.report({ node, messageId: "useMerge" });

            return;
          }

          if (param.name.startsWith("_")) {
            context.report({ node, messageId: "useOrElseSucceed" });
          }
        }
      },
    };
  },
});
