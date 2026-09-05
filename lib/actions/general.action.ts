"use server";

import { generateObject } from "ai";

import { feedbackSchema, HEALTH_CATEGORIES } from "@/constants";
import { db } from "@/firebase/admin";
import {
  isQuotaError,
  QUOTA_MESSAGE,
  withModelFallback,
} from "@/lib/model";


const clampScore = (score: number): number =>
  Number.isFinite(score) ? Math.min(100, Math.max(0, Math.round(score))) : 0;

/** Letters and digits only, so "Stress and Mental Wellness" matches "Stress & Mental Wellness". */
const categoryKey = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Reconciles the model's scores with the five canonical categories.
 *
 * Always returns exactly five entries in a fixed order, so the feedback page and
 * the PDF render the same breakdown every time. A category the model dropped is
 * kept as an explicit "not covered" row rather than silently vanishing, and one
 * it invented is discarded.
 */
const normalizeCategoryScores = (
  scores: Array<{ name: string; score: number; comment: string }>
): Array<{ name: string; score: number; comment: string }> => {
  const byKey = new Map(scores.map((entry) => [categoryKey(entry.name), entry]));

  return HEALTH_CATEGORIES.map((name) => {
    const match =
      byKey.get(categoryKey(name)) ??
      // Fall back to a partial match ("Sleep" for "Sleep Quality").
      scores.find(
        (entry) =>
          categoryKey(entry.name).includes(categoryKey(name)) ||
          categoryKey(name).includes(categoryKey(entry.name))
      );

    return match
      ? { name, score: clampScore(match.score), comment: match.comment }
      : {
          name,
          score: 0,
          comment: "This area was not covered during the checkup.",
        };
  });
};

//get all interview by searchind for userid
export async function getInterviewsByUserId(
  userId: string
): Promise<Interview[] | null> {
  const interviews = await db
    .collection("interviews")
    .where("userId", "==", userId)
    .orderBy("createdAt", "desc")
    .get();

  return interviews.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as Interview[];
}

//get lastest interview function
export async function getLatestInterviews(
  params: GetLatestInterviewsParams
): Promise<Interview[] | null> {
  const { userId, limit = 20 } = params;

  // Firestore requires the first orderBy to match an inequality filter's field,
  // so `userId != current user` is applied in memory instead of in the query.
  // Over-fetch so filtering out our own interviews still leaves a full page.
  const interviews = await db
    .collection("interviews")
    .where("finalized", "==", true)
    .orderBy("createdAt", "desc")
    .limit(limit * 2)
    .get();

  return interviews.docs
    .map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }))
    .filter((interview) => (interview as Interview).userId !== userId)
    .slice(0, limit) as Interview[];
}

//fetch interview details
export async function getInterviewsById(id: string): Promise<Interview | null> {
  const interview = await db.collection("interviews").doc(id).get();

  if (!interview.exists) return null;

  return {
    id: interview.id,
    ...interview.data(),
  } as Interview;
}

export async function createFeedback(
  params: CreateFeedbackParams
): Promise<CreateFeedbackResult> {
  const { interviewId, userId, transcript, feedbackId } = params;

  if (!interviewId || !userId) {
    console.error("Refusing to save feedback: missing interviewId or userId");
    return { success: false, message: "This checkup could not be identified." };
  }

  // Scoring a conversation the patient never took part in produces confident,
  // invented feedback, which is worse than none at all on a health app.
  if (!transcript.some((line) => line.role === "user" && line.content.trim())) {
    return {
      success: false,
      message: "There was nothing to review — the checkup had no answers in it.",
    };
  }

  try {
    const formattedTranscript = transcript
      .map(
        (sentence: { role: string; content: string }) =>
          `${sentence.role}: ${sentence.content}\n`
      )
      .join("");

    const {
      object: {
        totalScore,
        categoryScores,
        strengths,
        areasForImprovement,
        finalAssessment,
      },
    } = await withModelFallback((model) =>
      generateObject({
        // Native structured output: now that categoryScores is a plain array
        // rather than a tuple, Gemini can enforce the schema itself instead of
        // being asked for JSON in the prompt and hoping it complies. The Groq
        // fallback cannot constrain decoding, so there the schema travels in
        // the prompt and is validated on the way back instead.
        model,
        schema: feedbackSchema,
        prompt: `
        You are an AI health consultant analyzing a virtual health checkup conducted via AlphaCare. Your task is to evaluate the patient's wellness using structured health categories. Be thorough and precise in your evaluation. Do not be overly lenient—highlight any concerns or areas that need attention.

      Transcript:
      ${formattedTranscript}

      Please assess the patient on a scale from 0 to 100 in the following wellness areas. Do not add or remove categories:

      - **Sleep Quality**: Duration, consistency, and restfulness.
      - **Nutritional Balance**: Diet diversity, timing, and nutrient intake.
      - **Stress & Mental Wellness**: Emotional stability, stress triggers, coping ability.
      - **Physical Activity**: Frequency, duration, and type of physical exercises.
      - **Vital Signs & Body Metrics**: General health indicators like weight, BP, etc.

      Also, include:
      - Strengths: Highlight areas where the patient is doing well.
      - Areas for Improvement: Mention habits or patterns that should be addressed.
      - Final Assessment: Give a brief conclusion and suggest general health advice, precautions, and if necessary, mild over-the-counter medications.
      - Use a friendly and professional tone, as if you are a healthcare consultant.
      - Be sure to be professional and polite.
      - Keep all your responses short and simple. Use official language, but be kind and welcoming.
      - This is a voice conversation, so keep your responses short, like in a real conversation. Don't ramble for too long.

        `,
        system:
          "You are a professional AI consultant doctor analyzing a Health checkup. Your task is to evaluate the candidate based on structured categories and give recommended precautions and medicines. Be thorough and detailed in your analysis. Don't be lenient with the candidate. If there are mistakes or areas for improvement, point them out.",
      })
    );

    const feedbackData = {
      interviewId,
      userId,
      totalScore: clampScore(totalScore),
      categoryScores: normalizeCategoryScores(categoryScores),
      strengths,
      areasForImprovement,
      finalAssessment,
      createdAt: new Date().toISOString(),
    };

    // One feedback document per (interview, user): overwrite rather than
    // accumulating a new document every time a checkup is retaken.
    const existing = feedbackId
      ? db.collection("feedback").doc(feedbackId)
      : (
          await db
            .collection("feedback")
            .where("interviewId", "==", interviewId)
            .where("userId", "==", userId)
            .limit(1)
            .get()
        ).docs[0]?.ref;

    const feedbackRef = existing ?? db.collection("feedback").doc();
    await feedbackRef.set(feedbackData);

    return {
      success: true,
      feedbackId: feedbackRef.id,
    };
  } catch (error) {
    // console.error, not console.log: this is the only trace of a checkup whose
    // feedback was lost, and it has to be findable in the deployment logs.
    console.error("Error saving feedback", error);

    return {
      success: false,
      // "Please try again" is wrong advice when the daily quota is spent, and
      // the retry it invites cannot succeed.
      message: isQuotaError(error)
        ? QUOTA_MESSAGE
        : "We could not analyse this checkup. Please try again.",
    };
  }
}

export async function getFeedbackByInterviewId(
  params: GetFeedbackByInterviewIdParams
): Promise<Feedback | null> {
  const { interviewId, userId } = params;

  const feedback = await db
    .collection("feedback")
    .where("interviewId", "==", interviewId)
    .where("userId", "==", userId)
    .limit(1)
    .get();

  if (feedback.empty) return null;
  const feedbackDoc = feedback.docs[0];
  return {
    id: feedbackDoc.id,
    ...feedbackDoc.data(),
  } as Feedback;
}
