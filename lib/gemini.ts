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
 */
export const GEMINI_MODEL = "gemini-3.5-flash";
