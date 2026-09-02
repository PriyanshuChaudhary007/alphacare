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

const pickVoice = (
  voices: SpeechSynthesisVoice[],
  lang: string,
  preferred: string[]
): SpeechSynthesisVoice | null => {
  for (const name of preferred) {
    const match = voices.find((voice) =>
      voice.name.toLowerCase().includes(name.toLowerCase())
    );
    if (match) return match;
  }

  const langPrefix = lang.split("-")[0];
  return voices.find((voice) => voice.lang.startsWith(langPrefix)) ?? null;
};

export interface SpeakOptions {
  lang: string;
  rate: number;
  pitch: number;
  preferredVoices: string[];
}

/**
 * Chrome silently truncates utterances longer than roughly fifteen seconds, so
 * split on sentence boundaries and queue the pieces separately.
 */
const splitIntoChunks = (text: string, limit = 180): string[] => {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (current && current.length + sentence.length > limit) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += sentence;
    }
  }

  if (current.trim()) chunks.push(current.trim());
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
  const voices = await getVoices();
  const voice = pickVoice(voices, options.lang, options.preferredVoices);

  for (const chunk of splitIntoChunks(text)) {
    await speakChunk(chunk, voice, options);
  }
};

export const cancelSpeech = (): void => {
  if (typeof window === "undefined") return;
  window.speechSynthesis.cancel();
};
