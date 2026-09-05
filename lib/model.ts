import { google } from "@ai-sdk/google";
import { groq } from "@ai-sdk/groq";
import { APICallError, RetryError, type LanguageModelV1 } from "ai";

/**
 * The primary model every AI call in this app runs on.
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
 * The model used only once Gemini's free-tier quota is spent.
 *
 * Chosen for the daily allowance, which is the failure this fallback exists to
 * absorb: Groq's free tier gives this model 1,000 requests per day against the
 * 20 that took out `gemini-3.5-flash`. The binding limit is tokens rather than
 * requests — 30 requests/minute, 8K tokens/minute, 200K tokens/day — and a
 * voice turn resends the whole conversation, so a long checkup can hit the
 * per-minute token ceiling well before the daily request count.
 *
 * `@ai-sdk/groq` types this as a union with `(string & {})`, so an ID the
 * installed version has not heard of is still accepted.
 */
export const GROQ_MODEL = "openai/gpt-oss-120b";

/**
 * Whether a failed AI call failed because a free-tier allowance ran out.
 *
 * Keys on the HTTP status rather than the message text, so it reads the same on
 * either provider: both report an exhausted quota as 429. The AI SDK retries a
 * 429 twice before giving up and hands back a `RetryError` wrapping the last
 * attempt, so the real status lives one level down.
 */
export const isQuotaError = (error: unknown): boolean => {
  const cause = RetryError.isInstance(error) ? error.lastError : error;
  return APICallError.isInstance(cause) && cause.statusCode === 429;
};

/** Shown to the user when {@link isQuotaError} is true. */
export const QUOTA_MESSAGE =
  "The AI service has hit its daily free limit. Please try again tomorrow.";

/**
 * Runs an AI call on {@link GEMINI_MODEL}, and retries it on
 * {@link GROQ_MODEL} if — and only if — Gemini refused for lack of quota.
 *
 * Every AI call in the app goes through here, which is why `run` takes the
 * model instead of the caller picking one: a caller cannot accidentally opt out
 * of the fallback, and the two providers cannot drift apart in their options.
 *
 * The narrow trigger is the point. A 429 is the one failure a second provider
 * can actually fix; a bad prompt or an invalid schema fails identically on both
 * and would just cost a second round trip before showing the same error. So
 * anything that is not a quota error propagates untouched.
 *
 * Requires `GROQ_API_KEY`. Without it this is a deliberate no-op that rethrows,
 * leaving the pre-existing {@link QUOTA_MESSAGE} behaviour exactly as it was —
 * so the app runs unchanged on a checkout that has only the Google key.
 *
 * If the fallback fails too, the *original* Gemini error is what surfaces. The
 * user's situation is "the primary model is out of quota for today", and that
 * reads better than a Groq-specific 401 from a key they mistyped.
 *
 * Worth knowing when the fallback does fire: `@ai-sdk/groq` at v1.x has no
 * constrained decoding, so `generateObject` sends the schema as instructions in
 * the prompt rather than as a `json_schema` the server enforces (Gemini does
 * enforce it). The SDK still validates the reply against the zod schema, so a
 * model that ignores the shape throws rather than returning something wrong —
 * a fallback that occasionally fails loudly, not one that quietly degrades.
 */
export async function withModelFallback<T>(
  run: (model: LanguageModelV1) => Promise<T>
): Promise<T> {
  try {
    return await run(google(GEMINI_MODEL));
  } catch (error) {
    if (!isQuotaError(error) || !process.env.GROQ_API_KEY) throw error;

    console.warn(
      `${GEMINI_MODEL} is out of free-tier quota; retrying on ${GROQ_MODEL}.`
    );

    try {
      return await run(groq(GROQ_MODEL));
    } catch (fallbackError) {
      console.error(`Fallback to ${GROQ_MODEL} failed:`, fallbackError);
      throw error;
    }
  }
}

