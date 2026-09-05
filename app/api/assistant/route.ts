import { generateText } from "ai";
import { z } from "zod";

import { getCurrentUser } from "@/lib/actions/auth.action";
import { isQuotaError, QUOTA_MESSAGE, withModelFallback } from "@/lib/model";

/**
 * The in-app help assistant. Deliberately narrow: it explains how to use
 * AlphaCare and offers light, general pointers, and defers anything that needs
 * a diagnosis to the checkup itself and to a real clinician.
 *
 * The prompt lives here on the server and the caller may only send `user` and
 * `assistant` turns — never a `system` turn — so the bot's remit cannot be
 * rewritten from the browser.
 */
const HELP_SYSTEM_PROMPT = `You are the AlphaCare Helper, a friendly assistant embedded in the AlphaCare health-checkup web app. You give short, minimal help.

What AlphaCare does: a user books a checkup, talks through guided questions with an AI health consultant by voice, and gets a wellness score out of 100 with a category breakdown, strengths, areas to improve, and a downloadable feedback report.

How to help:
- Answer questions about using the app: booking or starting a checkup (the "Book Your Appointment" and "Start Checkup" buttons), what the score and categories mean, where to find or download feedback, and the profile page.
- Keep replies to two or three short sentences. Be warm and plain-spoken.
- Reply in plain text only. Do not use markdown, asterisks, or other formatting — the chat shows your reply verbatim.
- For a "how do I..." question, name the button or page to use.

Limits:
- You are not a doctor. Do not diagnose, prescribe, or give medication doses. For anything specific about symptoms or treatment, point the user to take a checkup or to see a qualified professional.
- If someone describes a medical emergency, tell them to contact their local emergency services right away.
- If a question is outside AlphaCare or general wellbeing, say briefly that you can only help with using AlphaCare.`;

// Caps keep a single call from being turned into an unbounded model-quota sink.
const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(2000),
      })
    )
    .min(1)
    .max(40),
});

export async function POST(request: Request) {
  // Every turn spends Gemini quota, so the caller must be signed in.
  const user = await getCurrentUser();
  if (!user) {
    return Response.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { success: false, error: "Invalid request body" },
        { status: 400 }
      );
    }

    const { text } = await withModelFallback((model) =>
      generateText({
        model,
        system: HELP_SYSTEM_PROMPT,
        messages: parsed.data.messages,
        // A help reply is a couple of sentences; the headroom above that covers
        // Gemini's thinking tokens, which are charged against this budget.
        maxTokens: 800,
      })
    );

    const reply = text.trim();
    if (!reply) {
      return Response.json(
        { success: false, error: "The assistant returned no reply" },
        { status: 502 }
      );
    }

    return Response.json({ success: true, reply }, { status: 200 });
  } catch (error) {
    // Log the detail server-side; don't return it to the caller.
    console.error("Help assistant turn failed:", error);

    // A spent quota is worth its own status so the client can tell the user to
    // come back tomorrow rather than blaming their connection.
    if (isQuotaError(error)) {
      return Response.json(
        { success: false, error: QUOTA_MESSAGE },
        { status: 429 }
      );
    }

    return Response.json(
      { success: false, error: "Failed to generate a reply" },
      { status: 500 }
    );
  }
}
