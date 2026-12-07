import { defineRule } from "@oxlint/plugins";

import type { Comment } from "@oxlint/plugins";

const DIRECTIVES = [
  /SAFETY:/,
  /^\s*(oxlint|eslint)-(disable|enable)/,
  /^\s*@ts-(expect-error|ignore|nocheck)/,
  /^\s*@effect-diagnostics(-next-line)?(\s+[A-Za-z]+:(off|error|warning|message|suggestion|skip-file))+\s*$/,
  /^\s*(prettier-ignore|biome-ignore|[cv]8 ignore|istanbul ignore|@vitest-environment|@jsx|@vite-ignore|[#@]__PURE__|#__NO_SIDE_EFFECTS__)/,
  /^\/\s*<reference /,
];

const LINK = /\[[^\]]*\]\([^)\s]+\)|https?:\/\/\S+/g;

function isDirective(comment: Comment) {
  return comment.type === "Shebang" || DIRECTIVES.some((pattern) => pattern.test(comment.value));
}

function isOnlyLinks(comment: Comment) {
  const rest = comment.value.replace(LINK, "");

  return rest !== comment.value && /^[\s*()[\].,:;-]*(see)?[\s*()[\].,:;-]*$/i.test(rest);
}

function isAllowed(block: ReadonlyArray<Comment>) {
  return block.some(isDirective) || block.every(isOnlyLinks);
}

function adjacentLineCommentsJoined(comments: ReadonlyArray<Comment>, text: string) {
  const blocks: Array<Array<Comment>> = [];

  for (const comment of comments) {
    const last = blocks.at(-1);
    const previous = last?.at(-1);

    const continues =
      last !== undefined &&
      previous !== undefined &&
      previous.type === "Line" &&
      comment.type === "Line" &&
      /^[ \t]*\r?\n[ \t]*$/.test(text.slice(previous.range[1], comment.range[0]));

    if (continues) last.push(comment);
    else blocks.push([comment]);
  }

  return blocks;
}

export const noExplainingCommentsRule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Allow only SAFETY notes, tool directives and comments that are nothing but links." },
    messages: {
      explains:
        "Code carries no explanations. Prove an invariant with a test or a type, link the source (a URL or a doc) that the code cannot show, with no prose beside the link, or delete the comment.",
    },
  },
  createOnce(context) {
    return {
      Program() {
        const { sourceCode } = context;

        for (const block of adjacentLineCommentsJoined(sourceCode.getAllComments(), sourceCode.text)) {
          const [first] = block;

          if (first !== undefined && !isAllowed(block)) context.report({ loc: first.loc, messageId: "explains" });
        }
      },
    };
  },
});
