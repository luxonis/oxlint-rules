import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export interface DiagnosticSpan {
  readonly line: number;
  readonly column: number;
}

export interface Diagnostic {
  readonly file: string;
  readonly rule: string;
  readonly message: string;
  readonly span: DiagnosticSpan | undefined;
}

export interface ParseErrorDiagnostic {
  readonly file: string;
  readonly message: string;
  readonly span: DiagnosticSpan | undefined;
}

export interface ParsedOxlintReport {
  readonly diagnostics: ReadonlyArray<Diagnostic>;
  readonly parseErrors: ReadonlyArray<ParseErrorDiagnostic>;
}

export type Baseline = Readonly<Record<string, Readonly<Record<string, number>>>>;

export interface RatchetEntry {
  readonly file: string;
  readonly rule: string;
  readonly allowed: number;
  readonly diagnostics: ReadonlyArray<Diagnostic>;
}

export interface RatchetEvaluation {
  readonly entries: ReadonlyArray<RatchetEntry>;
  readonly over: ReadonlyArray<RatchetEntry>;
  readonly under: ReadonlyArray<RatchetEntry>;
}

export type RatchetMode =
  | { readonly kind: "check" }
  | { readonly kind: "update" }
  | { readonly kind: "init" }
  | { readonly kind: "add-rule"; readonly rule: string };

export interface RunRatchetOptions {
  readonly cwd: string;
  readonly config: string;
  readonly baseline: string;
  readonly mode: RatchetMode;
  readonly oxlintBin?: string;
  readonly updateCommand?: string;
  readonly extraArgs?: ReadonlyArray<string>;
}

export interface RunRatchetResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const normalizeRuleCode = (code: string) => code.replace(/^([^()]+)\((.+)\)$/u, "$1/$2");

const normalizeFilePath = (file: string) => file.replaceAll("\\", "/");

const extractSpan = (labels: unknown) => {
  if (!Array.isArray(labels) || labels.length === 0) return undefined;

  const firstLabel = labels[0];

  if (
    isRecord(firstLabel) &&
    isRecord(firstLabel.span) &&
    typeof firstLabel.span.line === "number" &&
    typeof firstLabel.span.column === "number"
  ) {
    return { line: firstLabel.span.line, column: firstLabel.span.column };
  }

  return undefined;
};

export function parseOxlintReport(rawJson: string): ParsedOxlintReport {
  const parsed: unknown = JSON.parse(rawJson);

  if (!isRecord(parsed) || !Array.isArray(parsed.diagnostics)) {
    throw new Error("Oxlint JSON output is missing a `diagnostics` array.");
  }

  const diagnostics: Array<Diagnostic> = [];
  const parseErrors: Array<ParseErrorDiagnostic> = [];

  for (const item of parsed.diagnostics) {
    if (!isRecord(item) || typeof item.message !== "string" || typeof item.filename !== "string") {
      throw new Error("Oxlint diagnostic entry is missing required `message` or `filename` string fields.");
    }

    const file = normalizeFilePath(item.filename);
    const span = extractSpan(item.labels);

    if (typeof item.code !== "string" || item.code === "") {
      parseErrors.push({ file, message: item.message, span });
      continue;
    }

    diagnostics.push({
      file,
      rule: normalizeRuleCode(item.code),
      message: item.message,
      span,
    });
  }

  return { diagnostics, parseErrors };
}

export function parseBaseline(rawJson: string): Baseline {
  const parsed: unknown = JSON.parse(rawJson);

  if (!isRecord(parsed)) {
    throw new Error("Ratchet baseline must be a JSON object mapping filenames to rule counts.");
  }

  const out: Record<string, Record<string, number>> = {};

  for (const [file, rules] of Object.entries(parsed)) {
    if (!isRecord(rules)) {
      throw new Error(`Ratchet baseline entry for \`${file}\` must be an object mapping rule names to integer counts.`);
    }

    const fileCounts: Record<string, number> = {};

    for (const [rule, count] of Object.entries(rules)) {
      if (typeof count !== "number" || !Number.isInteger(count) || count < 0) {
        throw new Error(`Ratchet baseline count for \`${file}\` (\`${rule}\`) must be a non-negative integer.`);
      }

      fileCounts[rule] = count;
    }

    out[normalizeFilePath(file)] = fileCounts;
  }

  return out;
}

export function evaluateRatchet(baseline: Baseline, diagnostics: ReadonlyArray<Diagnostic>): RatchetEvaluation {
  const map = new Map<string, { file: string; rule: string; allowed: number; diagnostics: Array<Diagnostic> }>();

  const entryFor = (file: string, rule: string) => {
    const key = `${file}\0${rule}`;
    const existing = map.get(key);

    if (existing !== undefined) return existing;

    const created = { file, rule, allowed: 0, diagnostics: [] };

    map.set(key, created);

    return created;
  };

  for (const [file, rules] of Object.entries(baseline)) {
    for (const [rule, count] of Object.entries(rules)) {
      entryFor(file, rule).allowed = count;
    }
  }

  for (const diagnostic of diagnostics) {
    entryFor(diagnostic.file, diagnostic.rule).diagnostics.push(diagnostic);
  }

  const entries = [...map.values()].toSorted((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule));

  return {
    entries,
    over: entries.filter((entry) => entry.diagnostics.length > entry.allowed),
    under: entries.filter((entry) => entry.diagnostics.length < entry.allowed),
  };
}

export function nextBaseline(
  evaluation: RatchetEvaluation,
  computeCount: (entry: { readonly file: string; readonly rule: string; readonly allowed: number; readonly found: number }) => number,
): Baseline {
  const kept = evaluation.entries
    .flatMap((entry) => {
      const count = computeCount({ file: entry.file, rule: entry.rule, allowed: entry.allowed, found: entry.diagnostics.length });

      return count > 0 ? [{ file: entry.file, rule: entry.rule, count }] : [];
    })
    .toSorted((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule));

  const grouped = new Map<string, Array<{ readonly rule: string; readonly count: number }>>();

  for (const item of kept) {
    const list = grouped.get(item.file);

    if (list !== undefined) list.push({ rule: item.rule, count: item.count });
    else grouped.set(item.file, [{ rule: item.rule, count: item.count }]);
  }

  return Object.fromEntries(
    [...grouped].map(([file, rules]) => [file, Object.fromEntries(rules.map((entry) => [entry.rule, entry.count]))]),
  );
}

export function formatBaseline(baseline: Baseline): string {
  return `${JSON.stringify(baseline, null, 2)}\n`;
}

const resolveOxlintCommand = (cwd: string, explicit: string | undefined, args: ReadonlyArray<string>) => {
  if (explicit !== undefined) {
    return {
      command: explicit,
      args: [...args],
      shell: process.platform === "win32" && /\.(cmd|bat)$/iu.test(explicit),
    };
  }

  const jsEntry = resolve(cwd, "node_modules", "oxlint", "bin", "oxlint");

  if (existsSync(jsEntry)) {
    return { command: process.execPath, args: [jsEntry, ...args], shell: false };
  }

  const localBin = resolve(cwd, "node_modules", ".bin", process.platform === "win32" ? "oxlint.cmd" : "oxlint");

  if (existsSync(localBin)) {
    return { command: localBin, args: [...args], shell: process.platform === "win32" };
  }

  return { command: "oxlint", args: [...args], shell: process.platform === "win32" };
};

const formatLocation = (file: string, span: DiagnosticSpan | undefined) =>
  span === undefined ? file : `${file}:${String(span.line)}:${String(span.column)}`;

const baselineContainsRule = (baseline: Baseline, rule: string) =>
  Object.values(baseline).some((rules) => Object.hasOwn(rules, rule));

export function runRatchet(options: RunRatchetOptions): RunRatchetResult {
  const baselinePath = resolve(options.cwd, options.baseline);

  if (options.mode.kind === "init" && existsSync(baselinePath)) {
    return {
      exitCode: 1,
      stdout: "",
      stderr: `Ratchet baseline already exists at ${options.baseline}. Refusing to overwrite it; use \`--update\` to lower counts or \`--add-rule <rule>\` for a newly enabled rule.\n`,
    };
  }

  const extraArgs = options.extraArgs === undefined ? [] : options.extraArgs;
  const oxlintArgs = ["-c", options.config, "--disable-nested-config", "--format", "json", ...extraArgs];
  const invocation = resolveOxlintCommand(options.cwd, options.oxlintBin, oxlintArgs);

  const lint = spawnSync(invocation.command, invocation.args, {
    cwd: options.cwd,
    encoding: "utf8",
    maxBuffer: 512 * 1024 * 1024,
    shell: invocation.shell,
  });

  if (lint.error !== undefined) {
    return {
      exitCode: 1,
      stdout: "",
      stderr: `Failed to run oxlint (\`${invocation.command}\`): ${lint.error.message}\n`,
    };
  }

  const trimmedStdout = lint.stdout.trim();
  const trimmedStderr = lint.stderr.trim();

  if (trimmedStdout === "" || !trimmedStdout.startsWith("{")) {
    if (trimmedStdout.startsWith("No files found") || trimmedStderr.startsWith("No files found")) {
      return {
        exitCode: 1,
        stdout: "",
        stderr: `Oxlint found no files to lint in ${options.cwd}.\n`,
      };
    }

    const details = [trimmedStderr, trimmedStdout].filter((part) => part !== "").join("\n");

    return {
      exitCode: 1,
      stdout: "",
      stderr: `Oxlint exited with status ${String(lint.status)} without JSON output.${details === "" ? "" : `\n${details}`}\n`,
    };
  }

  let report: ParsedOxlintReport;

  try {
    report = parseOxlintReport(lint.stdout);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const details = trimmedStderr !== "" ? `\n${trimmedStderr}` : "";

    return {
      exitCode: 1,
      stdout: "",
      stderr: `Oxlint did not produce a readable JSON report (exit ${String(lint.status)}): ${reason}${details}\n`,
    };
  }

  if (report.parseErrors.length > 0) {
    const lines = [
      `Oxlint failed to parse ${String(report.parseErrors.length)} file(s); fix syntax errors before running the ratchet:`,
      ...report.parseErrors.map(({ file, span, message }) => `  ${formatLocation(file, span)} ${message}`),
    ];

    return {
      exitCode: 1,
      stdout: "",
      stderr: `${lines.join("\n")}\n`,
    };
  }

  if (options.mode.kind === "init") {
    const evaluation = evaluateRatchet({}, report.diagnostics);
    const baseline = nextBaseline(evaluation, ({ found }) => found);

    writeFileSync(baselinePath, formatBaseline(baseline));

    return { exitCode: 0, stdout: "", stderr: "" };
  }

  if (!existsSync(baselinePath)) {
    return {
      exitCode: 1,
      stdout: "",
      stderr: `Ratchet baseline not found at ${options.baseline}. Create one with \`oxlint-ratchet --init\`.\n`,
    };
  }

  let baseline: Baseline;

  try {
    baseline = parseBaseline(readFileSync(baselinePath, "utf8"));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);

    return {
      exitCode: 1,
      stdout: "",
      stderr: `Failed to read ${options.baseline}: ${reason}\n`,
    };
  }

  const evaluation = evaluateRatchet(baseline, report.diagnostics);

  if (options.mode.kind === "update") {
    const updated = nextBaseline(evaluation, ({ allowed, found }) => Math.min(allowed, found));

    writeFileSync(baselinePath, formatBaseline(updated));

    return { exitCode: 0, stdout: "", stderr: "" };
  }

  if (options.mode.kind === "add-rule") {
    const targetRule = options.mode.rule;

    if (baselineContainsRule(baseline, targetRule)) {
      return {
        exitCode: 1,
        stdout: "",
        stderr: `Rule \`${targetRule}\` is already present in ${options.baseline}. Refusing to raise existing counts.\n`,
      };
    }

    const matches = report.diagnostics.filter((diagnostic) => diagnostic.rule === targetRule);

    if (matches.length === 0) {
      return {
        exitCode: 1,
        stdout: "",
        stderr: `Oxlint reported no violations for \`${targetRule}\`. Check the rule name or enable it in ${options.config} before running \`--add-rule\`.\n`,
      };
    }

    const updated = nextBaseline(evaluation, ({ rule, allowed, found }) => (rule === targetRule ? found : allowed));

    writeFileSync(baselinePath, formatBaseline(updated));

    return { exitCode: 0, stdout: "", stderr: "" };
  }

  const errors: Array<string> = [];

  for (const { file, rule, allowed, diagnostics: found } of evaluation.over) {
    errors.push(`${file}: ${rule} has ${String(found.length)}, the ratchet allows ${String(allowed)}.`);

    for (const { span, message } of found) {
      errors.push(`  ${formatLocation(file, span)} ${message}`);
    }
  }

  const updateCommand = options.updateCommand === undefined ? "oxlint-ratchet --update" : options.updateCommand;

  if (evaluation.under.length > 0) {
    const sample = evaluation.under[0];
    const example = sample === undefined ? "" : `, for example ${sample.file}`;

    errors.push(`${String(evaluation.under.length)} counts fell below ${options.baseline}${example}. Lock them in with \`${updateCommand}\`.`);
  }

  if (evaluation.over.length > 0) {
    errors.push("Fix the new violations. The ratchet only goes down.");
  }

  return {
    exitCode: evaluation.over.length > 0 || evaluation.under.length > 0 ? 1 : 0,
    stdout: "",
    stderr: errors.length > 0 ? `${errors.join("\n")}\n` : "",
  };
}
