# `@luxonis/oxlint-rules`

Strict [Oxlint](https://oxc.rs/docs/guide/usage/linter/js-plugins) JS plugin rules plus a baseline ratchet CLI (`oxlint-ratchet`) built to keep agent-written and human-written TypeScript, Vitest, Effect, React, and Cloudflare Workers codebases clean.

## Install

```bash
pnpm add -D @luxonis/oxlint-rules oxlint
```

## Usage with Oxlint

Register `@luxonis/oxlint-rules` in `oxlint.config.ts` and enable the rules you want:

```ts
import { defineConfig } from "oxlint";

export default defineConfig({
  jsPlugins: [{ name: "luxonis-rules", specifier: "@luxonis/oxlint-rules" }],
  rules: {
    "luxonis-rules/no-explaining-comments": "error",
    "luxonis-rules/no-identity-functions": "error",
    "luxonis-rules/no-inner-return-types": "error",
    "luxonis-rules/no-json-parse": "error",
    "luxonis-rules/no-literal-fallback": "error",
    "luxonis-rules/durable-objects-sleep": "error",
    "luxonis-rules/sql-only-transactions": "error",
  },
  overrides: [
    {
      files: ["**/*.test.ts", "**/*.test.tsx"],
      rules: {
        "luxonis-rules/no-json-parse": "off",
        "luxonis-rules/no-literal-fallback": "off",
        "luxonis-rules/no-clock-waits": "error",
        "luxonis-rules/no-flake-masking": "error",
        "luxonis-rules/no-global-patching": "error",
        "luxonis-rules/no-weak-assertions": "error",
      },
    },
  ],
});
```

## Rules

### Core & Agent Discipline

| Rule | What it enforces |
| --- | --- |
| `file-statement-budget` | Emits one diagnostic per 25 executable statements above a file budget (default `{ max: 700 }`, ignoring imports, types, and formatting) so `oxlint-ratchet` blocks monolith growth and locks in splits. |
| `no-explaining-comments` | Allows only `SAFETY:` notes, tool directives, and link-only comments; bans prose explanations that drift from code. |
| `no-identity-functions` | Disallows functions that return their sole parameter unchanged or only re-type it (generic inference helpers with constraints are allowed). |
| `no-inner-return-types` | Lets internal functions infer their return types; keeps explicit annotations for exports, public methods of exported classes, overrides, type predicates, `never`, and recursive functions. |
| `no-json-parse` | Disallows `JSON.parse` and untyped `.json()` reads in favor of schema decoding at the boundary. |
| `no-lint-suppressions` | Reports every `oxlint-disable`, `eslint-disable`, `@ts-expect-error`, `@ts-ignore`, and `@ts-nocheck` comment (ideal for ratcheting suppressions down to zero). |
| `no-literal-fallback` | Disallows inventing silent defaults with `?? literal`, `|| literal`, or `??` ladders (`?? undefined` and `?? null` stay allowed). |

### Testing Discipline

| Rule | What it enforces |
| --- | --- |
| `no-clock-waits` | Bans `expect.poll`, `vi.waitFor`, `vi.waitUntil`, `setTimeout` promises, `timers/promises`, `Bun.sleep`, `scheduler.wait`, and live `Effect.sleep` in tests. |
| `no-flake-masking` | Bans test `retry` options and raised `timeout` / `testTimeout` / `hookTimeout` limits. |
| `no-global-patching` | Bans mutating `globalThis`, `window`, `process.env`, `Date.now`, `Math.random`, `performance.now`, `vi.stubGlobal`, `vi.stubEnv`, and `vi.spyOn(...).mock*`. |
| `no-weak-assertions` | Bans `toBeDefined()`, `toBeTruthy()`, `toBeFalsy()`, `not.toBeNull()`, `not.toBeUndefined()`, `not.toThrow()`, and `toBeGreaterThan(0)`. |

### Effect

| Rule | What it enforces |
| --- | --- |
| `no-effect-catch-succeed` | Prefers `Effect.catch(Effect.succeed)` or `Effect.orElseSucceed(() => value)` over redundant `Effect.catch` lambdas. |
| `no-effect-die-string` | Requires `Error` instances in `Effect.die` instead of bare strings so defects keep stack traces. |
| `no-nested-effect-service-yield` | Requires binding yielded services (`const svc = yield* Service`) instead of inline `(yield* Service).member`. |
| `no-per-request-web-handler` | Requires `HttpRouter.toWebHandler` at module scope or inside a lazy wrapper (configurable via `[{ wrappers: ["lazyWebHandler"] }]`). |

### Cloudflare, SQL, React & Monorepo

| Rule | What it enforces |
| --- | --- |
| `durable-objects-sleep` | Bans `setInterval` and non-hibernating `ws.accept()` inside `DurableObject` classes. |
| `sql-only-transactions` | Bans `fetch`, `await`, `Effect.promise`, and `Effect.tryPromise` inside `withTransaction`. |
| `no-use-effect` | Bans `useEffect`, `useLayoutEffect`, and `useInsertionEffect` so state is derived during render, handled in events, or loaded via a query layer. |
| `no-cross-unit-imports` | Bans relative imports crossing top-level workspace units resolved relative to the repository root (`cwd`; run Oxlint from the workspace root; configurable via `[{ roots: ["apps", "bench", "deploy", "packages"], packagesRoot: "packages" }]`). |

## Adopting rules incrementally with `oxlint-ratchet`

`oxlint-ratchet` records a per-file, per-rule violation count in `oxlint.ratchet.json`. Counts can only go down: new violations fail CI, and fixing existing violations prompts you to lock in the lower count.

1. Put the rules you want to ratchet in `oxlint.ratchet.config.ts`.
2. Generate the initial baseline:

```bash
npx oxlint-ratchet --init
```

3. Run in CI:

```bash
npx oxlint-ratchet
```

4. Lock in lower counts after cleaning up violations, or baseline a newly enabled rule without raising existing ones:

```bash
npx oxlint-ratchet --update
npx oxlint-ratchet --add-rule luxonis-rules/no-use-effect
```

CLI options:

- `-c, --config <path>` — Oxlint config path (default: `oxlint.ratchet.config.ts`)
- `-b, --baseline <path>` — Baseline JSON path (default: `oxlint.ratchet.json`)
- `--cwd <dir>` — Working directory
- `--init` — Create an initial baseline from current violations (refuses to overwrite an existing baseline)
- `--update` — Ratchet counts downward to match current violations
- `--add-rule <rule>` — Baseline one newly added rule without raising any other rule (refuses rules already in the baseline or with zero reported violations)
- `--update-command <cmd>` — Custom command string shown in the error hint when counts drop

Programmatic API is also available at `@luxonis/oxlint-rules/ratchet`.

## License

MIT — see [LICENSE](./LICENSE).
