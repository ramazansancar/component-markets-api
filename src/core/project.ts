/** Where this project lives. Used in the User-Agent and in "report this" links. */
export const REPO_SLUG = "ramazansancar/component-markets-api";
export const REPO_URL = `https://github.com/${REPO_SLUG}`;

/** Label put on provider-change issues. It has to exist in the repository for links and the API to apply it. */
export const PROVIDER_CHANGE_LABEL = "provider-change";

export const providerChangeIssueTitle = (provider: string, subject: string): string => `${provider}: response format changed (${subject})`;

export const SERVICE_NAME = "component-markets-api";

/** Longest issue body put into a link; browsers and GitHub cap URL length. */
const MAX_DETAILS = 1500;

/**
 * A link that opens a pre-filled "provider changed" issue.
 *
 * The parameters fill the fields of `.github/ISSUE_TEMPLATE/provider-change.yml`
 * by their ids, so the reporter only has to press submit. Only the provider,
 * what was being read and the schema problems go in: never the query or the
 * response, which are the caller's business.
 */
export const providerChangeIssueUrl = (provider: string, subject: string, issues: readonly string[]): string => {
  const details = [`Subject: ${subject}`, "", "Schema problems:", ...issues.slice(0, 10).map((issue) => `- ${issue}`)].join("\n");
  const params = new URLSearchParams({
    template: "provider-change.yml",
    title: providerChangeIssueTitle(provider, subject),
    labels: PROVIDER_CHANGE_LABEL,
    provider,
    details: details.length > MAX_DETAILS ? `${details.slice(0, MAX_DETAILS)}\n...` : details,
  });
  return `${REPO_URL}/issues/new?${params.toString()}`;
};
