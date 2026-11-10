import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Config } from "@/core/config.js";
import { createApp } from "@/http/app.js";
import { createService, type ProviderInfo, type SearchResult } from "@/service/service.js";
import { configFor, fakeFetch, fakeModule, metaFor, offerFor } from "./helpers.js";

type ErrorResponse = { error: { code: string } };

const appWith = (overrides: Partial<Config> = {}, githubFetch?: typeof fetch) =>
  createApp(
    createService(configFor(overrides), {
      providers: [fakeModule(metaFor("demo"), () => ({ offers: [offerFor("demo")], warnings: [] }))],
      githubFetch,
    })
  );

const connect = async (app: ReturnType<typeof createApp>, headers: Record<string, string> = {}) => {
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost/mcp"), {
    fetch: async (url, init) =>
      app.request(String(url), { ...init, headers: { ...Object.fromEntries(new Headers(init?.headers)), ...headers } }),
  });
  const client = new Client({ name: "test", version: "0" });
  await client.connect(transport);
  return client;
};

const text = (result: unknown) => JSON.parse((result as { content: { text: string }[] }).content[0]!.text);

describe("HTTP API", () => {
  it("answers /health, /providers and /search", async () => {
    const app = appWith();
    assert.equal(((await (await app.request("http://localhost/health")).json()) as { ok: boolean }).ok, true);

    const providers = (await (await app.request("http://localhost/providers")).json()) as ProviderInfo[];
    assert.equal(providers[0]!.id, "demo");

    const search = (await (await app.request("http://localhost/search?q=NE555&limit=2")).json()) as SearchResult;
    assert.equal(search.query, "NE555");
    const [first] = search.results;
    assert.ok(first?.ok);
    assert.equal(first.offers[0]!.mpn, "NE555P");
    assert.deepEqual(search.warnings, []);
  });

  it("answers a bad query with a validation error", async () => {
    const response = await appWith().request("http://localhost/search?q=");
    assert.equal(response.status, 400);
    assert.equal(((await response.json()) as ErrorResponse).error.code, "validation_error");
    assert.equal((await appWith().request("http://localhost/search?q=x&limit=two")).status, 400);
    assert.equal((await appWith().request("http://localhost/search?q=x&inStock=yes")).status, 400);
  });

  it("passes inStock=1 on as inStockOnly", async () => {
    const search = (await (await appWith().request("http://localhost/search?q=NE555&inStock=1")).json()) as SearchResult;
    assert.equal(search.inStockOnly, true);
    const [first] = search.results;
    assert.ok(first?.ok);
    assert.equal(first.soldOutHidden, 0);
  });

  it("refuses foreign host names without a token, and anything without the token once one is set", async () => {
    assert.equal((await appWith().request("http://evil.example/providers")).status, 403);
    const guarded = appWith({ apiToken: "t0ken-value" });
    assert.equal((await guarded.request("http://localhost/providers")).status, 401);
    assert.equal((await guarded.request("http://localhost/health")).status, 200);
    assert.equal((await guarded.request("http://localhost/providers", { headers: { authorization: "Bearer t0ken-value" } })).status, 200);
  });

  it("describes itself in OpenAPI with the offer schema generated from the contract", async () => {
    const doc = (await (await appWith().request("http://localhost/openapi.json")).json()) as {
      openapi: string;
      components: { schemas: { Offer: { required: string[] } } };
    };
    assert.equal(doc.openapi, "3.1.0");
    assert.ok(doc.components.schemas.Offer.required.includes("priceBasis"));
  });
});

describe("MCP over Streamable HTTP", () => {
  it("serves providers_list, part_search and get_product, and no issue tool without GITHUB_TOKEN", async () => {
    const client = await connect(appWith());
    const names = (await client.listTools()).tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, ["get_product", "part_search", "providers_list"]);
    assert.match(client.getInstructions() ?? "", /reportIssueUrl/);
    assert.match(
      client.getInstructions() ?? "",
      /company that reclaims VAT compares unitPriceExVat; an individual buyer compares unitPriceIncVat/
    );

    const search = text(await client.callTool({ name: "part_search", arguments: { query: "NE555" } }));
    assert.equal(search.results[0].provider, "demo");
  });

  it("returns errors as isError results the model can read", async () => {
    const client = await connect(appWith());
    const result = await client.callTool({ name: "part_search", arguments: { query: "x", providers: ["nope"] } });
    assert.equal(result.isError, true);
    assert.equal(text(result).error.code, "validation_error");
  });

  it("offers issue_report when GITHUB_TOKEN is set, as a dry run by default", async () => {
    const { impl, calls } = fakeFetch(() => Response.json({ items: [] }));
    const client = await connect(appWith({ githubToken: "ghp_testtoken123" }, impl));
    assert.ok((await client.listTools()).tools.some((tool) => tool.name === "issue_report"));
    assert.match(client.getInstructions() ?? "", /dryRun true/);

    const result = text(
      await client.callTool({
        name: "issue_report",
        arguments: { provider: "demo", subject: "search item", issues: ["[].price: expected number"] },
      })
    );
    assert.equal(result.dryRun, true);
    assert.equal(result.created, false);
    assert.equal(calls.length, 1);
    assert.match(calls[0]!.url, /search\/issues/);
  });

  it("refuses MCP requests from a foreign web page", async () => {
    const response = await appWith().request("http://localhost/mcp", {
      method: "POST",
      headers: { origin: "https://evil.example", "content-type": "application/json" },
      body: "{}",
    });
    assert.equal(response.status, 403);
  });
});
