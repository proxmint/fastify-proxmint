import fp from "fastify-plugin";

const PRODUCTS = ["residential", "premium-residential", "datacenter", "mobile"];
const NO_KEY =
  "Proxmint: set PROXMINT_API_KEY or pass { apiKey }. Create a key under Settings: https://proxmint.com/dashboard/settings";

/** Longer than the server's own limit on one page, so its answer always wins. */
const TIMEOUT_MS = 60_000;

/**
 * Runs one tool on the hosted Proxmint MCP server and returns its JSON result. The server
 * does the proxied fetch, so there is no proxy agent to set up and the proxy password never
 * leaves Proxmint.
 */
async function call({ apiKey, baseUrl = "https://proxmint.com" }, name, args) {
  // fetch() would quote a malformed key in its error, and an app can show that to a visitor.
  if (!/^[\x21-\x7e]+$/.test(apiKey.trim())) throw new Error("Proxmint: the API key holds a space or line break. Copy it again.");
  const res = await fetch(`${baseUrl}/api/mcp`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw new Error("Proxmint: the API key was refused. Check it under Settings in the dashboard.");
  if (!res.ok) throw new Error(`Proxmint: HTTP ${res.status}`);
  const msg = await res.json().catch(() => {
    throw new Error("Proxmint: the answer was not JSON. Try again.");
  });
  if (msg.error) throw new Error(`Proxmint: ${msg.error.message}`);
  const text = msg.result?.content?.[0]?.text ?? "";
  if (msg.result?.isError) throw new Error(`Proxmint: ${text}`);
  return JSON.parse(text);
}

/** Adds `fastify.proxmint`. A missing key or an unknown product stops the server at startup. */
async function plugin(fastify, options) {
  const { product = "residential", apiKey = process.env.PROXMINT_API_KEY, baseUrl } = options;
  if (!PRODUCTS.includes(product)) throw new Error(`Proxmint: product must be one of ${PRODUCTS.join(", ")}`);
  if (!apiKey) throw new Error(NO_KEY);
  const account = { apiKey, baseUrl };
  fastify.decorate("proxmint", {
    fetchPage: (url, { country = options.country, format = "text" } = {}) =>
      call(account, "fetch_url", { product, url: String(url), country, format }),
    getAccount: () => call(account, "get_account", {}),
  });
}

export const fastifyProxmint = fp(plugin, { fastify: "5.x", name: "fastify-proxmint" });
export default fastifyProxmint;
