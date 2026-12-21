import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { evaluateRatchet, formatBaseline, nextBaseline, parseBaseline, parseOxlintReport, runRatchet } from "../src/ratchet.ts";

const makeStatements = (count: number, separator = "\n") =>
  Array.from({ length: count }, (_, index) => `export const item${String(index)} = ${String(index)};`).join(separator);

describe("parseOxlintReport", () => {
  it("normalizes hyphenated plugin codes and backslashes", () => {
    const report = JSON.stringify({
      diagnostics: [
        {
          code: "luxonis-rules(no-literal-fallback)",
          message: "No fallback",
          filename: "src\\nested\\file.ts",
          labels: [{ span: { line: 4, column: 12 } }],
        },
      ],
    });

    expect(parseOxlintReport(report)).toEqual({
      diagnostics: [
        {
          file: "src/nested/file.ts",
          rule: "luxonis-rules/no-literal-fallback",
          message: "No fallback",
          span: { line: 4, column: 12 },
        },
      ],
      parseErrors: [],
    });
  });

  it("separates parse errors without a rule code", () => {
    const report = JSON.stringify({
      diagnostics: [
        {
          message: "Expected a semicolon",
          filename: "src/broken.ts",
          labels: [{ span: { line: 1, column: 7 } }],
        },
        {
          code: "eslint(no-console)",
          message: "Unexpected console",
          filename: "src/app.ts",
          labels: [],
        },
      ],
    });

    expect(parseOxlintReport(report)).toEqual({
      diagnostics: [
        {
          file: "src/app.ts",
          rule: "eslint/no-console",
          message: "Unexpected console",
          span: undefined,
        },
      ],
      parseErrors: [
        {
          file: "src/broken.ts",
          message: "Expected a semicolon",
          span: { line: 1, column: 7 },
        },
      ],
    });
  });
});

describe("parseBaseline", () => {
  it("accepts valid baseline JSON and normalizes Windows paths", () => {
    const baseline = parseBaseline(JSON.stringify({ "src\\a.ts": { "luxonis-rules/no-use-effect": 2 } }));

    expect(baseline).toEqual({ "src/a.ts": { "luxonis-rules/no-use-effect": 2 } });
  });

  it("rejects negative or non-integer counts", () => {
    expect(() => parseBaseline(JSON.stringify({ "src/a.ts": { "r/a": -1 } }))).toThrow("non-negative integer");
    expect(() => parseBaseline(JSON.stringify({ "src/a.ts": { "r/a": 1.5 } }))).toThrow("non-negative integer");
  });
});

describe("evaluateRatchet and nextBaseline", () => {
  it("separates over and under entries and only ratchets down on update", () => {
    const baseline = {
      "src/a.ts": { "r/x": 2, "r/y": 1 },
      "src/b.ts": { "r/x": 1 },
    };
    const diagnostics = [
      { file: "src/a.ts", rule: "r/x", message: "m", span: { line: 1, column: 1 } },
      { file: "src/b.ts", rule: "r/x", message: "m", span: { line: 1, column: 1 } },
      { file: "src/b.ts", rule: "r/x", message: "m", span: { line: 2, column: 1 } },
    ];

    const evaluation = evaluateRatchet(baseline, diagnostics);

    expect(evaluation.over.map((entry) => `${entry.file}:${entry.rule}`)).toEqual(["src/b.ts:r/x"]);
    expect(evaluation.under.map((entry) => `${entry.file}:${entry.rule}`)).toEqual(["src/a.ts:r/x", "src/a.ts:r/y"]);

    const updated = nextBaseline(evaluation, ({ allowed, found }) => Math.min(allowed, found));

    expect(updated).toEqual({
      "src/a.ts": { "r/x": 1 },
      "src/b.ts": { "r/x": 1 },
    });
    expect(formatBaseline(updated)).toBe('{\n  "src/a.ts": {\n    "r/x": 1\n  },\n  "src/b.ts": {\n    "r/x": 1\n  }\n}\n');
  });

  it("add-rule records only the new rule without raising existing rules", () => {
    const baseline = { "src/a.ts": { "r/old": 1 } };
    const diagnostics = [
      { file: "src/a.ts", rule: "r/old", message: "m", span: undefined },
      { file: "src/a.ts", rule: "r/old", message: "m", span: undefined },
      { file: "src/a.ts", rule: "r/new", message: "m", span: undefined },
    ];

    const evaluation = evaluateRatchet(baseline, diagnostics);
    const added = nextBaseline(evaluation, ({ rule, allowed, found }) => (rule === "r/new" ? found : allowed));

    expect(added).toEqual({
      "src/a.ts": {
        "r/new": 1,
        "r/old": 1,
      },
    });
  });
});

describe("runRatchet end-to-end with real oxlint", () => {
  const repoRoot = resolve(import.meta.dirname, "..");
  const oxlintBin = resolve(repoRoot, "node_modules", ".bin", process.platform === "win32" ? "oxlint.cmd" : "oxlint");
  const pluginEntry = resolve(repoRoot, "dist", "index.js");

  it("initializes, checks, refuses bypasses, surfaces syntax errors, and ratchets down", () => {
    const dir = mkdtempSync(join(tmpdir(), "oxlint-ratchet-e2e-"));

    try {
      const configFile = "oxlint.ratchet.config.mjs";
      const baselineFile = "oxlint.ratchet.json";

      writeFileSync(
        join(dir, configFile),
        [
          `export default {`,
          `  categories: { correctness: "off" },`,
          `  jsPlugins: [{ name: "luxonis-rules", specifier: ${JSON.stringify(pluginEntry)} }],`,
          `  rules: { "luxonis-rules/no-literal-fallback": "error" },`,
          `};`,
        ].join("\n"),
      );
      writeFileSync(join(dir, "sample.ts"), "export const a = (x: number | undefined) => x ?? 0;\n");

      const init = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "init" },
        oxlintBin,
      });

      expect(init).toEqual({ exitCode: 0, stdout: "", stderr: "" });
      expect(JSON.parse(readFileSync(join(dir, baselineFile), "utf8"))).toEqual({
        "sample.ts": { "luxonis-rules/no-literal-fallback": 1 },
      });

      const refuseOverwrite = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "init" },
        oxlintBin,
      });

      expect(refuseOverwrite.exitCode).toBe(1);
      expect(refuseOverwrite.stderr).toContain("already exists");

      const refuseExistingRule = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "add-rule", rule: "luxonis-rules/no-literal-fallback" },
        oxlintBin,
      });

      expect(refuseExistingRule.exitCode).toBe(1);
      expect(refuseExistingRule.stderr).toContain("already present");

      const refuseUnknownRule = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "add-rule", rule: "luxonis-rules/nonexistent-rule" },
        oxlintBin,
      });

      expect(refuseUnknownRule.exitCode).toBe(1);
      expect(refuseUnknownRule.stderr).toContain("reported no violations");

      const pass = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "check" },
        oxlintBin,
      });

      expect(pass).toEqual({ exitCode: 0, stdout: "", stderr: "" });

      writeFileSync(
        join(dir, "sample.ts"),
        "export const a = (x: number | undefined) => x ?? 0;\nexport const b = (y: string | undefined) => y || '';\n",
      );

      const failOver = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "check" },
        oxlintBin,
      });

      expect(failOver.exitCode).toBe(1);
      expect(failOver.stderr).toContain("sample.ts: luxonis-rules/no-literal-fallback has 2, the ratchet allows 1.");

      writeFileSync(join(dir, "broken.ts"), "export const x = (;\n");

      const syntaxFail = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "check" },
        oxlintBin,
      });

      expect(syntaxFail.exitCode).toBe(1);
      expect(syntaxFail.stderr).toContain("failed to parse");
      expect(syntaxFail.stderr).toContain("broken.ts");

      rmSync(join(dir, "broken.ts"));
      writeFileSync(join(dir, "sample.ts"), "export const a = (x: number) => x;\n");

      const failUnder = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "check" },
        oxlintBin,
        updateCommand: "pnpm ratchet --update",
      });

      expect(failUnder.exitCode).toBe(1);
      expect(failUnder.stderr).toContain("1 counts fell below oxlint.ratchet.json, for example sample.ts. Lock them in with `pnpm ratchet --update`.");

      const update = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "update" },
        oxlintBin,
      });

      expect(update).toEqual({ exitCode: 0, stdout: "", stderr: "" });
      expect(JSON.parse(readFileSync(join(dir, baselineFile), "utf8"))).toEqual({});
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("ratchets file-statement-budget down as code splits while ignoring reformatting", () => {
    const dir = mkdtempSync(join(tmpdir(), "oxlint-ratchet-budget-"));

    try {
      const configFile = "oxlint.ratchet.config.mjs";
      const baselineFile = "oxlint.ratchet.json";

      writeFileSync(
        join(dir, configFile),
        [
          `export default {`,
          `  categories: { correctness: "off" },`,
          `  jsPlugins: [{ name: "luxonis-rules", specifier: ${JSON.stringify(pluginEntry)} }],`,
          `  rules: { "luxonis-rules/file-statement-budget": ["error", { max: 5 }] },`,
          `};`,
        ].join("\n"),
      );
      writeFileSync(join(dir, "module.ts"), `${makeStatements(30)}\n`);

      const init = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "init" },
        oxlintBin,
      });

      expect(init).toEqual({ exitCode: 0, stdout: "", stderr: "" });
      expect(JSON.parse(readFileSync(join(dir, baselineFile), "utf8"))).toEqual({
        "module.ts": { "luxonis-rules/file-statement-budget": 1 },
      });

      writeFileSync(join(dir, "module.ts"), `${makeStatements(30, " ")}\n`);

      const reformatted = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "check" },
        oxlintBin,
      });

      expect(reformatted).toEqual({ exitCode: 0, stdout: "", stderr: "" });

      writeFileSync(join(dir, "module.ts"), `${makeStatements(31)}\n`);

      const grown = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "check" },
        oxlintBin,
      });

      expect(grown.exitCode).toBe(1);
      expect(grown.stderr).toContain("module.ts: luxonis-rules/file-statement-budget has 2, the ratchet allows 1.");

      writeFileSync(join(dir, "module.ts"), `${makeStatements(5)}\n`);
      writeFileSync(join(dir, "extracted.ts"), `${makeStatements(5)}\n`);

      const shrunk = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "check" },
        oxlintBin,
      });

      expect(shrunk.exitCode).toBe(1);
      expect(shrunk.stderr).toContain("fell below");

      const updated = runRatchet({
        cwd: dir,
        config: configFile,
        baseline: baselineFile,
        mode: { kind: "update" },
        oxlintBin,
      });

      expect(updated).toEqual({ exitCode: 0, stdout: "", stderr: "" });
      expect(JSON.parse(readFileSync(join(dir, baselineFile), "utf8"))).toEqual({});
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
