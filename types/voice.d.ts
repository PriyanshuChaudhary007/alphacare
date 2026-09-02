type VoiceRole = "user" | "assistant" | "system";

interface VoiceMessage {
  role: VoiceRole;
  content: string;
}

/** Picks which server-side system prompt drives the conversation. */
type VoiceAssistantId = "consultant" | "intake";

/**
 * Describes a voice assistant. Replaces Vapi's CreateAssistantDTO — the
 * transcriber/voice/model provider blocks are gone because speech recognition
 * and synthesis now run in the browser and the model is always Gemini.
 *
 * The system prompt is deliberately absent: it lives on the server so the chat
 * endpoint can never be handed an arbitrary prompt to execute.
 */
interface VoiceAgentConfig {
  id: VoiceAssistantId;
  name: string;
  /** Spoken as soon as the call connects, before listening starts. */
  firstMessage: string;
  voice?: {
    lang?: string;
    rate?: number;
    pitch?: number;
    /** Tried in order against the browser's installed voices. */
    preferredVoices?: string[];
  };
}

interface VoiceAgentEvents {
  "call-start": () => void;
  /** A conversation finished normally and its transcript is worth saving. */
  "call-end": () => void;
  "speech-start": () => void;
  "speech-end": () => void;
  /**
   * True while the assistant is waiting on a reply from the model. Lets the UI
   * distinguish "working on it" from "listening to you", which otherwise look
   * identical and read as the call having died.
   */
  thinking: (isThinking: boolean) => void;
  message: (message: VoiceMessage) => void;
  /**
   * The call is over and the microphone is already released. Recoverable
   * problems never reach here — the assistant says those out loud and keeps
   * going — so a listener can treat this as final and does not need to call
   * `stop()` itself. It arrives instead of `call-end`, not alongside it,
   * because a failed call has no transcript worth saving.
   */
  error: (error: Error) => void;
}

type VoiceAgentEvent = keyof VoiceAgentEvents;

interface VoiceAgentStartOptions {
  variableValues?: Record<string, string | undefined>;
}
