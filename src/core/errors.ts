/**
 * Base class for every error this project raises on purpose.
 *
 * `status` is the HTTP status the API answers with and `code` a stable,
 * machine-readable name, so an agent can branch on the kind of failure without
 * parsing the message.
 */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = new.target.name;
  }
}

/** Bad environment. Fatal at startup. */
export class ConfigError extends AppError {
  constructor(message: string) {
    super(message, 500, "config_error");
  }
}

/** The caller asked for something malformed. */
export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 400, "validation_error", details);
  }
}

/** A provider answered with an error, or could not be reached. */
export class ProviderApiError extends AppError {
  constructor(
    readonly provider: string,
    message: string,
    /** The provider's HTTP status, or 0 when no response arrived. */
    readonly upstreamStatus: number,
    details?: Record<string, unknown>
  ) {
    super(message, ProviderApiError.statusFor(upstreamStatus), ProviderApiError.codeFor(upstreamStatus), {
      provider,
      upstreamStatus,
      ...details,
    });
  }

  /**
   * Maps the provider's status onto ours. A 404 from the provider is a 404 for
   * the caller - the part does not exist there - while auth and server
   * failures on the provider's side are a bad gateway from the caller's point
   * of view: their request was fine, the upstream call was not.
   */
  private static statusFor(upstream: number): number {
    if (upstream === 404) return 404;
    if (upstream === 429) return 429;
    if (upstream === 0) return 504;
    return 502;
  }

  private static codeFor(upstream: number): string {
    if (upstream === 404) return "not_found";
    if (upstream === 429) return "rate_limited";
    if (upstream === 401 || upstream === 403) return "provider_auth_failed";
    if (upstream === 0) return "provider_unreachable";
    return "provider_error";
  }
}

/**
 * A provider answered, but not in the shape its adapter was written for: a
 * field the adapter reads is gone or changed type. Raised instead of letting
 * `undefined` flow into an offer, so a site redesign shows up as one clear
 * error naming the fields, not as offers with silently wrong prices.
 */
export class ProviderSchemaError extends AppError {
  constructor(
    readonly provider: string,
    /** What was being read, e.g. "search response". */
    readonly subject: string,
    /** Paths and expectations only, never the values: those can be large or carry anything. */
    readonly issues: string[]
  ) {
    super(
      `${provider} returned a ${subject} this adapter does not understand - the provider may have changed its format. ` +
        `First problems: ${issues.slice(0, 5).join("; ")}`,
      502,
      "provider_schema_changed",
      { provider, subject, issues: issues.slice(0, 20) }
    );
  }
}

/** The provider has no way to do this, or this project does not implement it yet. */
export class NotSupportedError extends AppError {
  constructor(
    readonly provider: string,
    readonly capability: string,
    reason: string
  ) {
    super(`${capability} is not available for ${provider}: ${reason}`, 501, "not_supported", { provider, capability });
  }
}

/** Serialisable shape used by the HTTP API and MCP tool errors. */
export const errorBody = (error: unknown) => {
  if (error instanceof AppError) {
    return {
      error: { code: error.code, message: error.message, ...error.details },
    };
  }
  return {
    error: {
      code: "internal_error",
      message: error instanceof Error ? error.message : String(error),
    },
  };
};

export type ErrorBody = ReturnType<typeof errorBody>["error"];

export const errorStatus = (error: unknown): number => (error instanceof AppError ? error.status : 500);
