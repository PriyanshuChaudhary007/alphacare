import { generateText } from "ai";
import { z } from "zod";

import { getCurrentUser } from "@/lib/actions/auth.action";
import { isQuotaError, QUOTA_MESSAGE, withModelFallback } from "@/lib/model";
import { buildSystemPrompt, splitEndCallMarker } from "@/lib/voice/assistants";


// Caps keep a single call from being turned into an unbounded model-quota sink.
const requestSchema = z.object({
  assistantId: z.enum(["consultant", "intake"]),
  variables: z.record(z.string().max(4000)).default({}),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        content: z.string().min(1).max(4000),
      })
    )
    .min(1)
    .max(80),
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

    const { assistantId, variables, messages } = parsed.data;

    const { text } = await withModelFallback((model) =>
      generateText({
        model,
        system: buildSystemPrompt(assistantId, variables),
        messages: messages.map(({ role, content }) => ({ role, content })),
        // Gemini 3.x reasons before answering and charges the thinking tokens
        // against this budget: a measured turn spent ~440 tokens thinking to
        // produce a 40-token reply, and a 300-token cap cut replies off
        // mid-sentence with finishReason MAX_TOKENS. The spoken answer stays
        // short because the system prompt says so, not because of this number.
        maxTokens: 1500,
      })
    );


    // The model marks the end of the conversation inside its last reply; strip
    // the marker so it is never spoken, and pass the signal on to the client.
    const { reply, endCall } = splitEndCallMarker(text);
    if (!reply) {
      return Response.json(
        { success: false, error: "The assistant returned no reply" },
        { status: 502 }
      );
    }

    return Response.json({ success: true, reply, endCall }, { status: 200 });
  } catch (error) {
    // Log the detail server-side; don't return it to the caller.
    console.error("Voice chat turn failed:", error);

    // A spent quota is worth its own status: the client retries a 500 and gives
    // up only after several turns, which spends more of a quota that is already
    // gone and blames the user's connection for it.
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
