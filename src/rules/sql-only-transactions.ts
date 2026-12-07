import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const PROMISE_BRIDGES = new Set(["tryPromise", "promise"]);

function isNamed(node: ESTree.Node, name: string) {
  return node.type === "Identifier" && node.name === name;
}

function memberName(node: ESTree.Node) {
  return node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier" ? node.property.name : undefined;
}

function wrapsInTransaction(call: ESTree.Node, child: ESTree.Node) {
  if (call.type !== "CallExpression") return false;

  if (memberName(call.callee) === "withTransaction") return call.arguments.some((argument) => argument === child);

  return call.callee.type === "MemberExpression" && memberName(call.callee) === "pipe" && call.callee === child
    ? call.arguments.some((argument) => memberName(argument) === "withTransaction")
    : false;
}

function insideTransaction(node: ESTree.Node) {
  for (let child = node, parent = node.parent; parent !== null; child = parent, parent = parent.parent) {
    if (wrapsInTransaction(parent, child)) return true;
  }

  return false;
}

function leavesTheDatabase(node: ESTree.CallExpression) {
  const callee = node.callee;

  if (isNamed(callee, "fetch")) return true;
  const bridge = memberName(callee);

  return callee.type === "MemberExpression" && isNamed(callee.object, "Effect") && bridge !== undefined && PROMISE_BRIDGES.has(bridge);
}

export const sqlOnlyTransactionsRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow promises and fetches inside a SQL transaction, which hold a pooled database connection while they wait." },
    messages: {
      outside:
        "A transaction holds its pooled database connection until it commits. Do this call before `withTransaction` opens and pass its result in.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (leavesTheDatabase(node) && insideTransaction(node)) context.report({ node, messageId: "outside" });
      },
      AwaitExpression(node) {
        if (insideTransaction(node)) context.report({ node, messageId: "outside" });
      },
    };
  },
});
