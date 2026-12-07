import { defineRule } from "@oxlint/plugins";

import type { ESTree } from "@oxlint/plugins";

type FunctionNode = ESTree.Function | ESTree.ArrowFunctionExpression;

function isExport(node: ESTree.Node | null) {
  return node?.type === "ExportNamedDeclaration" || node?.type === "ExportDefaultDeclaration";
}

function isExportedClass(node: ESTree.Node | null) {
  return (node?.type === "ClassDeclaration" || node?.type === "ClassExpression") && (isExport(node.parent) || isExportedBinding(node));
}

function isExportedBinding(node: ESTree.Node) {
  const declarator = node.parent;

  return declarator?.type === "VariableDeclarator" && declarator.init === node && isExport(declarator.parent.parent);
}

function ownName(node: FunctionNode) {
  if ((node.type === "FunctionDeclaration" || node.type === "FunctionExpression") && node.id !== null) return node.id.name;
  const parent = node.parent;
  let binding: ESTree.Node | null = parent;

  while (binding?.type === "CallExpression") binding = binding.parent;

  if (binding?.type === "VariableDeclarator" && binding.id.type === "Identifier") return binding.id.name;

  if ((parent?.type === "MethodDefinition" || parent?.type === "Property") && (parent.key.type === "Identifier" || parent.key.type === "PrivateIdentifier")) return parent.key.name;

  return undefined;
}

function isContract(node: FunctionNode) {
  const parent = node.parent;

  if (isExport(parent) || isExportedBinding(node)) return true;

  if (parent?.type === "MethodDefinition") {
    const publicMember = parent.accessibility !== "private" && parent.key.type !== "PrivateIdentifier";

    return parent.override || (publicMember && isExportedClass(parent.parent.parent));
  }

  return false;
}

export const noInnerReturnTypesRule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Let a function that is not part of a module's contract infer its return type." },
    messages: {
      annotated:
        "This return type restates what the body already says, and drifts or widens when the body changes. Delete it and let TypeScript infer it; pin a shape with `satisfies` on the returned value. Exported functions and public methods of exported classes keep theirs as the contract.",
    },
  },
  createOnce(context) {
    function check(node: FunctionNode) {
      const annotation = node.returnType;

      if (annotation === null || annotation === undefined || node.body === null || node.body === undefined) return;

      if (annotation.typeAnnotation.type === "TSTypePredicate" || annotation.typeAnnotation.type === "TSNeverKeyword" || isContract(node)) return;
      const name = ownName(node);

      if (name !== undefined && new RegExp(`\\b${name}\\b`).test(context.sourceCode.getText(node.body))) return;

      context.report({ node: annotation, messageId: "annotated" });
    }

    return {
      FunctionDeclaration: check,
      FunctionExpression: check,
      ArrowFunctionExpression: check,
    };
  },
});
