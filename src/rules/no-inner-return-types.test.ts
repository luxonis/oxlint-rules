import { RuleTester } from "oxlint/plugins-dev";

import { noInnerReturnTypesRule } from "./no-inner-return-types.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const annotated = { messageId: "annotated" };

tester.run("luxonis-rules/no-inner-return-types", noInnerReturnTypesRule, {
  valid: [
    "export function load(id: string): Promise<User> { return fetchUser(id); }",
    "export const load = (id: string): Promise<User> => fetchUser(id);",
    "export default function load(): User { return user; }",
    "const load = (id: string) => fetchUser(id);",
    "const isUser = (value: Entry): value is User => value.kind === 'user';",
    "function assertUser(value: Entry): asserts value is User { if (value.kind !== 'user') throw new Error(); }",
    "const depth = (node: Tree): number => node.children.length === 0 ? 0 : 1 + Math.max(...node.children.map(depth));",
    "class Store { #read(id: string): Row { return id === '' ? this.#read('root') : rows[id]; } }",
    "class Worker extends Base { override fetch(request: Request): Promise<Response> { return handle(request); } }",
    "export class Store { read(id: string): Row { return rows[id]; } }",
    "const fail = (message: string): never => { throw new Error(message); };",
    "const walk = Effect.fn(function* (node: Tree): Effect.fn.Return<number> { return node.children.length === 0 ? 0 : yield* walk(node.children[0]); });",
    "declare function load(): User;",
    "function load(id: string): User;",
  ],
  invalid: [
    { name: "local function", code: "function load(id: string): User { return users[id]; }", errors: [annotated] },
    { name: "local arrow", code: "const load = (id: string): Promise<User> => fetchUser(id);", errors: [annotated] },
    { name: "callback", code: "items.map((item): string => item.name);", errors: [annotated] },
    { name: "a wrapped function that does not recurse", code: "const load = Effect.fn(function* (id: string): Effect.fn.Return<User> { return yield* fetchUser(id); });", errors: [annotated] },
    { name: "private method of an exported class", code: "export class Store { private read(id: string): Row { return rows[id]; } }", errors: [annotated] },
    { name: "method of a local class", code: "class Store { read(id: string): Row { return rows[id]; } }", errors: [annotated] },
    { name: "member of an exported object", code: "export const verdicts = { missing: (): Verdict => Verdict.make({}) };", errors: [annotated] },
  ],
});
