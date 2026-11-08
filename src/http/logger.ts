import { type NetworkInterfaceInfo, networkInterfaces } from "node:os";
import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context, Next } from "hono";
import type { Config, LogLevel } from "../core/config.js";

const RANK: Record<LogLevel, number> = {
  silent: 0,
  error: 1,
  info: 2,
  debug: 3,
};

/**
 * Query parameters whose values are echoed into the log line.
 *
 * An allowlist rather than the whole query string: logging arbitrary caller
 * input verbatim is how a log file ends up holding something nobody meant to
 * store.
 */
const LOGGED_PARAMS = ["q", "providers", "limit"] as const;

/**
 * The query as it should appear in the log.
 *
 * At `debug` the full query string is written. At `info` only known
 * parameters are listed, and anything else is reported by name only, so a
 * typo is still visible without its value being logged.
 */
const summarizeQuery = (c: Context, level: LogLevel): string => {
  const raw = new URL(c.req.url).search.slice(1);
  if (!raw) return "";

  if (RANK[level] >= RANK.debug) return decodeURIComponent(raw);

  const parts: string[] = [];
  for (const name of LOGGED_PARAMS) {
    const value = c.req.query(name);
    if (value !== undefined && value !== "") parts.push(`${name}=${value}`);
  }

  const known = new Set<string>(LOGGED_PARAMS);
  const extra = Object.keys(c.req.queries()).filter((name) => !known.has(name));
  if (extra.length > 0) parts.push(`+${extra.join(",")}`);

  return parts.join(" ");
};

/**
 * The caller's address, as far as it can be known.
 *
 * Behind a reverse proxy the socket address is the proxy itself, so a
 * forwarding header wins when one is present. Headers are caller-controlled
 * and therefore only ever logged, never trusted for a decision.
 */
const clientAddress = (c: Context): string => {
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return c.req.header("x-real-ip") ?? "-";
};

const formatDuration = (ms: number): string => (ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`);

/**
 * The socket address the request actually arrived on.
 *
 * Deliberately not {@link clientAddress}: this one feeds a decision, so it
 * reads the connection rather than a header. `getConnInfo` throws when the
 * request did not come from the Node adapter - a unit test calling
 * `app.fetch` directly, say - which is treated as "unknown", not as local.
 */
const socketAddress = (c: Context): string | undefined => {
  try {
    return getConnInfo(c).remote.address;
  } catch {
    return undefined;
  }
};

/** Node reports an IPv4 peer on a dual-stack socket as `::ffff:10.0.0.1`; this unwraps it. */
const plainAddress = (address: string): string => (address.startsWith("::ffff:") ? address.slice(7) : address).toLowerCase();

/**
 * This machine's own non-loopback addresses.
 *
 * The container healthcheck is aimed at the container's own hostname, so it
 * connects from the container to itself and its socket peer is one of these.
 * Requests from the host arrive from somewhere else: on Docker Desktop from
 * the VM's gateway, which is also a private address - which is why a check on
 * "private range" alone dropped every successful request from the host.
 *
 * Loopback is left out on purpose: `127.0.0.1` means someone working on this
 * machine, whose requests are exactly the ones worth seeing.
 */
export const ownAddresses = (interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces()): Set<string> =>
  new Set(
    Object.values(interfaces)
      .flatMap((entries) => entries ?? [])
      .filter((entry) => !entry.internal)
      .map((entry) => plainAddress(entry.address))
  );

/**
 * Whether a request is the container healthcheck polling: a successful
 * `GET /health` from this machine's own address. Only the socket address
 * counts, never a header a caller could set, so a remote request cannot hide
 * itself by claiming to be the probe.
 */
export const isHealthProbe = (method: string, path: string, status: number, peer: string | undefined, own: Set<string>): boolean =>
  method === "GET" && path === "/health" && status < 400 && peer !== undefined && own.has(plainAddress(peer));

/**
 * Access logging for every request, written to stdout so `docker logs` and
 * `docker compose logs` pick it up without any extra configuration.
 *
 * Failures are logged at `error` level, which means a container running at the
 * quietest useful setting still records what went wrong. A request that never
 * reaches a handler - a rejected token, an unknown route - is logged too,
 * since those are exactly the ones worth noticing.
 */
export const accessLog = (config: Config, own: Set<string> = ownAddresses()) => {
  const level = config.logLevel;

  return async (c: Context, next: Next): Promise<void> => {
    if (level === "silent") return next();

    const startedAt = Date.now();

    // The handler may throw; the log line has to be written either way, so the
    // status is read in a finally block rather than after a bare await.
    try {
      await next();
    } finally {
      const status = c.res?.status ?? 500;
      const failed = status >= 400;

      const path = new URL(c.req.url).pathname;

      // The container healthcheck polls every 30 seconds. A successful poll
      // carries no information and would bury the real traffic, so it is
      // dropped - except at `debug`, where the point is to see everything
      // that reached the server. Everything else is written, whatever
      // network it came from.
      const silentProbe = RANK[level] < RANK.debug && isHealthProbe(c.req.method, path, status, socketAddress(c), own);

      // At `error` level only failures are written, so a busy container does
      // not fill its log with successful polls.
      if (!silentProbe && (failed || RANK[level] >= RANK.info)) {
        const duration = formatDuration(Date.now() - startedAt);
        const cache = c.res?.headers.get("x-cache");
        const query = summarizeQuery(c, level);

        const line = [
          new Date().toISOString(),
          failed ? "ERROR" : "INFO",
          c.req.method,
          path,
          status,
          duration,
          cache ? `cache=${cache}` : "",
          query,
          RANK[level] >= RANK.debug ? `from=${clientAddress(c)}` : "",
        ]
          .filter(Boolean)
          .join(" ");

        if (failed) console.error(line);
        else console.log(line);
      }
    }
  };
};
