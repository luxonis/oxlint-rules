import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const DEFAULT_MAX = 700;

const STEP = 25;

function parseMax(raw: ReadonlyArray<unknown>) {
  const first = raw[0];

  if (typeof first !== "object" || first === null || !("max" in first)) return DEFAULT_MAX;

  const value = first.max;

  return typeof value === "number" && Number.isInteger(value) && value >= 1 ? value : DEFAULT_MAX;
}

export const fileStatementBudgetRule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Emit one diagnostic per 25 executable statements above a file budget so a ratchet blocks growth and locks in splits.",
    },
    schema: [
      {
        type: "object",
        properties: {
          max: { type: "integer", minimum: 1 },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      overBudget:
        "File has {{count}} executable statements (budget {{max}}, step {{step}}; bucket {{bucket}} of {{buckets}}). Split cohesive responsibilities into separate modules.",
    },
  },
  createOnce(context) {
    const counted: Array<ESTree.Node> = [];
    let ambientDepth = 0;

    const record = (node: ESTree.Node) => {
      if (ambientDepth === 0) counted.push(node);
    };

    return {
      Program() {
        counted.length = 0;
        ambientDepth = 0;
      },
      "Program:exit"() {
        const max = parseMax(context.options);
        const count = counted.length;

        if (count <= max) return;

        const buckets = Math.ceil((count - max) / STEP);

        for (let index = 0; index < buckets; index += 1) {
          const anchor = counted[max + index * STEP];

          if (anchor === undefined) continue;

          context.report({
            node: anchor,
            messageId: "overBudget",
            data: {
              count: String(count),
              max: String(max),
              step: String(STEP),
              bucket: String(index + 1),
              buckets: String(buckets),
            },
          });
        }
      },
      TSModuleDeclaration(node) {
        if (node.declare === true) ambientDepth += 1;
      },
      "TSModuleDeclaration:exit"(node) {
        if (node.declare === true) ambientDepth -= 1;
      },
      VariableDeclaration(node) {
        if (node.declare === true) ambientDepth += 1;
      },
      "VariableDeclaration:exit"(node) {
        if (node.declare === true) ambientDepth -= 1;
      },
      ClassDeclaration(node) {
        if (node.declare === true) {
          ambientDepth += 1;

          return;
        }

        record(node);
      },
      "ClassDeclaration:exit"(node) {
        if (node.declare === true) ambientDepth -= 1;
      },
      VariableDeclarator: record,
      ExpressionStatement: record,
      ReturnStatement: record,
      ThrowStatement: record,
      IfStatement: record,
      SwitchStatement: record,
      ForStatement: record,
      ForInStatement: record,
      ForOfStatement: record,
      WhileStatement: record,
      DoWhileStatement: record,
      TryStatement: record,
      BreakStatement: record,
      ContinueStatement: record,
      LabeledStatement: record,
      WithStatement: record,
      DebuggerStatement: record,
      FunctionDeclaration(node) {
        if (node.declare !== true) record(node);
      },
      MethodDefinition(node) {
        if (node.value.type === "FunctionExpression") record(node);
      },
      PropertyDefinition(node) {
        if (node.declare !== true && node.value !== null) record(node);
      },
      ExportDefaultDeclaration(node) {
        if (node.declaration.type !== "FunctionDeclaration" && node.declaration.type !== "ClassDeclaration") {
          record(node);
        }
      },
    };
  },
});
