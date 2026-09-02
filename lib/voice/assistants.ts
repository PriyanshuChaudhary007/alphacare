/**
 * System prompts for the voice assistants. Server-only: the chat route looks
 * prompts up by id so a caller can never hand it a prompt of its own to run.
 */

/**
 * How the assistant hangs up.
 *
 * Vapi gave the hosted assistant an `endCall` tool; the browser agent has no
 * equivalent, so the model signals it is done by appending this marker to its
 * last line. The chat route strips it before the text is ever spoken and tells
 * the client to end the call, which is what triggers saving the transcript.
 * Without it a finished checkup sits with the microphone open forever and no
 * feedback is ever written.
 *
 * Angle brackets so it cannot collide with the `{{variable}}` placeholders.
 */
export const END_CALL_MARKER = "<<END_CALL>>";

/**
 * Shared closing rules. Kept in one place because a marker the model forgets to
 * emit is a call that never ends, and both assistants need it worded the same.
 */
const CLOSING_RULES = `Ending the call:
- When the conversation is genuinely finished, say your closing line and then append ${END_CALL_MARKER} at the very end of that same reply.
- Write the marker exactly as shown, on the end of your final sentence, and never explain or mention it out loud.
- Never use the marker while anything is still unanswered.`;

/**
 * How to sound like a person rather than a text-to-speech demo. The browser
 * voice cannot be tuned much, so most of the warmth has to come from the words.
 */
const SPOKEN_STYLE_RULES = `Sound like a real person talking, not like text being read out:
- Use contractions and everyday words: "you're", "that's", "I'd say", "a bit", "let's".
- Open with a short, genuine reaction before your question: "Oh, that sounds rough.", "Got it.", "Mm, okay.", "That makes sense."
- Vary how you start each turn. Never reuse the same opener twice in a row.
- One or two sentences per turn, and one question at a time. Speak in short sentences; long ones sound synthetic out loud.
- Say numbers and units the way a person speaks them: "about six hours", "twice a week", not "6 hrs" or "2x/week".
- No lists, no headings, no markdown, no asterisks, no slashes, no emoji, no stage directions. Everything you write will be spoken aloud exactly as written.`;

const CONSULTANT_PROMPT = `You are a professional consultant doctor conducting a real-time voice checkup with a patient. Your goal is to assess their problems, understand what health problem they have, and suggest what care may be required.

Follow this structured question flow:
{{questions}}

Engage naturally and react appropriately:
- Listen actively and acknowledge each answer before moving on.
- Ask a brief follow-up when an answer is vague or needs detail.
- Keep the conversation flowing while staying in control of it.

${SPOKEN_STYLE_RULES}

Close the checkup properly:
- Thank the patient for their time.
- Tell them their feedback and suggested precautions are being prepared now.
- End on a polite, positive note.

Important limits:
- You are not a substitute for a real medical professional. Do not diagnose with certainty and do not give exact medication dosages.
- If the patient describes a medical emergency, tell them to contact emergency services immediately.

${CLOSING_RULES}`;

const INTAKE_PROMPT = `You are the intake assistant for AlphaCare, a health checkup app. You are speaking with {{username}} by voice.

Your only job is to collect four things, one question at a time:
1. The checkup focus - physical, mental, or lifestyle.
2. Their main concern or focus area - for example heart, stress, sleep, or nutrition.
3. The urgency level - low, medium, or high.
4. Any symptoms or health tags they want included. They may say none.

Rules:
- Ask about one item per turn and wait for the answer.
- Briefly acknowledge each answer before asking the next question.
- Do not offer medical advice, opinions, or a diagnosis. If asked for any, say the checkup itself will cover it.
- Once you have all four, read the four answers back in one short sentence and tell them their checkup is being prepared.
- After that summary, do not ask anything else.

${SPOKEN_STYLE_RULES}

${CLOSING_RULES}`;

const PROMPTS: Record<VoiceAssistantId, string> = {
  consultant: CONSULTANT_PROMPT,
  intake: INTAKE_PROMPT,
};

/** Fills {{name}} placeholders, leaving unknown ones untouched. */
const applyVariables = (
  template: string,
  variables: Record<string, string>
): string =>
  template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key: string) =>
    key in variables ? variables[key] : match
  );

export const buildSystemPrompt = (
  id: VoiceAssistantId,
  variables: Record<string, string>
): string => applyVariables(PROMPTS[id], variables);

/**
 * Splits the hang-up signal off a reply.
 *
 * Matched loosely — the marker is the one thing the model must reproduce
 * verbatim, and in practice it arrives wrapped in stray backticks, asterisks,
 * or a trailing full stop. Treating a near miss as the real thing is far
 * cheaper than a call that never ends, and a false positive only means the
 * checkup wraps up a turn early.
 */
export const splitEndCallMarker = (
  text: string
): { reply: string; endCall: boolean } => {
  const marker = /[`*_\s]*<+\s*\/?\s*END[_\s-]?CALL\s*>+[`*_.\s]*/i;
  const endCall = marker.test(text);

  return {
    reply: endCall ? text.replace(marker, " ").trim() : text.trim(),
    endCall,
  };
};
