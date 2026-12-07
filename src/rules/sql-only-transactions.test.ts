import { RuleTester } from "oxlint/plugins-dev";

import { sqlOnlyTransactionsRule } from "./sql-only-transactions.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const error = { messageId: "outside" };

tester.run("luxonis-rules/sql-only-transactions", sqlOnlyTransactionsRule, {
  valid: [
    "const run = Effect.gen(function* () { const answer = yield* Effect.tryPromise(() => knowledge.read()); yield* sql.withTransaction(sql`delete from t`); });",
    "const run = Effect.gen(function* () { yield* sql.withTransaction(Effect.gen(function* () { yield* sql`select 1`; yield* sql`select 2`; })); });",
    "async function run() { const response = await fetch(url); return sql.withTransaction(sql`select 1`); }",
    "async function run() { await Effect.runPromise(sql.withTransaction(sql`select 1`)); return await fetch(url); }",
    "async function run() { return (await clientFor(tenant)).withTransaction(sql`select 1`); }",
    "const run = Effect.gen(function* () { yield* Effect.tryPromise(() => knowledge.read()); }).pipe(Effect.retry(policy));",
  ],
  invalid: [
    { name: "an RPC bridged into the transaction", code: "const run = sql.withTransaction(Effect.gen(function* () { yield* Effect.tryPromise(() => knowledge.read()); }));", errors: [error] },
    { name: "a promise bridged into the transaction", code: "const run = sql.withTransaction(Effect.promise(() => object.wake()));", errors: [error] },
    { name: "a fetch inside the transaction", code: "const run = sql.withTransaction(Effect.gen(function* () { const response = fetch(url); }));", errors: [error] },
    { name: "an RPC in an effect piped into a transaction", code: "const run = Effect.gen(function* () { yield* Effect.tryPromise(() => knowledge.read()); }).pipe(sql.withTransaction);", errors: [error] },
    { name: "a fetch inside a nested transaction", code: "const run = sql.withTransaction(sql.withTransaction(Effect.gen(function* () { fetch(url); })));", errors: [error] },
    { name: "an await inside the transaction", code: "const run = client.withTransaction(Effect.gen(function* () { yield* Effect.sync(async () => { await other(); }); }));", errors: [error] },
  ],
});
