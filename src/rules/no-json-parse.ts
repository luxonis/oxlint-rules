import { defineRule } from "@oxlint/plugins";

import type { ESTree, Scope, SourceCode } from "@oxlint/plugins";

const GLOBAL_OBJECTS = new Set(["globalThis", "window", "self"]);

function isBoundInScope(sourceCode: SourceCode, identifier: ESTree.IdentifierReference) {
  for (let scope: Scope | null = sourceCode.getScope(identifier); scope !== null; scope = scope.upper) {
    const variable = scope.set.get(identifier.name);

    if (variable !== undefined) return variable.defs.length > 0;
  }

  return false;
}

function isGlobalName(sourceCode: SourceCode, identifier: ESTree.IdentifierReference) {
  if (sourceCode.isGlobalReference(identifier)) return true;

  return !isBoundInScope(sourceCode, identifier);
}

function readsProperty(node: ESTree.MemberExpression, name: string) {
  const property = node.property;

  return node.computed
    ? property.type === "Literal" && property.value === name
    : property.type === "Identifier" && property.name === name;
}

function isGlobalJson(sourceCode: SourceCode, expression: ESTree.Expression) {
  if (expression.type === "Identifier") return expression.name === "JSON" && isGlobalName(sourceCode, expression);

  if (expression.type !== "MemberExpression" || !readsProperty(expression, "JSON")) return false;
  const object = expression.object;

  return object.type === "Identifier" && GLOBAL_OBJECTS.has(object.name) && isGlobalName(sourceCode, object);
}

export const noJsonParseRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Disallow JSON.parse and untyped .json() body reads; decode JSON text with a Schema at its boundary.",
    },
    messages: {
      jsonParse:
        "`JSON.parse` returns `any`, which discards the value's contract. Decode it where it enters with `Schema.decodeUnknownEffect(Schema.fromJsonString(YourSchema))`.",
      bodyJson:
        "`.json()` resolves to `any`, which discards the body's contract. Read `.text()` and decode it with `Schema.fromJsonString(YourSchema)`, or use `HttpClientResponse.schemaBodyJson`.",
    },
  },
  createOnce(context) {
    return {
      MemberExpression(node) {
        if (readsProperty(node, "parse") && isGlobalJson(context.sourceCode, node.object)) {
          context.report({ node, messageId: "jsonParse" });
        }
      },
      VariableDeclarator(node) {
        if (node.id.type !== "ObjectPattern" || node.init === null || !isGlobalJson(context.sourceCode, node.init)) return;

        const takesParse = node.id.properties.some(
          (property) =>
            property.type === "Property" &&
            (property.computed
              ? property.key.type === "Literal" && property.key.value === "parse"
              : property.key.type === "Identifier" && property.key.name === "parse"),
        );

        if (takesParse) context.report({ node, messageId: "jsonParse" });
      },
      CallExpression(node) {
        const callee = node.callee;

        if (callee.type === "MemberExpression" && readsProperty(callee, "json") && node.arguments.length === 0) {
          context.report({ node, messageId: "bodyJson" });
        }
      },
    };
  },
});
