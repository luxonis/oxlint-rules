import { defineRule } from "@oxlint/plugins";

const SUPPRESSION = /^\s*((oxlint|eslint)-disable|@ts-(expect-error|ignore|nocheck))/;

export const noLintSuppressionsRule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Count every lint or type-check suppression, so their number only goes down." },
    messages: { suppression: "A suppression hides the check it names. Fix the code the check points at." },
  },
  createOnce(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (SUPPRESSION.test(comment.value)) context.report({ loc: comment.loc, messageId: "suppression" });
        }
      },
    };
  },
});
