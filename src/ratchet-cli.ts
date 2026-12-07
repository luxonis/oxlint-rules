#!/usr/bin/env node
import { parseArgs } from "node:util";

import { runRatchet, type RatchetMode } from "./ratchet.ts";

const HELP = `Usage: oxlint-ratchet [options] [-- <extra oxlint args>]

Enforce a per-file, per-rule Oxlint violation baseline that only goes down.

Options:
  -c, --config <path>          Oxlint config file (default: oxlint.ratchet.config.ts)
  -b, --baseline <path>        Baseline JSON file (default: oxlint.ratchet.json)
      --cwd <dir>              Working directory (default: current directory)
      --update                 Lower baseline counts to match improved files
      --init                   Write an initial baseline from current violations
      --add-rule <rule>        Record baseline counts for one newly enabled rule
      --update-command <cmd>   Command hint shown when counts drop (default: oxlint-ratchet --update)
  -h, --help                   Show this help message
`;

const separator = process.argv.indexOf("--");
const ownArgs = separator === -1 ? process.argv.slice(2) : process.argv.slice(2, separator);
const extraArgs = separator === -1 ? [] : process.argv.slice(separator + 1);

let parsed: ReturnType<typeof parseArgs>;

try {
  parsed = parseArgs({
    args: ownArgs,
    options: {
      config: { type: "string", short: "c" },
      baseline: { type: "string", short: "b" },
      cwd: { type: "string" },
      update: { type: "boolean" },
      init: { type: "boolean" },
      "add-rule": { type: "string" },
      "update-command": { type: "string" },
      help: { type: "boolean", short: "h" },
    },
    strict: true,
    allowPositionals: false,
  });
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);

  process.stderr.write(`${message}\n\n${HELP}`);
  process.exit(1);
}

if (parsed.values.help === true) {
  process.stdout.write(HELP);
  process.exit(0);
}

const modes: Array<RatchetMode> = [];

if (parsed.values.update === true) modes.push({ kind: "update" });

if (parsed.values.init === true) modes.push({ kind: "init" });

if (typeof parsed.values["add-rule"] === "string") {
  modes.push({ kind: "add-rule", rule: parsed.values["add-rule"] });
}

if (modes.length > 1) {
  process.stderr.write("Pass at most one of --update, --init, or --add-rule.\n");
  process.exit(1);
}

const mode: RatchetMode = modes[0] === undefined ? { kind: "check" } : modes[0];
const config = typeof parsed.values.config === "string" ? parsed.values.config : "oxlint.ratchet.config.ts";
const baseline = typeof parsed.values.baseline === "string" ? parsed.values.baseline : "oxlint.ratchet.json";
const cwd = typeof parsed.values.cwd === "string" ? parsed.values.cwd : process.cwd();
const updateCommand = typeof parsed.values["update-command"] === "string" ? parsed.values["update-command"] : undefined;

const result = runRatchet({
  cwd,
  config,
  baseline,
  mode,
  ...(updateCommand === undefined ? {} : { updateCommand }),
  ...(extraArgs.length === 0 ? {} : { extraArgs }),
});

if (result.stdout.length > 0) process.stdout.write(result.stdout);

if (result.stderr.length > 0) process.stderr.write(result.stderr);

process.exitCode = result.exitCode;
