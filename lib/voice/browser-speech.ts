/**
 * Thin wrappers over the browser's Web Speech API — the free replacement for
 * Vapi's hosted Deepgram transcriber and ElevenLabs voice.
 *
 * Speech *synthesis* is in TypeScript's DOM lib; speech *recognition* is still
 * vendor-prefixed and is not, so it is declared here.
 */

interface SpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResult {
  readonly length: number;
  readonly isFinal: boolean;
  readonly [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  readonly [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const getRecognitionCtor = (): SpeechRecognitionCtor | null => {
  if (typeof window === "undefined") return null;

  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };

  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** True when this browser can both listen and speak. Firefox fails the first. */
export const isSpeechSupported = (): boolean =>
  getRecognitionCtor() !== null &&
  typeof window !== "undefined" &&
  "speechSynthesis" in window;

export const createRecognition = (
  lang: string
): SpeechRecognitionLike | null => {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = lang;
  // One utterance per session: `onend` then hands control back to the turn
  // loop, which decides whether to listen again. Continuous mode would keep
  // the mic open while the assistant is talking.
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  return recognition;
};

/** Pulls the best final transcript out of a recognition result event. */
export const readFinalTranscript = (
  event: SpeechRecognitionEventLike
): string => {
  let transcript = "";

  for (let i = event.resultIndex; i < event.results.length; i += 1) {
    const result = event.results[i];
    if (result.isFinal) transcript += result[0].transcript;
  }

  return transcript.trim();
};

/**
 * Chrome populates its voice list asynchronously and returns an empty array on
 * the first call, so wait for `voiceschanged` once before giving up.
 */
const getVoices = (): Promise<SpeechSynthesisVoice[]> =>
  new Promise((resolve) => {
    const existing = window.speechSynthesis.getVoices();
    if (existing.length > 0) return resolve(existing);

    const timeout = setTimeout(() => {
      window.speechSynthesis.onvoiceschanged = null;
      resolve(window.speechSynthesis.getVoices());
    }, 1000);

    window.speechSynthesis.onvoiceschanged = () => {
      clearTimeout(timeout);
      window.speechSynthesis.onvoiceschanged = null;
      resolve(window.speechSynthesis.getVoices());
    };
  });

/**
 * Scores a voice on how human it sounds, highest first.
 *
 * The Web Speech API exposes no quality field, so this leans on the two signals
 * that do correlate with it. Names containing "natural" or "neural" are the
 * modern generative voices — Edge ships the Microsoft Natural set on Windows and
 * they are the difference between a person and a train announcement. Beyond
 * that, `localService === false` means the audio is rendered server side, which
 * is nearly always the better-sounding option; the offline voices are the old
 * formant synthesisers (Microsoft David, Zira, eSpeak).
 */
const scoreVoice = (
  voice: SpeechSynthesisVoice,
  lang: string,
  preferred: string[]
): number => {
  const name = voice.name.toLowerCase();
  let score = 0;

  if (/natural|neural/.test(name)) score += 100;
  if (!voice.localService) score += 40;

  // Earlier entries in the caller's list outrank later ones.
  const rank = preferred.findIndex((candidate) =>
    name.includes(candidate.toLowerCase())
  );
  if (rank !== -1) score += 30 - rank;

  // An exact locale match ("en-US") beats a merely related one ("en-IN").
  if (voice.lang.replace("_", "-").toLowerCase() === lang.toLowerCase()) {
    score += 10;
  }

  // Genuinely bad legacy voices, kept only as a last resort.
  if (/zira|david|hazel|espeak|compact/.test(name)) score -= 50;

  return score;
};

const pickVoice = (
  voices: SpeechSynthesisVoice[],
  lang: string,
  preferred: string[]
): SpeechSynthesisVoice | null => {
  const langPrefix = lang.split("-")[0].toLowerCase();
  const candidates = voices.filter((voice) =>
    voice.lang.replace("_", "-").toLowerCase().startsWith(langPrefix)
  );

  // Better a wrong-language voice than no speech at all.
  const pool = candidates.length > 0 ? candidates : voices;
  if (pool.length === 0) return null;

  return pool.reduce((best, voice) =>
    scoreVoice(voice, lang, preferred) > scoreVoice(best, lang, preferred)
      ? voice
      : best
  );
};

export interface SpeakOptions {
  lang: string;
  rate: number;
  pitch: number;
  preferredVoices: string[];
}

/**
 * Removes anything a synthesiser would read out literally.
 *
 * The model is told not to write markdown, but it still slips out, and
 * "asterisk asterisk sleep asterisk asterisk" instantly breaks the illusion of
 * talking to a person. Emoji and bullet glyphs get the same treatment.
 */
const sanitizeForSpeech = (text: string): string =>
  text
    // Emoji and pictographs.
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, "")
    // Bold/italic/code markers, kept as the word between them.
    .replace(/(\*\*|__|[*_`~])(.*?)\1/g, "$2")
    // Leftover single markers and heading hashes.
    .replace(/[*_`~#]/g, "")
    // List bullets at the start of a line.
    .replace(/^[\s>]*[-•·–—]\s+/gm, "")
    // "and/or" reads as "and slash or"; a comma is closer to speech.
    .replace(/(\w)\/(\w)/g, "$1, $2")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Chrome silently truncates utterances longer than roughly fifteen seconds, so
 * long replies have to be queued in pieces.
 *
 * Splits between sentences only. An earlier version cut at a fixed character
 * count, which chopped sentences in half — and because every chunk is a separate
 * utterance with its own intonation curve, a mid-sentence cut lands as a flat
 * pause in the wrong place. That is most of what made the voice sound robotic.
 * A sentence longer than the limit on its own falls back to clause boundaries.
 */
const splitIntoChunks = (text: string, limit = 240): string[] => {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    if (current.trim()) chunks.push(current.trim());
    current = "";
  };

  for (const sentence of sentences) {
    if (sentence.trim().length > limit) {
      flush();
      // Break at commas so the pause at least lands where a speaker would take
      // a breath, rather than mid-phrase.
      let clause = "";
      for (const part of sentence.split(/(?<=,)\s*/)) {
        if (clause && clause.length + part.length > limit) {
          chunks.push(clause.trim());
          clause = part;
        } else {
          clause += part;
        }
      }
      if (clause.trim()) chunks.push(clause.trim());
      continue;
    }

    if (current && current.length + sentence.length > limit) flush();
    current += sentence;
  }

  flush();
  return chunks;
};

const speakChunk = (
  text: string,
  voice: SpeechSynthesisVoice | null,
  options: SpeakOptions
): Promise<void> =>
  new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = options.lang;
    utterance.rate = options.rate;
    utterance.pitch = options.pitch;
    if (voice) utterance.voice = voice;

    // Resolve on either outcome. `cancel()` surfaces as an error in some
    // browsers and as `end` in others, and an unresolved promise here would
    // stall the whole conversation.
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();

    window.speechSynthesis.speak(utterance);
  });

/** Speaks `text` and resolves once the browser has finished (or was cancelled). */
export const speak = async (
  text: string,
  options: SpeakOptions
): Promise<void> => {
  const spoken = sanitizeForSpeech(text);
  if (!spoken) return;

  const voices = await getVoices();
  const voice = pickVoice(voices, options.lang, options.preferredVoices);

  for (const chunk of splitIntoChunks(spoken)) {
    await speakChunk(chunk, voice, options);
  }
};

export const cancelSpeech = (): void => {
  if (typeof window === "undefined") return;
  window.speechSynthesis.cancel();
};
