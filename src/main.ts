import { serve } from "@hono/node-server";
import { loadConfig } from "./core/config.js";
import { SERVICE_NAME } from "./core/project.js";
import { VERSION } from "./core/version.js";
import { createApp } from "./http/app.js";
import { PROVIDERS } from "./providers/registry.js";
import { createService } from "./service/service.js";

const start = (): void => {
  const config = loadConfig(
    process.env,
    PROVIDERS.map((module) => module.meta)
  );
  const service = createService(config);
  const app = createApp(service);

  serve({ fetch: app.fetch, hostname: config.host, port: config.port }, (info) => {
    const shown = config.host === "0.0.0.0" ? "localhost" : config.host;
    const providers = service
      .providers()
      .map((provider) => `${provider.id}${provider.configured ? "" : provider.disabled ? "(disabled)" : "(needs env)"}`)
      .join(" ");

    console.log(
      `${SERVICE_NAME} ${VERSION} listening on http://${shown}:${info.port}\n` +
        `  providers: ${providers || "(none installed yet)"}\n` +
        `  auth: ${config.apiToken ? "bearer token required" : "none"}\n` +
        `  issue reporting: ${config.githubToken ? "GITHUB_TOKEN set (issue_report tool)" : "links only"}`
    );

    const loopback = ["127.0.0.1", "localhost", "::1"].includes(config.host);

    if (process.env.RUNNING_IN_CONTAINER === "true") {
      // Inside a container 0.0.0.0 is required to be reachable at all; who
      // can reach it is decided by the published port, not by HOST.
      if (!config.apiToken) {
        console.log(
          "  network: container - reachable wherever its port is published " +
            "(the bundled compose files publish on 127.0.0.1 only). Set API_TOKEN " +
            "before publishing it more widely."
        );
      }
    } else if (!loopback && !config.apiToken) {
      console.warn(
        `\nWARNING: bound to ${config.host} with no API_TOKEN set. Anyone who can reach this port can use it, ` +
          "and spend your provider API quotas. Set API_TOKEN, or leave HOST at 127.0.0.1."
      );
    }
  });
};

try {
  start();
} catch (error) {
  // Configuration errors are fatal and must exit non-zero, so a container
  // restarts or stops instead of idling.
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
