import { RuleTester } from "oxlint/plugins-dev";

import { fileStatementBudgetRule } from "./file-statement-budget.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const constStatements = (count: number) =>
  Array.from({ length: count }, (_, index) => `const value${String(index)} = ${String(index)};`).join("\n");

const errorBuckets = (count: number) => Array.from({ length: count }, () => ({ messageId: "overBudget" as const }));

tester.run("luxonis-rules/file-statement-budget", fileStatementBudgetRule, {
  valid: [
    {
      name: "at exact budget",
      code: constStatements(5),
      options: [{ max: 5 }],
    },
    {
      name: "ignores imports, re-exports, types, interfaces, and ambient declarations",
      code: [
        'import type { Foo } from "./foo.ts";',
        'import { bar } from "./bar.ts";',
        'export { bar } from "./bar.ts";',
        "export type Alias = { readonly a: number; readonly b: string };",
        "export interface Shape { readonly id: string; readonly count: number }",
        "declare const env: string;",
        "declare function external(x: number): void;",
        "declare class Remote { run(): void; }",
        "declare module 'ambient' { export const flag: boolean; }",
        "function overloaded(x: string): string;",
        "function overloaded(x: number): number;",
        "function overloaded(x: string | number) { return x; }",
      ].join("\n"),
      options: [{ max: 2 }],
    },
    {
      name: "ignores empty statements, comments, and multi-line formatting",
      code: [
        ";;;;",
        "const a =",
        "  1 +",
        "  2 +",
        "  3;",
        "const b = a;",
      ].join("\n"),
      options: [{ max: 2 }],
    },
    {
      name: "resets statement count between files",
      code: constStatements(4),
      options: [{ max: 4 }],
    },
  ],
  invalid: [
    {
      name: "emits one diagnostic when crossing the budget by one statement",
      code: constStatements(6),
      options: [{ max: 5 }],
      errors: errorBuckets(1),
    },
    {
      name: "stays at one diagnostic through the full 25-statement step",
      code: constStatements(30),
      options: [{ max: 5 }],
      errors: errorBuckets(1),
    },
    {
      name: "emits two diagnostics when crossing into the second 25-statement step",
      code: constStatements(31),
      options: [{ max: 5 }],
      errors: errorBuckets(2),
    },
    {
      name: "emits three diagnostics when crossing into the third 25-statement step",
      code: constStatements(56),
      options: [{ max: 5 }],
      errors: errorBuckets(3),
    },
    {
      name: "reformatting statements onto one line emits the same bucket count",
      code: Array.from({ length: 31 }, (_, index) => `const v${String(index)} = ${String(index)};`).join(" "),
      options: [{ max: 5 }],
      errors: errorBuckets(2),
    },
    {
      name: "comma-merged variable declarators still count individually",
      code: `const ${Array.from({ length: 31 }, (_, index) => `v${String(index)} = ${String(index)}`).join(", ")};`,
      options: [{ max: 5 }],
      errors: errorBuckets(2),
    },
    {
      name: "growing an existing function body increases bucket count",
      code: `export function build() {\n${constStatements(30)}\n}`,
      options: [{ max: 5 }],
      errors: errorBuckets(2),
    },
    {
      name: "adding concise class methods and initialized fields counts toward budget",
      code: [
        "export class Service {",
        "  private state = 0;",
        "  private readonly run = () => 1;",
        "  first() { return 1; }",
        "  second() { return 2; }",
        "}",
      ].join("\n"),
      options: [{ max: 6 }],
      errors: errorBuckets(1),
    },
    {
      name: "uses default budget of 700 when options are omitted",
      code: constStatements(701),
      errors: errorBuckets(1),
    },
  ],
});
