import type { Config } from "../core/config.js";
import { AppError, ValidationError } from "../core/errors.js";
import { HttpClient } from "../core/http.js";
import { PROVIDER_CHANGE_LABEL, providerChangeIssueTitle, providerChangeIssueUrl, REPO_SLUG, REPO_URL } from "../core/project.js";
import type { Redactor } from "../core/redact.js";
import { VERSION } from "../core/version.js";

const GITHUB_API = "https://api.github.com";
const MAX_NOTE = 2000;
const MAX_ISSUES = 20;

export interface ProviderChangeReport {
  provider: string;
  /** From the warning: what was being read. */
  subject: string;
  /** From the warning: paths and expectations. */
  issues: string[];
  /** Anything the user wants to add, e.g. what they searched for. */
  note?: string;
  /** Default true: show what would be filed and whether it already exists, file nothing. */
  dryRun?: boolean;
}

export interface ExistingIssue {
  number: number;
  url: string;
  title: string;
}

export interface ReportOutcome {
  dryRun: boolean;
  /** True when an issue was opened by this call. */
  created: boolean;
  title: string;
  body: string;
  /** An open issue with the same title, if there is one. Nothing new is filed then. */
  existing: ExistingIssue | null;
  /** The issue opened by this call. */
  issue: ExistingIssue | null;
  /** Pre-filled form for filing by hand. */
  manualUrl: string;
}

interface GitHubIssue {
  number: number;
  html_url: string;
  title: string;
}

/**
 * Files "provider changed its format" issues on this project's repository.
 *
 * Opening an issue publishes text under the user's GitHub account, so it is
 * opt-in twice: it needs GITHUB_TOKEN, and every call is a dry run unless it
 * says otherwise. A dry run shows the exact title and body and looks for an
 * open issue with the same title, so one format change becomes one issue no
 * matter how many users hit it.
 */
export const createIssueReporter = (
  config: Config,
  options: { knownProviders: readonly string[]; fetch?: typeof fetch; redactor: Redactor }
) => {
  const http = new HttpClient({ fetch: options.fetch, redactor: options.redactor });
  const token = config.githubToken;

  const headers = () => ({
    accept: "application/vnd.github+json",
    authorization: `Bearer ${token}`,
    "x-github-api-version": "2022-11-28",
  });

  const bodyFor = (report: ProviderChangeReport, issues: string[]): string =>
    [
      `**Provider:** \`${report.provider}\``,
      `**Subject:** ${report.subject}`,
      `**Version:** ${VERSION}`,
      "",
      "The provider's response did not match what its adapter expects. Schema problems (paths and expectations only):",
      "",
      ...issues.map((issue) => `- \`${issue.replace(/`/g, "'")}\``),
      ...(report.note?.trim()
        ? ["", "**Note from the reporter:**", "", options.redactor.redact(report.note.trim().slice(0, MAX_NOTE))]
        : []),
      "",
      "_Filed with the issue_report tool._",
    ].join("\n");

  const findExisting = async (title: string): Promise<ExistingIssue | null> => {
    const q = `repo:${REPO_SLUG} is:issue is:open in:title "${title.replace(/"/g, "")}"`;
    const result = await http.json<{ items?: GitHubIssue[] }>(
      "github",
      `${GITHUB_API}/search/issues?${new URLSearchParams({ q, per_page: "10" })}`,
      {
        headers: headers(),
      }
    );
    const match = (result.items ?? []).find((item) => item.title === title);
    return match ? { number: match.number, url: match.html_url, title: match.title } : null;
  };

  return {
    /** Whether issues can be filed from here. */
    enabled: (): boolean => token !== undefined,

    report: async (report: ProviderChangeReport): Promise<ReportOutcome> => {
      const provider = report.provider.trim().toLowerCase();
      if (!options.knownProviders.includes(provider)) {
        throw new ValidationError(`Unknown provider "${report.provider}".`);
      }
      const subject = report.subject.trim().slice(0, 100);
      if (!subject) throw new ValidationError("subject must not be empty");
      const issues = report.issues
        .map((issue) => issue.trim().slice(0, 300))
        .filter(Boolean)
        .slice(0, MAX_ISSUES);
      if (issues.length === 0) throw new ValidationError("issues must list at least one schema problem");

      const title = providerChangeIssueTitle(provider, subject);
      const body = bodyFor({ ...report, provider, subject }, issues);
      const manualUrl = providerChangeIssueUrl(provider, subject, issues);
      const dryRun = report.dryRun ?? true;

      if (!token) {
        throw new AppError(
          `Filing issues from here needs GITHUB_TOKEN. Open the pre-filled form instead: ${manualUrl}`,
          400,
          "github_token_missing",
          { manualUrl, repository: REPO_URL }
        );
      }

      const existing = await findExisting(title);
      if (dryRun || existing) {
        return { dryRun, created: false, title, body, existing, issue: null, manualUrl };
      }

      const created = await http.json<GitHubIssue>("github", `${GITHUB_API}/repos/${REPO_SLUG}/issues`, {
        method: "POST",
        headers: { ...headers(), "content-type": "application/json" },
        // GitHub silently drops labels from users without push access; the title still groups reports.
        body: JSON.stringify({ title, body, labels: [PROVIDER_CHANGE_LABEL] }),
        retries: 0,
      });
      return {
        dryRun: false,
        created: true,
        title,
        body,
        existing: null,
        issue: { number: created.number, url: created.html_url, title: created.title },
        manualUrl,
      };
    },
  };
};
