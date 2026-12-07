import { defineRule } from "@oxlint/plugins";

const EFFECT_HOOKS = new Set(["useEffect", "useLayoutEffect", "useInsertionEffect"]);

export const noUseEffectRule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Disallow React's effect hooks outside the one hook that owns mount-time side effects." },
    messages: {
      effect:
        "`{{name}}` syncs state after render, which hides data flow and races. Derive the value during render, act in the event handler, load data through the app's query layer, or use `useMountEffect` for a side effect on mount.",
    },
  },
  createOnce(context) {
    const imported = new Map<string, string>();

    return {
      Program() {
        imported.clear();
      },
      ImportDeclaration(node) {
        if (node.source.value !== "react") return;

        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") continue;
          const name = specifier.imported.type === "Identifier" ? specifier.imported.name : specifier.imported.value;

          if (EFFECT_HOOKS.has(name)) imported.set(specifier.local.name, name);
        }
      },
      CallExpression(node) {
        const callee = node.callee;

        if (callee.type === "Identifier") {
          const name = imported.get(callee.name);

          if (name !== undefined) context.report({ node, messageId: "effect", data: { name } });

          return;
        }

        if (
          callee.type === "MemberExpression" &&
          callee.object.type === "Identifier" &&
          callee.object.name === "React" &&
          callee.property.type === "Identifier" &&
          EFFECT_HOOKS.has(callee.property.name)
        ) {
          context.report({ node, messageId: "effect", data: { name: callee.property.name } });
        }
      },
    };
  },
});
