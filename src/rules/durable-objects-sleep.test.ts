import { RuleTester } from "oxlint/plugins-dev";

import { durableObjectsSleepRule } from "./durable-objects-sleep.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });

const accept = { messageId: "accept" };

const interval = { messageId: "interval" };

tester.run("luxonis-rules/durable-objects-sleep", durableObjectsSleepRule, {
  valid: [
    "class Room extends DurableObject<Env> { fetch() { const { 0: client, 1: server } = new WebSocketPair(); this.ctx.acceptWebSocket(server); return new Response(null, { status: 101, webSocket: client }); } }",
    "class Room extends DurableObject { async alarm() { await this.ctx.storage.setAlarm(Date.now() + 60_000); } }",
    "class Screen { start() { setInterval(show, 1000); } }",
    "const server = http.createServer(); server.on('connection', (socket) => socket.accept());",
    "class Room extends DurableObject { fetch(request: Request) { return this.queue.accept(request); } }",
  ],
  invalid: [
    { name: "server end accepted without hibernation", code: "class Room extends DurableObject { fetch() { const pair = new WebSocketPair(); pair[1].accept(); return new Response(null, { status: 101, webSocket: pair[0] }); } }", errors: [accept] },
    { name: "client end of an outbound socket", code: "class Feed extends DurableObject<Env> { async connect() { const response = await fetch(url, { headers: { Upgrade: 'websocket' } }); response.webSocket?.accept(); } }", errors: [accept] },
    { name: "interval in a method", code: "class Poller extends DurableObject { constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); setInterval(() => this.poll(), 60_000); } }", errors: [interval] },
    { name: "interval through globalThis", code: "class Poller extends DurableObject { start() { globalThis.setInterval(tick, 1000); } }", errors: [interval] },
    { name: "namespaced base class", code: "class Poller extends cf.DurableObject { start() { setInterval(tick, 1000); } }", errors: [interval] },
    { name: "a class declared inside the object", code: "class Hub extends DurableObject { make() { return class { open(socket: WebSocket) { socket.accept(); } }; } }", errors: [accept] },
  ],
});
