import https from "node:https";

/**
 * Direct, read-only requests for storefronts that need Node's HTTPS client.
 * TLS verification and the request signal stay enabled. Leave redirects to
 * the caller so this transport cannot carry headers to a different origin.
 */
export const httpsGet = (url: string, headers: RequestInit["headers"], signal: AbortSignal): Promise<Response> =>
  new Promise((resolve, reject) => {
    const request = https.get(url, { headers: Object.fromEntries(new Headers(headers)), signal }, (message) => {
      try {
        const status = message.statusCode ?? 0;
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(message.headers)) {
          if (Array.isArray(value)) {
            for (const item of value) responseHeaders.append(name, item);
          } else if (value !== undefined) responseHeaders.set(name, value);
        }
        const empty = status === 204 || status === 205 || status === 304;
        if (empty) message.resume();
        // Pass the async iterable directly. Cancelling a Readable.toWeb bridge
        // while retrying a 429 can enqueue data after close on Node 22.
        resolve(new Response(empty ? null : message, { status, headers: responseHeaders }));
      } catch (error) {
        message.destroy();
        reject(error);
      }
    });
    request.on("error", (error) => reject(signal.aborted ? signal.reason : error));
  });
