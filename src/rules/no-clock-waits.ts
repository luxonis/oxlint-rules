import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const TIMER_MODULES = new Set(["node:timers/promises", "timers/promises"]);

const GLOBALS = new Set(["globalThis", "window", "self", "global"]);

const POLLS: ReadonlyArray<readonly [string, string]> = [
  ["expect", "poll"],
  ["vi", "waitFor"],
  ["vi", "waitUntil"],
];

function isMember(node: ESTree.Node, object: string, property: string) {
  return (
    node.type === "MemberExpression" &&
    !node.computed &&
    node.object.type === "Identifier" &&
    node.object.name === object &&
    node.property.type === "Identifier" &&
    node.property.name === property
  );
}

function isSetTimeout(node: ESTree.Node) {
  return (node.type === "Identifier" && node.name === "setTimeout") || [...GLOBALS].some((global) => isMember(node, global, "setTimeout"));
}

function onlyExpression(body: ESTree.Node | null) {
  if (body === null) return undefined;

  if (body.type !== "BlockStatement") return body;
  const [statement, ...rest] = body.body;

  return statement?.type === "ExpressionStatement" && rest.length === 0 ? statement.expression : undefined;
}

function callsName(node: ESTree.Node | undefined, name: string) {
  if (node === undefined) return false;

  if (node.type === "Identifier") return node.name === name;

  if (node.type !== "ArrowFunctionExpression" && node.type !== "FunctionExpression") return false;
  const called = onlyExpression(node.body);

  return called?.type === "CallExpression" && called.callee.type === "Identifier" && called.callee.name === name;
}

function resolvesOnTimer(node: ESTree.NewExpression) {
  const [executor] = node.arguments;

  if (executor === undefined || (executor.type !== "ArrowFunctionExpression" && executor.type !== "FunctionExpression")) return false;
  const [resolve] = executor.params;

  if (resolve?.type !== "Identifier") return false;
  const scheduled = onlyExpression(executor.body);

  return scheduled?.type === "CallExpression" && isSetTimeout(scheduled.callee) && callsName(scheduled.arguments[0], resolve.name);
}

function insideLiveClock(node: ESTree.Node) {
  for (let current = node.parent; current !== null; current = current.parent) {
    if (current.type === "CallExpression" && isMember(current.callee, "TestClock", "withLive")) return true;
  }

  return false;
}

export const noClockWaitsRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow tests that wait on the clock instead of on the event they depend on." },
    messages: {
      poll: "`{{name}}` re-checks until a deadline, so a slow machine fails it and a fast one waits anyway. Await the event: a promise the fake resolves when it records the call, a `Deferred`, or the message the system pushes.",
      sleep:
        "A fixed sleep guesses how long real work takes. Await the operation or a signal it emits (a `Deferred`, a fake's recorded call), or move time with `TestClock.adjust` or `vi.useFakeTimers()`.",
    },
  },
  createOnce(context) {
    const timers = new Set<string>();
    const effectSleeps: Array<ESTree.CallExpression> = [];
    let adjustsTestClock = false;

    return {
      Program() {
        timers.clear();
        effectSleeps.length = 0;
        adjustsTestClock = false;
      },
      ImportDeclaration(node) {
        if (!TIMER_MODULES.has(node.source.value)) return;

        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") continue;
          const imported = specifier.imported.type === "Identifier" ? specifier.imported.name : specifier.imported.value;

          if (imported === "setTimeout") timers.add(specifier.local.name);
        }
      },
      NewExpression(node) {
        if (node.callee.type === "Identifier" && node.callee.name === "Promise" && resolvesOnTimer(node)) context.report({ node, messageId: "sleep" });
      },
      CallExpression(node) {
        const callee = node.callee;

        const poll = POLLS.find(([object, property]) => isMember(callee, object, property));

        if (poll !== undefined) {
          context.report({ node, messageId: "poll", data: { name: poll.join(".") } });

          return;
        }

        if (isMember(callee, "TestClock", "adjust") || isMember(callee, "TestClock", "setTime")) adjustsTestClock = true;

        if (isMember(callee, "Effect", "sleep")) {
          effectSleeps.push(node);

          return;
        }

        if ((callee.type === "Identifier" && timers.has(callee.name)) || isMember(callee, "scheduler", "wait") || isMember(callee, "Bun", "sleep")) {
          context.report({ node, messageId: "sleep" });
        }
      },
      "Program:exit"() {
        for (const sleep of effectSleeps) {
          if (!adjustsTestClock || insideLiveClock(sleep)) context.report({ node: sleep, messageId: "sleep" });
        }
      },
    };
  },
});
