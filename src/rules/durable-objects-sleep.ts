import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

type ClassNode = ESTree.Class;

const extendsDurableObject = (node: ClassNode) => {
  const superClass = node.superClass;

  if (superClass === null) return false;

  if (superClass.type === "Identifier") return superClass.name === "DurableObject";

  return superClass.type === "MemberExpression" && !superClass.computed && superClass.property.type === "Identifier" && superClass.property.name === "DurableObject";
};

const calledName = (callee: ESTree.Expression | ESTree.Super) => {
  if (callee.type === "Identifier") return callee.name;

  if (callee.type === "MemberExpression" && !callee.computed && callee.property.type === "Identifier") return callee.property.name;

  return null;
};

export const durableObjectsSleepRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "A Durable Object class neither accepts a WebSocket without hibernation nor runs setInterval, since either keeps the object awake and billed while nobody uses it.",
    },
    messages: {
      accept:
        "`accept()` keeps this Durable Object in memory, billed for every second, for as long as the socket stays open. Accept the server end with `this.ctx.acceptWebSocket(server, tags)` and handle it in `webSocketMessage` and `webSocketClose`, so the object hibernates between messages.",
      interval:
        "`setInterval` keeps this Durable Object awake, billed for every second, until it is evicted. Schedule the next run with `this.ctx.storage.setAlarm(at)` and do the work in `alarm()`.",
    },
  },
  createOnce(context) {
    const classes: Array<boolean> = [];

    const enter = (node: ClassNode) => {
      classes.push(extendsDurableObject(node) || classes.at(-1) === true);
    };

    const leave = () => {
      classes.pop();
    };

    return {
      Program() {
        classes.length = 0;
      },
      ClassDeclaration: enter,
      "ClassDeclaration:exit": leave,
      ClassExpression: enter,
      "ClassExpression:exit": leave,
      CallExpression(node) {
        if (classes.at(-1) !== true) return;

        const name = calledName(node.callee);

        if (name === "setInterval") context.report({ node, messageId: "interval" });
        else if (name === "accept" && node.callee.type === "MemberExpression" && node.arguments.length === 0) context.report({ node, messageId: "accept" });
      },
    };
  },
});
