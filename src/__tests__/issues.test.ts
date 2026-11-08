import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { AppError } from "../core/errors.js";
import { REPO_SLUG } from "../core/project.js";
import { Redactor } from "../core/redact.js";
import { createIssueReporter } from "../service/issues.js";
import { configFor, fakeFetch } from "./helpers.js";

const report = { provider: "ozdisan", subject: "search item", issues: ["[].price: expected number, received string"] };
const TITLE = "ozdisan: response format changed (search item)";

/** `token: null` means no GITHUB_TOKEN; undefined would fall back to the default. */
const reporter = (fetchImpl?: typeof fetch, token: string | null = "ghp_testtoken123") =>
  createIssueReporter(configFor(token ? { githubToken: token } : {}), {
    knownProviders: ["ozdisan"],
    fetch: fetchImpl,
    redactor: new Redactor(token ? [token] : []),
  });

describe("issue reporter", () => {
  it("without a token, points to the pre-filled form instead", async () => {
    assert.equal(reporter(undefined, null).enabled(), false);
    await assert.rejects(
      reporter(undefined, null).report(report),
      (error: AppError) => error.code === "github_token_missing" && String(error.details?.manualUrl).includes("provider-change.yml")
    );
  });

  it("a dry run shows title and body, looks for duplicates and files nothing", async () => {
    const { impl, calls } = fakeFetch(() => Response.json({ items: [] }));
    const outcome = await reporter(impl).report({ ...report, note: "searched for NE555" });
    assert.equal(outcome.dryRun, true);
    assert.equal(outcome.created, false);
    assert.equal(outcome.title, TITLE);
    assert.match(outcome.body, /`\[\]\.price: expected number, received string`/);
    assert.match(outcome.body, /searched for NE555/);
    assert.equal(calls.length, 1);
    assert.equal(new URL(calls[0]!.url).searchParams.get("q"), `repo:${REPO_SLUG} is:issue is:open in:title "${TITLE}"`);
    assert.equal((calls[0]!.init.headers as Record<string, string>).authorization, "Bearer ghp_testtoken123");
  });

  it("files nothing when the same issue is already open", async () => {
    const { impl, calls } = fakeFetch(() => Response.json({ items: [{ number: 7, html_url: "https://github.com/x/7", title: TITLE }] }));
    const outcome = await reporter(impl).report({ ...report, dryRun: false });
    assert.equal(outcome.created, false);
    assert.deepEqual(outcome.existing, { number: 7, url: "https://github.com/x/7", title: TITLE });
    assert.equal(calls.length, 1);
  });

  it("opens the issue with the provider-change label when asked to", async () => {
    const { impl, calls } = fakeFetch(
      () => Response.json({ items: [] }),
      () => Response.json({ number: 12, html_url: "https://github.com/x/12", title: TITLE }, { status: 201 })
    );
    const outcome = await reporter(impl).report({ ...report, dryRun: false });
    assert.equal(outcome.created, true);
    assert.equal(outcome.issue?.number, 12);
    assert.equal(calls[1]!.url, `https://api.github.com/repos/${REPO_SLUG}/issues`);
    const sent = JSON.parse(String(calls[1]!.init.body));
    assert.equal(sent.title, TITLE);
    assert.deepEqual(sent.labels, ["provider-change"]);
  });

  it("refuses unknown providers and empty reports", async () => {
    await assert.rejects(reporter().report({ ...report, provider: "nope" }));
    await assert.rejects(reporter().report({ ...report, issues: ["  "] }));
  });
});
