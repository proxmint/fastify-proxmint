// Compiled with tsc --noEmit in CI: fastify.proxmint is typed without extra setup.
import Fastify from "fastify";
import fastifyProxmint from "./index.js";

const app = Fastify();
await app.register(fastifyProxmint, { product: "mobile" });
app.get("/price", async () => (await app.proxmint.fetchPage("https://example.com", { country: "de" })).content);
// @ts-expect-error not a product
await app.register(fastifyProxmint, { product: "isp" });
