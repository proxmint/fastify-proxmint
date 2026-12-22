import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import fastifyProxmint from "./index.js";

let calls;
function answer(status, body) {
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
}
const rpc = (data, isError = false) => ({
  jsonrpc: "2.0",
  id: 1,
  result: { content: [{ type: "text", text: isError ? data : JSON.stringify(data) }], isError },
});
async function get(options) {
  const app = Fastify();
  await app.register(fastifyProxmint, options);
  app.get("/", () => app.proxmint.fetchPage("https://example.com"));
  return app.inject("/");
}

beforeEach(() => {
  calls = [];
  delete process.env.PROXMINT_API_KEY;
});

test("fetchPage reads a page through the hosted fetch_url tool", async () => {
  const body = { product: "mobile", ok: true, status: 200, url: "https://example.com/", content: "Example Domain" };
  answer(200, rpc(body));
  const res = await get({ apiKey: "pmk_test", product: "mobile", country: "us" });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), body);
  assert.equal(calls[0].url, "https://proxmint.com/api/mcp");
  assert.equal(calls[0].init.headers.authorization, "Bearer pmk_test");
  assert.deepEqual(calls[0].body.params, {
    name: "fetch_url",
    arguments: { product: "mobile", url: "https://example.com", country: "us", format: "text" },
  });
});

test("a call can name another country and ask for HTML", async () => {
  answer(200, rpc({ ok: true }));
  const app = Fastify();
  await app.register(fastifyProxmint, { apiKey: "k", country: "us" });
  await app.proxmint.fetchPage(new URL("https://example.com/a?b=1"), { country: "de", format: "html" });
  assert.deepEqual(calls[0].body.params.arguments, {
    product: "residential",
    url: "https://example.com/a?b=1",
    country: "de",
    format: "html",
  });
});

test("the key comes from PROXMINT_API_KEY, and the server won't start without one", async () => {
  answer(200, rpc({ ok: true }));
  await assert.rejects(get({}), /PROXMINT_API_KEY/);
  process.env.PROXMINT_API_KEY = "pmk_env";
  await get({});
  assert.equal(calls[0].init.headers.authorization, "Bearer pmk_env");
});

test("a refused key and a tool error become error responses", async () => {
  answer(401, { error: "invalid_token" });
  const refused = await get({ apiKey: "bad" });
  assert.equal(refused.statusCode, 500);
  assert.match(refused.body, /refused/);
  answer(200, rpc("No mobile product on this account (it has: residential).", true));
  assert.match((await get({ apiKey: "k", product: "mobile" })).body, /No mobile product/);
});

test("an unknown product stops the server at startup", async () => {
  await assert.rejects(get({ apiKey: "k", product: "isp" }), /product must be one of/);
});

const RUN = async (apiKey) => (await get({ apiKey })).body;

test("a malformed key is refused without being shown, and a trailing newline is fine", async () => {
  answer(200, rpc({ ok: true }));
  const bad = await RUN("pmk_secret\nOTHER=1");
  assert.match(bad, /holds a space or line break/);
  assert.doesNotMatch(bad, /pmk_secret/);
  assert.equal(calls.length, 0);
  await RUN("pmk_ok\n");
  assert.equal(calls.length, 1);
  assert.ok(calls[0].init.signal instanceof AbortSignal);
});

test("an answer that is not JSON says so", async () => {
  globalThis.fetch = async () => new Response("<html>", { status: 200 });
  assert.match(await RUN("k"), /not JSON/);
});
