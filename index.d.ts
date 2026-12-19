import type { FastifyPluginAsync } from "fastify";

export type ProxmintProduct = "residential" | "premium-residential" | "datacenter" | "mobile";

export interface ProxmintOptions {
  /** API key from Settings in the dashboard. Default: the PROXMINT_API_KEY environment variable. */
  apiKey?: string;
  /** Which of your products the requests use. Default: "residential". */
  product?: ProxmintProduct;
  /** Two-letter country code used when a call names none. Default: the targeting saved in the dashboard. */
  country?: string;
  /** Default: https://proxmint.com */
  baseUrl?: string;
}

export interface FetchPageOptions {
  /** Two-letter country code to visit from, e.g. "us", "de" or "jp". */
  country?: string;
  /** "text": readable text without tags. "html": the raw markup. Default: "text". */
  format?: "text" | "html";
}

export interface FetchPageResult {
  product: ProxmintProduct;
  ok: boolean;
  status?: number | null;
  url?: string;
  contentType?: string | null;
  title?: string | null;
  truncated?: boolean;
  content?: string | null;
  /** Set when ok is false. */
  reason?: string;
  advice?: string;
}

export interface ProxmintClient {
  /** Reads one page through your proxy. Every call gets a new IP. */
  fetchPage(url: string | URL, options?: FetchPageOptions): Promise<FetchPageResult>;
  /** Wallet balance, and for each product its status and bandwidth used and left. */
  getAccount(): Promise<Record<string, unknown>>;
}

declare module "fastify" {
  interface FastifyInstance {
    proxmint: ProxmintClient;
  }
}

export declare const fastifyProxmint: FastifyPluginAsync<ProxmintOptions>;
export default fastifyProxmint;
