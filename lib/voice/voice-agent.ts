import {
  cancelSpeech,
  createRecognition,
  isSpeechSupported,
  readFinalTranscript,
  speak,
  type SpeakOptions,
  type SpeechRecognitionLike,
} from "./browser-speech";

const DEFAULT_VOICE: SpeakOptions = {
  lang: "en-US",
  // A shade under conversational pace: fast enough not to drone, slow enough
  // that the synthesiser keeps its sentence intonation. Going lower makes even
  // a neural voice sound like a machine reading a list.
  rate: 1.02,
  pitch: 1,
  // Named fallbacks only. pickVoice ranks the browser's installed voices by
  // quality first, so on Edge the Microsoft Natural (neural) voices win without
  // being listed here; these are the best of what is left elsewhere.
  preferredVoices: [
    "Ava",
    "Emma",
    "Jenny",
    "Aria",
    "Samantha",
    "Google US English",
  ],
};

/**
 * Drives a spoken conversation using browser speech recognition, browser
 * speech synthesis, and Gemini (via /api/voice/chat) for the replies.
 *
 * Exposes the same on/off/start/stop surface the Vapi web SDK did, so callers
 * only had to change which object they import.
 */
class VoiceAgent {
  private listeners = new Map<VoiceAgentEvent, Set<(...args: never[]) => void>>();

  private active = false;
  private recognition: SpeechRecognitionLike | null = null;
  private recognizing = false;
  private speaking = false;
  /** True while waiting on Gemini, so the mic stays shut between turns. */
  private thinking = false;

  private assistantId: VoiceAssistantId = "consultant";
  private variables: Record<string, string> = {};
  private history: VoiceMessage[] = [];
  private voiceOptions: SpeakOptions = DEFAULT_VOICE;
  private abortController: AbortController | null = null;

  /** Consecutive failed turns; a run of them ends the call instead of looping. */
  private failedTurns = 0;
  private static readonly MAX_FAILED_TURNS = 2;

  /**
   * Consecutive recognition transport errors. Chrome runs recognition against
   * Google's servers, so a dead connection would otherwise reopen the mic
   * forever without ever producing a transcript.
   */
  private micErrors = 0;
  private static readonly MAX_MIC_ERRORS = 3;

  // Incremented on every stop() so that awaited work belonging to a finished
  // call cannot resume the loop or emit into the next one.
  private session = 0;

  on<E extends VoiceAgentEvent>(event: E, handler: VoiceAgentEvents[E]): void {
    const handlers = this.listeners.get(event) ?? new Set();
    handlers.add(handler as (...args: never[]) => void);
    this.listeners.set(event, handlers);
  }

  off<E extends VoiceAgentEvent>(event: E, handler: VoiceAgentEvents[E]): void {
    this.listeners.get(event)?.delete(handler as (...args: never[]) => void);
  }

  private emit<E extends VoiceAgentEvent>(
    event: E,
    ...args: Parameters<VoiceAgentEvents[E]>
  ): void {
    this.listeners.get(event)?.forEach((handler) => {
      (handler as (...a: Parameters<VoiceAgentEvents[E]>) => void)(...args);
    });
  }

  private fail(message: string): void {
    this.emit("error", new Error(message));
  }

  /** Single writer for `thinking`, so the UI can never fall out of step with it. */
  private setThinking(value: boolean): void {
    if (this.thinking === value) return;

    this.thinking = value;
    this.emit("thinking", value);
  }

  /**
   * Ends the call because of an unrecoverable failure.
   *
   * Releases the microphone first, then reports the error. Deliberately does not
   * emit `call-end`: the conversation never really happened, so listeners must
   * not treat it as a finished checkup worth saving.
   */
  private abandon(message: string): void {
    this.teardown();
    this.fail(message);
  }

  async start(
    config: VoiceAgentConfig,
    options: VoiceAgentStartOptions = {}
  ): Promise<void> {
    if (this.active) return;

    if (!isSpeechSupported()) {
      this.fail(
        "This browser cannot run voice calls. Speech recognition needs Chrome, Edge, or Safari."
      );
      return;
    }

    this.session += 1;
    this.active = true;
    this.history = [];
    this.failedTurns = 0;
    this.micErrors = 0;
    this.assistantId = config.id;
    this.variables = Object.fromEntries(
      Object.entries(options.variableValues ?? {}).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string"
      )
    );
    this.voiceOptions = { ...DEFAULT_VOICE, ...config.voice };

    this.emit("call-start");

    if (config.firstMessage) {
      await this.say(config.firstMessage);
    }

    this.listen();
  }

  stop(): void {
    if (!this.teardown()) return;

    this.emit("call-end");
  }

  /**
   * Releases the microphone, speech synthesis, and any in-flight request, and
   * invalidates the session so awaited work from this call cannot resume the
   * loop. Returns false when there was no live call to tear down.
   */
  private teardown(): boolean {
    if (!this.active) return false;

    this.active = false;
    this.session += 1;

    this.abortController?.abort();
    this.abortController = null;

    // abort() rather than stop() so no trailing result fires after the call.
    this.stopRecognition();

    cancelSpeech();
    this.speaking = false;
    this.setThinking(false);

    return true;
  }

  /** Speaks a line, records it, and keeps the mic closed while it plays. */
  private async say(text: string): Promise<void> {
    const session = this.session;

    // The mic must be shut before synthesis starts, or recognition hears the
    // assistant and answers itself.
    this.stopRecognition();

    this.speaking = true;
    this.history.push({ role: "assistant", content: text });
    this.emit("message", { role: "assistant", content: text });
    this.emit("speech-start");

    await speak(text, this.voiceOptions);

    // A stop() during synthesis bumps the session; don't touch shared state.
    if (session !== this.session) return;

    this.speaking = false;
    this.emit("speech-end");
  }

  private stopRecognition(): void {
    if (!this.recognition) return;

    this.recognition.onresult = null;
    this.recognition.onerror = null;
    this.recognition.onend = null;
    this.recognition.abort();
    this.recognition = null;
    this.recognizing = false;
  }

  private listen(): void {
    if (!this.active || this.speaking || this.thinking || this.recognizing) return;

    const session = this.session;
    const recognition = createRecognition(this.voiceOptions.lang);
    if (!recognition) {
      this.fail("Speech recognition is unavailable in this browser.");
      return;
    }

    recognition.onresult = (event) => {
      if (session !== this.session) return;

      const transcript = readFinalTranscript(event);
      if (!transcript) return;

      // A transcript proves the transport is healthy again.
      this.micErrors = 0;

      this.history.push({ role: "user", content: transcript });
      this.emit("message", { role: "user", content: transcript });
      void this.respond();
    };

    recognition.onerror = (event) => {
      if (session !== this.session) return;

      // Silence and self-inflicted aborts are normal; `onend` re-opens the mic.
      if (event.error === "no-speech" || event.error === "aborted") return;

      // A dropped connection to the recognition service usually recovers on the
      // next session, so retry a few times before giving up on the call.
      if (event.error === "network") {
        this.micErrors += 1;
        if (this.micErrors < VoiceAgent.MAX_MIC_ERRORS) return;

        this.abandon(
          "Lost the connection to the speech service. Check your internet and start the call again."
        );
        return;
      }

      // Nothing more can be heard, so end the call rather than leaving a dead
      // microphone open behind a UI that still looks live.
      this.abandon(
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Microphone access was blocked. Allow it and start the call again."
          : `The microphone stopped working (${event.error}). Please start the call again.`
      );
    };

    recognition.onend = () => {
      this.recognizing = false;
      if (session !== this.session) return;
      // Chrome ends a session after every pause, so re-open the mic whenever
      // the assistant is neither talking nor waiting on a reply.
      if (this.active && !this.speaking && !this.thinking) this.listen();
    };

    this.recognition = recognition;

    try {
      recognition.start();
      this.recognizing = true;
    } catch {
      // start() throws if a previous session has not fully torn down yet;
      // onend will bring us back here.
      this.recognizing = false;
    }
  }

  /**
   * Handles a turn the assistant could not complete. A one-off failure is spoken
   * aloud and the call carries on, because silence in a voice conversation is
   * indistinguishable from the app being broken. A run of them ends the call.
   */
  private async turnFailed(message: string): Promise<void> {
    this.failedTurns += 1;

    if (this.failedTurns >= VoiceAgent.MAX_FAILED_TURNS) {
      this.abandon(message);
      return;
    }

    this.setThinking(false);
    await this.say("Sorry, I had trouble answering that. Could you say it again?");
  }

  /** Sends the transcript to Gemini and speaks whatever comes back. */
  private async respond(): Promise<void> {
    const session = this.session;

    this.setThinking(true);
    this.stopRecognition();

    this.abortController?.abort();
    this.abortController = new AbortController();

    try {
      const response = await fetch("/api/voice/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assistantId: this.assistantId,
          variables: this.variables,
          messages: this.history,
        }),
        signal: this.abortController.signal,
      });

      if (session !== this.session) return;

      // Signing in again is the only way out, so don't keep the mic open.
      if (response.status === 401) {
        this.abandon("Your session expired. Sign in again to continue the call.");
        return;
      }

      // The daily model quota is spent. Retrying cannot help, so end the call
      // with the real reason rather than asking the user to repeat themselves
      // three times first. `abandon` does not save the transcript, which is the
      // right outcome here: grading it needs another model call that would hit
      // the same wall, so there is no feedback to be had until the quota resets.
      if (response.status === 429) {
        const data: { error?: string } = await response
          .json()
          .catch(() => ({}));
        this.abandon(
          data.error ??
            "The AI service has hit its daily limit. Please try again tomorrow."
        );
        return;
      }

      if (!response.ok) {
        await this.turnFailed("The assistant could not respond. Please try again.");
        return;
      }

      const data: { reply?: string; endCall?: boolean } = await response.json();
      if (session !== this.session) return;

      const reply = data.reply?.trim();
      if (!reply) {
        await this.turnFailed("The assistant returned an empty response.");
        return;
      }

      this.failedTurns = 0;
      this.setThinking(false);
      await this.say(reply);

      // The assistant decided the checkup is over. Hanging up here is what
      // emits `call-end`, and `call-end` is what saves the transcript — waiting
      // for the user to press End instead means a finished conversation that
      // never produces feedback.
      if (data.endCall && session === this.session) this.stop();
    } catch (error) {
      // An abort means stop() was called; that is not a failure worth showing.
      if (error instanceof Error && error.name === "AbortError") return;
      if (session !== this.session) return;

      await this.turnFailed(
        "The assistant could not be reached. Check your connection."
      );
    } finally {
      if (session === this.session) {
        this.setThinking(false);
        if (this.active && !this.speaking) this.listen();
      }
    }
  }
}

export const voiceAgent = new VoiceAgent();
