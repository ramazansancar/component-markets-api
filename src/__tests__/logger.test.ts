import assert from "node:assert/strict";
import type { NetworkInterfaceInfo } from "node:os";
import { describe, it } from "node:test";
import { Hono } from "hono";
import { accessLog, isHealthProbe, ownAddresses } from "../http/logger.js";
import { configFor } from "./helpers.js";

const iface = (address: string, internal = false): NetworkInterfaceInfo =>
  ({ address, internal, family: address.includes(":") ? "IPv6" : "IPv4", netmask: "", mac: "", cidr: null }) as NetworkInterfaceInfo;

describe("health probe detection", () => {
  const own = ownAddresses({
    lo: [iface("127.0.0.1", true), iface("::1", true)],
    eth0: [iface("172.18.0.2"), iface("fe80::42:acff:fe12:2")],
  });

  it("knows this machine's own addresses, not loopback", () => {
    assert.deepEqual([...own].sort(), ["172.18.0.2", "fe80::42:acff:fe12:2"]);
  });

  it("is a successful GET /health from the container itself, in either address spelling", () => {
    assert.equal(isHealthProbe("GET", "/health", 200, "172.18.0.2", own), true);
    assert.equal(isHealthProbe("GET", "/health", 200, "::ffff:172.18.0.2", own), true);
  });

  it("is not a request from the host through Docker Desktop's gateway, though that is a private address too", () => {
    assert.equal(isHealthProbe("GET", "/health", 200, "192.168.65.1", own), false);
    assert.equal(isHealthProbe("GET", "/health", 200, "172.18.0.1", own), false);
  });

  it("is never another path, a failure, loopback or an unknown peer", () => {
    assert.equal(isHealthProbe("GET", "/search", 200, "172.18.0.2", own), false);
    assert.equal(isHealthProbe("GET", "/health", 503, "172.18.0.2", own), false);
    assert.equal(isHealthProbe("GET", "/health", 200, "127.0.0.1", own), false);
    assert.equal(isHealthProbe("GET", "/health", 200, undefined, own), false);
  });
});

describe("access log", () => {
  const capture = async (run: () => Promise<unknown>): Promise<string[]> => {
    const lines: string[] = [];
    const original = console.log;
    console.log = (line: string) => void lines.push(line);
    try {
      await run();
    } finally {
      console.log = original;
    }
    return lines;
  };

  it("writes successful requests, the query terms it allows and the names of the rest", async () => {
    const app = new Hono();
    app.use("*", accessLog(configFor({ logLevel: "info" }), new Set(["172.18.0.2"])));
    app.get("/search", (c) => c.json({}));
    app.get("/health", (c) => c.json({ ok: true }));

    const lines = await capture(async () => {
      await app.request("http://localhost/search?q=NE555&limit=2&secret=x");
      await app.request("http://localhost/health");
    });
    assert.equal(lines.length, 2);
    assert.match(lines[0]!, /INFO GET \/search 200 .* q=NE555 limit=2 \+secret$/);
    assert.match(lines[1]!, /INFO GET \/health 200/);
  });
});
