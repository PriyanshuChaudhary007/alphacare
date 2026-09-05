"use server";

import { generateObject } from "ai";
import { z } from "zod";

import { db } from "@/firebase/admin";
import { getCurrentUser } from "@/lib/actions/auth.action";
import { isQuotaError, QUOTA_MESSAGE, withModelFallback } from "@/lib/model";


const questionsSchema = z.object({
  questions: z.array(z.string()).min(1).max(10),
});

// What the intake conversation is expected to have established.
const intakeSchema = z.object({
  type: z.string().min(1).describe("Physical, Mental, or Lifestyle"),
  role: z
    .string()
    .min(1)
    .describe("main concern, e.g. Heart, Stress, Sleep, Nutrition"),
  level: z.string().min(1).describe("urgency: Low, Medium, or High"),
  techstack: z
    .string()
    .describe("comma separated symptoms or health tags, empty if none given"),
});

interface CheckupParams {
  type: string;
  role: string;
  level: string;
  techstack: string;
}

const randomAvatarURL = () =>
  `https://api.dicebear.com/7.x/adventurer/svg?seed=${Math.random().toString()}`;

/** Generates the questionnaire for a checkup and stores it for `userId`. */
async function saveCheckup(params: CheckupParams, userId: string) {
  const { type, role, level, techstack } = params;

  const { object } = await withModelFallback((model) =>
    generateObject({
      model,
      schema: questionsSchema,
      prompt: `You are a virtual health consultant for the AlphaCare app.
    Please generate a personalized health checkup questionnaire.
    The checkup focus is: ${type} (e.g., Physical, Mental, Lifestyle).
    The key concern or focus area is: ${role} (e.g., Heart, Stress, Sleep, Nutrition).
    The urgency or priority level is: ${level} (e.g., Low, Medium, High).
    The related symptoms or health tags are: ${techstack || "none provided"}.

    Kindly create a list of 5 important and relevant questions to better understand the patient's condition.
    The questions will be read aloud by a voice assistant, so avoid "/" or "*" or any characters that may disrupt voice rendering.`,
    })
  );


  const doc = await db.collection("interviews").add({
    role,
    type,
    level,
    techstack: techstack
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
    questions: object.questions,
    userId,
    finalized: true,
    coverImage: randomAvatarURL(),
    createdAt: new Date().toISOString(),
  });

  return doc.id;
}

/** Creates a checkup from parameters that are already known. */
export async function createCheckup(params: CheckupParams) {
  const user = await getCurrentUser();
  if (!user) return { success: false, message: "Unauthorized" };

  try {
    const checkupId = await saveCheckup(params, user.id);
    return { success: true, checkupId };
  } catch (error) {
    console.error("Failed to create checkup:", error);
    return {
      success: false,
      message: isQuotaError(error) ? QUOTA_MESSAGE : "Failed to create checkup",
    };
  }
}

/**
 * Turns a finished intake conversation into a checkup. This replaces the hosted
 * Vapi workflow, which used to collect these fields and POST them itself.
 */
export async function createCheckupFromTranscript(transcript: VoiceMessage[]) {
  const user = await getCurrentUser();
  if (!user) return { success: false, message: "Unauthorized" };

  const answered = transcript.filter((message) => message.role === "user");
  if (answered.length === 0) {
    return { success: false, message: "No answers were recorded" };
  }

  try {
    const conversation = transcript
      .map((message) => `${message.role}: ${message.content}`)
      .join("\n");

    const { object } = await withModelFallback((model) =>
      generateObject({
        model,
        schema: intakeSchema,
        prompt: `Below is a voice intake conversation for a health checkup app.
Extract the four checkup parameters the patient gave. Infer the closest sensible
value when an answer is loosely worded, and use "Medium" for urgency if it never
came up. Leave the symptom tags empty if the patient gave none.

${conversation}`,
      })
    );


    const checkupId = await saveCheckup(object, user.id);
    return { success: true, checkupId };
  } catch (error) {
    console.error("Failed to create checkup from transcript:", error);
    return {
      success: false,
      message: isQuotaError(error) ? QUOTA_MESSAGE : "Failed to create checkup",
    };
  }
}
