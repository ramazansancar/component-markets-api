import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ResponseCache, cacheKey } from "@/core/cache.js";
import { loadConfig } from "@/core/config.js";
import { ConfigError, ProviderApiError } from "@/core/errors.js";
import { decodeBody, HttpClient, parseRetryAfter, USER_AGENT } from "@/core/http.js";
import { providerChangeIssueUrl, REPO_URL } from "@/core/project.js";
import { Redactor } from "@/core/redact.js";
import { fakeFetch, noSleep } from "./helpers.js";

describe("HttpClient", () => {
  it("returns an error response whose status the caller reads itself, without retrying", async () => {
    const { impl, calls } = fakeFetch(() => Response.json({ errors: [{ message: "Cannot query field" }] }, { status: 400 }));
    const http = new HttpClient({ fetch: impl, sleep: noSleep });
    const { body } = await http.text("ikas", "https://a.test/graphql", { method: "POST", okStatuses: [400] });
    assert.match(body, /Cannot query field/);
    assert.equal(calls.length, 1);
  });

  it("decodes a page in the charset it declares", async () => {
    // "Sepete Ekle - Ürün Şık" in ISO-8859-9: Ü = 0xDC, Ş = 0xDE, ı = 0xFD.
    const latin5 = new Uint8Array([0x55, 0x72, 0xfd, 0x6e, 0x20, 0xdc, 0x20, 0xde]);
    const { impl } = fakeFetch(() => new Response(latin5, { headers: { "content-type": "text/html; Charset=ISO-8859-9" } }));
    const { body } = await new HttpClient({ fetch: impl, sleep: noSleep }).text("platin", "https://a.test/arama");
    assert.equal(body, "Urın Ü Ş");
    assert.equal(decodeBody(new TextEncoder().encode("ğ").buffer as ArrayBuffer, "text/html; charset=no-such-thing"), "ğ");
  });

  it("calls a body that times out after the headers the shop's failure, not an internal error", async () => {
    const stalled = () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.error(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
          },
        }),
        { headers: { "content-type": "text/html" } }
      );
    const http = new HttpClient({ fetch: fakeFetch(stalled, stalled).impl, sleep: noSleep });
    await assert.rejects(http.text("slow", "https://a.test/arama?q=x", { timeoutMs: 20_000 }), (error: ProviderApiError) => {
      assert.ok(error instanceof ProviderApiError);
      assert.match(error.message, /^GET https:\/\/a\.test\/arama failed: timed out after 20000ms while reading the response$/);
      return true;
    });
    await assert.rejects(http.json("slow", "https://a.test/api"), ProviderApiError);
  });

  it("sends the project User-Agent with the repository link", async () => {
    const { impl, calls } = fakeFetch(() => Response.json({ ok: true }));
    await new HttpClient({ fetch: impl, sleep: noSleep }).json("ozdisan", "https://a.test/x");
    const agent = (calls[0]!.init.headers as Record<string, string>)["user-agent"];
    assert.equal(agent, USER_AGENT);
    assert.ok(agent!.includes(REPO_URL));
  });

  it("retries a GET on 503 and succeeds", async () => {
    const { impl, calls } = fakeFetch(
      () => new Response("busy", { status: 503 }),
      () => Response.json({ ok: true })
    );
    const result = await new HttpClient({ fetch: impl, sleep: noSleep }).json<{ ok: boolean }>("mouser", "https://a.test/x");
    assert.equal(result.ok, true);
    assert.equal(calls.length, 2);
  });

  it("never retries a POST unless asked", async () => {
    const { impl, calls } = fakeFetch(() => new Response("busy", { status: 503 }));
    await assert.rejects(
      new HttpClient({ fetch: impl, sleep: noSleep }).request("mouser", "https://a.test/x", { method: "POST" }),
      ProviderApiError
    );
    assert.equal(calls.length, 1);
  });

  it("honours Retry-After", async () => {
    const waits: number[] = [];
    const { impl } = fakeFetch(
      () => new Response("", { status: 429, headers: { "retry-after": "2" } }),
      () => Response.json({})
    );
    await new HttpClient({ fetch: impl, sleep: async (ms) => void waits.push(ms) }).json("lcsc", "https://a.test/x");
    assert.deepEqual(waits, [2000]);
  });

  it("maps a 404 to not_found with the provider's message", async () => {
    const { impl } = fakeFetch(() => Response.json({ message: "No such part" }, { status: 404 }));
    await assert.rejects(
      new HttpClient({ fetch: impl, sleep: noSleep }).json("digikey", "https://a.test/x"),
      (error: ProviderApiError) => error.status === 404 && error.code === "not_found" && error.message.includes("No such part")
    );
  });

  it("calls a 401 provider_auth_failed", async () => {
    const { impl } = fakeFetch(() => new Response("", { status: 401 }));
    await assert.rejects(
      new HttpClient({ fetch: impl, sleep: noSleep }).json("digikey", "https://a.test/x"),
      (error: ProviderApiError) => error.status === 502 && error.code === "provider_auth_failed"
    );
  });

  it("redacts secrets echoed in an error body and drops the query string", async () => {
    const { impl } = fakeFetch(() => Response.json({ message: "bad key sk-very-secret-123" }, { status: 400 }));
    await assert.rejects(
      new HttpClient({ fetch: impl, sleep: noSleep, redactor: new Redactor(["sk-very-secret-123"]) }).json(
        "mouser",
        "https://a.test/x?apiKey=sk-very-secret-123"
      ),
      (error: Error) => !error.message.includes("sk-very-secret-123") && error.message.includes("[redacted]")
    );
  });

  it("reports an unreachable provider as status 0", async () => {
    const { impl } = fakeFetch(() => {
      throw new TypeError("fetch failed");
    });
    await assert.rejects(
      new HttpClient({ fetch: impl, sleep: noSleep }).request("samm", "https://a.test/x", { retries: 0 }),
      (error: ProviderApiError) => error.upstreamStatus === 0 && error.status === 504 && error.code === "provider_unreachable"
    );
  });

  it("reads Retry-After as seconds and dates, capped", () => {
    assert.equal(parseRetryAfter("3"), 3000);
    assert.equal(parseRetryAfter("99999"), 60_000);
    assert.equal(parseRetryAfter(new Date(10_000).toUTCString(), 5_000), 5_000);
    assert.equal(parseRetryAfter("soon"), undefined);
  });
});

describe("ResponseCache", () => {
  it("refreshes a preloaded entry and evicts the least recently used one", async () => {
    const cache = new ResponseCache(60_000, 2);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("a", 3);
    cache.set("c", 4);
    assert.equal(await cache.resolve("a", async () => 0), 3);
    assert.equal(await cache.resolve("b", async () => 0), 0);
  });

  it("shares one in-flight fetch between parallel callers", async () => {
    const cache = new ResponseCache(60_000);
    let runs = 0;
    const compute = async () => {
      runs++;
      return runs;
    };
    const [a, b] = await Promise.all([cache.resolve("k", compute), cache.resolve("k", compute)]);
    assert.equal(runs, 1);
    assert.equal(a, b);
  });

  it("never stores a failure", async () => {
    const cache = new ResponseCache(60_000);
    await assert.rejects(cache.resolve("k", async () => Promise.reject(new Error("429"))));
    assert.equal(await cache.resolve("k", async () => "fresh"), "fresh");
  });

  it("builds the same key whatever the property order", () => {
    assert.equal(cacheKey({ a: 1, b: { c: 2, d: 3 } }), cacheKey({ b: { d: 3, c: 2 }, a: 1 }));
  });
});

describe("loadConfig", () => {
  const providers = [
    {
      id: "mouser",
      name: "Mouser",
      env: [{ name: "MOUSER_API_KEY", secret: true, description: "key" }],
    },
    {
      id: "digikey",
      name: "DigiKey",
      env: [
        { name: "DIGIKEY_CLIENT_ID", secret: false, description: "id" },
        { name: "DIGIKEY_CLIENT_SECRET", secret: true, description: "secret" },
      ],
    },
    { id: "ozdisan", name: "Özdisan", env: [] },
  ];

  it("defaults to loopback, port 8792 and a five-minute cache", () => {
    const config = loadConfig({}, providers);
    assert.equal(config.host, "127.0.0.1");
    assert.equal(config.port, 8792);
    assert.equal(config.cacheTtlMs, 300_000);
    assert.deepEqual(config.credentials, {});
  });

  it("reads each provider's variables and collects the secret ones", () => {
    const config = loadConfig(
      { MOUSER_API_KEY: "mouser-key-123", DIGIKEY_CLIENT_ID: "client-id", DIGIKEY_CLIENT_SECRET: "digikey-secret" },
      providers
    );
    assert.deepEqual(config.credentials.mouser, { MOUSER_API_KEY: "mouser-key-123" });
    assert.ok(config.secrets.includes("mouser-key-123"));
    assert.ok(config.secrets.includes("digikey-secret"));
    assert.ok(!config.secrets.includes("client-id"));
  });

  it("refuses a half-filled provider block, naming what is missing", () => {
    assert.throws(
      () => loadConfig({ DIGIKEY_CLIENT_ID: "client-id" }, providers),
      (error: ConfigError) => error.message.includes("DIGIKEY_CLIENT_SECRET")
    );
  });

  it("reads lists in lower case", () => {
    const config = loadConfig({ DISABLED_PROVIDERS: "Mouser, LCSC", ALLOWED_HOSTS: "Parts.Local" }, providers);
    assert.deepEqual(config.disabledProviders, ["mouser", "lcsc"]);
    assert.deepEqual(config.allowedHosts, ["parts.local"]);
  });

  it("reads PROVIDERS, empty meaning every provider, and stops on an unknown id", () => {
    assert.deepEqual(loadConfig({}, providers).enabledProviders, []);
    assert.deepEqual(loadConfig({ PROVIDERS: " Mouser , digikey" }, providers).enabledProviders, ["mouser", "digikey"]);
    assert.throws(
      () => loadConfig({ PROVIDERS: "mouser,mousr" }, providers),
      (error: ConfigError) => error.message.includes("mousr") && error.message.includes("Known: mouser, digikey")
    );
  });

  it("rejects a bad number", () => {
    assert.throws(() => loadConfig({ PORT: "abc" }, providers), ConfigError);
  });
});

describe("providerChangeIssueUrl", () => {
  it("pre-fills the provider-change form on this repository", () => {
    const url = new URL(providerChangeIssueUrl("ozdisan", "search item", ["[].price: expected number, received string"]));
    assert.equal(`${url.origin}${url.pathname}`, `${REPO_URL}/issues/new`);
    assert.equal(url.searchParams.get("template"), "provider-change.yml");
    assert.equal(url.searchParams.get("provider"), "ozdisan");
    assert.match(url.searchParams.get("title")!, /ozdisan: response format changed/);
    assert.match(url.searchParams.get("details")!, /\[\]\.price: expected number/);
  });

  it("keeps the link short when there are many problems", () => {
    const issues = Array.from({ length: 50 }, (_, i) => `field${i}: ${"x".repeat(200)}`);
    assert.ok(providerChangeIssueUrl("mouser", "search response", issues).length < 6000);
  });
});
