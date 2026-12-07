import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

type FunctionNode = ESTree.ArrowFunctionExpression | ESTree.Function;

function unwrapped(expression: ESTree.Expression): ESTree.Expression {
  if (
    expression.type === "ParenthesizedExpression" ||
    expression.type === "TSAsExpression" ||
    expression.type === "TSSatisfiesExpression" ||
    expression.type === "TSNonNullExpression" ||
    expression.type === "TSTypeAssertion"
  ) {
    return unwrapped(expression.expression);
  }

  return expression;
}

function onlyReturned(node: FunctionNode) {
  const body = node.body;

  if (body === null) return null;

  if (body.type !== "BlockStatement") return body;
  const [statement, ...rest] = body.body;

  if (statement?.type !== "ReturnStatement" || rest.length > 0) return null;

  return statement.argument;
}

function isInferenceHelper(node: FunctionNode) {
  return node.typeParameters?.params.some((parameter) => parameter.constraint !== null) === true;
}

export const noIdentityFunctionsRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow functions that return their only parameter unchanged or only re-type it.",
    },
    messages: {
      identity:
        "This function returns its parameter unchanged. Use the value directly, check its type with `satisfies`, parse it with a Schema, or pass `Function.identity` where a callback is required.",
    },
  },
  createOnce(context) {
    const check = (node: FunctionNode) => {
      const [parameter, ...rest] = node.params;

      if (parameter?.type !== "Identifier" || rest.length > 0 || isInferenceHelper(node)) return;
      const returned = onlyReturned(node);

      if (returned === null) return;
      const value = unwrapped(returned);

      if (value.type === "Identifier" && value.name === parameter.name) {
        context.report({ node, messageId: "identity" });
      }
    };

    return {
      ArrowFunctionExpression: check,
      FunctionDeclaration: check,
      FunctionExpression: check,
    };
  },
});
