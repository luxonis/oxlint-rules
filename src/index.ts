import { eslintCompatPlugin } from "@oxlint/plugins";

import { durableObjectsSleepRule } from "./rules/durable-objects-sleep.ts";
import { fileStatementBudgetRule } from "./rules/file-statement-budget.ts";
import { noClockWaitsRule } from "./rules/no-clock-waits.ts";
import { noCrossUnitImportsRule } from "./rules/no-cross-unit-imports.ts";
import { noEffectCatchSucceedRule } from "./rules/no-effect-catch-succeed.ts";
import { noEffectDieStringRule } from "./rules/no-effect-die-string.ts";
import { noExplainingCommentsRule } from "./rules/no-explaining-comments.ts";
import { noFlakeMaskingRule } from "./rules/no-flake-masking.ts";
import { noGlobalPatchingRule } from "./rules/no-global-patching.ts";
import { noIdentityFunctionsRule } from "./rules/no-identity-functions.ts";
import { noInnerReturnTypesRule } from "./rules/no-inner-return-types.ts";
import { noJsonParseRule } from "./rules/no-json-parse.ts";
import { noLintSuppressionsRule } from "./rules/no-lint-suppressions.ts";
import { noLiteralFallbackRule } from "./rules/no-literal-fallback.ts";
import { noNestedEffectServiceYieldRule } from "./rules/no-nested-effect-service-yield.ts";
import { noPerRequestWebHandlerRule } from "./rules/no-per-request-web-handler.ts";
import { noUseEffectRule } from "./rules/no-use-effect.ts";
import { noWeakAssertionsRule } from "./rules/no-weak-assertions.ts";
import { sqlOnlyTransactionsRule } from "./rules/sql-only-transactions.ts";

export {
  durableObjectsSleepRule,
  fileStatementBudgetRule,
  noClockWaitsRule,
  noCrossUnitImportsRule,
  noEffectCatchSucceedRule,
  noEffectDieStringRule,
  noExplainingCommentsRule,
  noFlakeMaskingRule,
  noGlobalPatchingRule,
  noIdentityFunctionsRule,
  noInnerReturnTypesRule,
  noJsonParseRule,
  noLintSuppressionsRule,
  noLiteralFallbackRule,
  noNestedEffectServiceYieldRule,
  noPerRequestWebHandlerRule,
  noUseEffectRule,
  noWeakAssertionsRule,
  sqlOnlyTransactionsRule,
};

export const rules = {
  "durable-objects-sleep": durableObjectsSleepRule,
  "file-statement-budget": fileStatementBudgetRule,
  "no-clock-waits": noClockWaitsRule,
  "no-cross-unit-imports": noCrossUnitImportsRule,
  "no-effect-catch-succeed": noEffectCatchSucceedRule,
  "no-effect-die-string": noEffectDieStringRule,
  "no-explaining-comments": noExplainingCommentsRule,
  "no-flake-masking": noFlakeMaskingRule,
  "no-global-patching": noGlobalPatchingRule,
  "no-identity-functions": noIdentityFunctionsRule,
  "no-inner-return-types": noInnerReturnTypesRule,
  "no-json-parse": noJsonParseRule,
  "no-lint-suppressions": noLintSuppressionsRule,
  "no-literal-fallback": noLiteralFallbackRule,
  "no-nested-effect-service-yield": noNestedEffectServiceYieldRule,
  "no-per-request-web-handler": noPerRequestWebHandlerRule,
  "no-use-effect": noUseEffectRule,
  "no-weak-assertions": noWeakAssertionsRule,
  "sql-only-transactions": sqlOnlyTransactionsRule,
} as const;

export const ruleGroups = {
  core: [
    "file-statement-budget",
    "no-explaining-comments",
    "no-identity-functions",
    "no-inner-return-types",
    "no-json-parse",
    "no-lint-suppressions",
    "no-literal-fallback",
  ],
  testing: [
    "no-clock-waits",
    "no-flake-masking",
    "no-global-patching",
    "no-weak-assertions",
  ],
  effect: [
    "no-effect-catch-succeed",
    "no-effect-die-string",
    "no-nested-effect-service-yield",
    "no-per-request-web-handler",
  ],
  cloudflare: [
    "durable-objects-sleep",
    "sql-only-transactions",
  ],
  react: [
    "no-use-effect",
  ],
  monorepo: [
    "no-cross-unit-imports",
  ],
} as const;

const plugin = eslintCompatPlugin({
  meta: { name: "luxonis-rules" },
  rules,
});

export default plugin;
