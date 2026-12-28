import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import https from "node:https";
import { PassThrough } from "node:stream";
import { describe, it, type TestContext } from "node:test";
import { HttpClient, USER_AGENT } from "@/core/http.js";
import { fakeFetch, noSleep } from "./helpers.js";

const url = "https://shop.test/products";
const hosts = ["shop.test"];

const nativeResponses = (t: TestContext, statuses: number[]) => {
  const calls: https.RequestOptions[] = [];
  t.mock.method(https, "get", (_url: string, options: https.RequestOptions, respond: (message: PassThrough) => void) => {
    calls.push(options);
    const statusCode = statuses.shift();
    assert.ok(statusCode);
    const res = Object.assign(new PassThrough(), {
      statusCode,
      headers: { "content-type": "application/json; charset=utf-8", "retry-after": "1" },
    });
    respond(res);
    res.end(JSON.stringify({ statusCode }));
    return new EventEmitter();
  });
  return calls;
};

describe("native HTTPS storefront reads", () => {
  it("keeps the project identity, deadline and retry policy", async (t) => {
    const calls = nativeResponses(t, [429, 200]);
    const waits: number[] = [];
    const http = new HttpClient({
      httpsGetHosts: hosts,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });
    assert.deepEqual(await http.json("shop", url), { statusCode: 200 });
    assert.deepEqual(waits, [1000]);
    assert.equal(calls.length, 2);
    assert.ok(calls[0]?.signal instanceof AbortSignal);
    assert.deepEqual(calls[0]?.headers, { accept: "application/json", "user-agent": USER_AGENT });
  });

  it("reports a denial without retrying or switching clients", async (t) => {
    const calls = nativeResponses(t, [403]);
    const http = new HttpClient({ httpsGetHosts: hosts, sleep: noSleep });
    await assert.rejects(http.text("shop", url), { upstreamStatus: 403 });
    assert.equal(calls.length, 1);
  });

  it("keeps injected fetches isolated from the network", async (t) => {
    const calls = nativeResponses(t, []);
    const { impl } = fakeFetch(() => new Response("test"));
    const http = new HttpClient({ httpsGetHosts: hosts, fetch: impl });
    assert.equal((await http.text("shop", url)).body, "test");
    assert.equal(calls.length, 0);
  });

  it("maps a deadline on a native request to provider_unreachable", async (t) => {
    t.mock.method(https, "get", (_url: string, options: https.RequestOptions) => {
      const req = new EventEmitter();
      options.signal?.addEventListener("abort", () => req.emit("error", new Error("aborted")), { once: true });
      return req;
    });
    // AbortSignal.timeout does not itself keep Node alive.
    const guard = setTimeout(() => {}, 1000);
    try {
      const http = new HttpClient({ httpsGetHosts: hosts });
      await assert.rejects(http.text("shop", url, { timeoutMs: 10, retries: 0 }), {
        code: "provider_unreachable",
        message: /timed out after 10ms/,
      });
    } finally {
      clearTimeout(guard);
    }
  });
});
