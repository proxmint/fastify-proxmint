# fastify-proxmint

[Fastify](https://fastify.dev) plugin that reads web pages through [Proxmint](https://proxmint.com)
[residential](https://proxmint.com/proxies/residential), datacenter or [mobile](https://proxmint.com/proxies/mobile) proxies,
from the country you pick. Needs Fastify 5.

```bash
npm install fastify-proxmint
export PROXMINT_API_KEY="pmk_..."   # Settings in the dashboard: https://proxmint.com/dashboard/settings
```

```js
import Fastify from "fastify";
import fastifyProxmint from "fastify-proxmint";

const app = Fastify();
await app.register(fastifyProxmint, { country: "us" });

app.get("/prices/germany", async (request, reply) => {
  const page = await app.proxmint.fetchPage("https://example.com/pricing", { country: "de" });
  if (!page.ok) return reply.code(502).send({ error: page.reason });
  return { title: page.title, text: page.content };
});

await app.listen({ port: 3000 });
```

## Options

| Option | Default | |
|---|---|---|
| `apiKey` | `PROXMINT_API_KEY` | Keys are read-only: they can't buy, pay or change settings. |
| `product` | `"residential"` | `residential`, `premium-residential`, `datacenter` or `mobile`. The account needs that product. |
| `country` | dashboard targeting | Two-letter code used when a call names none. |

A missing key or an unknown product stops the server at startup, not on the first request.

## What you get on `fastify.proxmint`

- `fetchPage(url, { country, format })` reads one page: status, final URL (up to 5 redirects), title, and the page as readable
  text or raw HTML (`format: "html"`), cut at 50,000 characters. Every call gets a new IP. JavaScript on the page is not run.
- `getAccount()` returns the wallet balance, and for each product its status and bandwidth used and left.

When a page can't be read, for example because the product is out of bandwidth, the result has `ok: false` and a `reason`.

**Don't pass a visitor's URL straight to `fetchPage`.** Each call uses your bandwidth: choose the sites yourself, or check the
address against a list first.

## How it works

The plugin calls the hosted [Proxmint MCP server](https://proxmint.com/docs/mcp), which makes the request through your product
and sends back the result. The proxy password never leaves Proxmint.

Docs: https://proxmint.com/docs/fastify · Pricing: https://proxmint.com/pay-as-you-go (no subscription, bandwidth never expires)

## License

MIT
