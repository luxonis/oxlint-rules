import { dirname, relative, resolve, sep } from "node:path";

import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

const DEFAULT_ROOTS = ["apps", "bench", "deploy", "packages"] as const;

const DEFAULT_PACKAGES_ROOT = "packages";

function parseOptions(raw: ReadonlyArray<unknown>) {
  const first = raw[0];

  if (typeof first !== "object" || first === null) {
    return { roots: new Set(DEFAULT_ROOTS), packagesRoot: DEFAULT_PACKAGES_ROOT };
  }

  const rawRoots = "roots" in first ? first.roots : undefined;
  const rawPackagesRoot = "packagesRoot" in first ? first.packagesRoot : undefined;
  const roots = Array.isArray(rawRoots) && rawRoots.every((item): item is string => typeof item === "string")
    ? new Set(rawRoots)
    : new Set(DEFAULT_ROOTS);
  const packagesRoot = typeof rawPackagesRoot === "string" ? rawPackagesRoot : DEFAULT_PACKAGES_ROOT;

  return { roots, packagesRoot };
}

function unitOf(cwd: string, filePath: string, roots: ReadonlySet<string>) {
  const [root, name] = relative(cwd, filePath).split(sep);

  if (root === undefined || name === undefined || !roots.has(root)) return null;

  return `${root}/${name}`;
}

export const noCrossUnitImportsRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Disallow relative imports from one workspace unit into another.",
    },
    schema: [
      {
        type: "object",
        properties: {
          roots: { type: "array", items: { type: "string" } },
          packagesRoot: { type: "string" },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      crossUnit:
        "`{{specifier}}` reaches from {{from}} into {{to}}. Move the shared code to a workspace package under `{{packagesRoot}}/` and import it by package name.",
      packageByPath:
        "`{{specifier}}` reaches into {{to}} by path. Import the package by its name and declare it as a dependency.",
    },
  },
  createOnce(context) {
    const check = (source: ESTree.Node, specifier: string) => {
      if (!specifier.startsWith(".")) return;
      const { roots, packagesRoot } = parseOptions(context.options);
      const from = unitOf(context.cwd, context.filename, roots);
      const to = unitOf(context.cwd, resolve(dirname(context.filename), specifier), roots);

      if (to === null || to === from) return;

      context.report({
        node: source,
        messageId: to.startsWith(`${packagesRoot}/`) ? "packageByPath" : "crossUnit",
        data: {
          specifier,
          from: from === null ? "the repository root" : from,
          to,
          packagesRoot,
        },
      });
    };

    return {
      ImportDeclaration(node) {
        check(node.source, node.source.value);
      },
      ImportExpression(node) {
        if (node.source.type === "Literal") check(node.source, String(node.source.value));
      },
      ExportAllDeclaration(node) {
        check(node.source, node.source.value);
      },
      ExportNamedDeclaration(node) {
        if (node.source !== null) check(node.source, node.source.value);
      },
    };
  },
});
