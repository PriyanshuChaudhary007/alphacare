import { APICallError, RetryError } from "ai";

/**
 * The Gemini model every AI call in this app runs on.
 *
 * Kept in one place because a model ID is a moving target: Google retires older
 * generations, and a retired ID fails at request time with a 404 rather than at
 * build time. `gemini-2.0-flash-001` was retired and took out voice replies,
 * checkup generation, and feedback all at once — having the ID in four separate
 * files made that four bugs instead of one.
 *
 * Deliberately a pinned version rather than a floating alias such as
 * `gemini-flash-latest`, so a release on Google's side cannot change how the
 * health consultant behaves without a code change here first.
 *
 * To check this is still live: `GET https://generativelanguage.googleapis.com/
 * v1beta/models?key=$GOOGLE_GENERATIVE_AI_API_KEY` lists what the key can use.
 *
 * Flash-**Lite** rather than Flash, for two measured reasons:
 *
 * 1. Free-tier daily quota. `gemini-3.5-flash` allows 20 requests per project
 *    per day (the 429 reports `quotaValue: 20` against
 *    `GenerateRequestsPerDayPerProjectPerModel-FreeTier`). A voice checkup
 *    spends one request per conversational turn plus one to grade it, so two
 *    checkups exhausted the whole day and every later call failed. Lite is a
 *    separate, far larger bucket. Quotas are per *project*, not per key, so
 *    issuing another key would not have helped; they reset at midnight Pacific.
 * 2. Latency. Lite answered a warm-up prompt in ~1.0s against ~2.2s for
 *    `gemini-3.6-flash`, and `gemini-3.7-flash` did not return inside 45s.
 *    Between turns of a spoken conversation that delay is silence, so the
 *    faster model is also the better-sounding one.
 *
 * Verified on this ID before switching: native structured output accepts the
 * `feedbackSchema` array shape and returns all five health categories, and the
 * model honours the END_CALL marker contract (withheld mid-conversation,
 * emitted once the checkup is finished).
 */
export const GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * True when a model call failed because the free-tier quota is spent, rather
 * than for any reason retrying could fix.
 *
 * Worth singling out because the two failures need opposite handling. An
 * ordinary hiccup should be retried; a spent daily quota cannot succeed until
 * the quota resets, so retrying only burns the user's time and tells them
 * "please try again" for something trying again cannot fix.
 *
 * The SDK wraps the provider error twice — a `RetryError` (its own attempts
 * having failed) around an `APICallError` carrying `statusCode: 429` — so both
 * layers have to be unwrapped to see it.
 */
export const isQuotaError = (error: unknown): boolean => {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  return APICallError.isInstance(cause) && cause.statusCode === 429;
};

/** Shown to the user when {@link isQuotaError} is true. */
export const QUOTA_MESSAGE =
  "The AI service has hit its daily free limit. Please try again tomorrow.";
