"use server";

import { google } from "@ai-sdk/google";
import { generateObject } from "ai";

import { feedbackSchema } from "@/constants";
import { db } from "@/firebase/admin";
import { GEMINI_MODEL } from "@/lib/gemini";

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

export async function createFeedback(params: CreateFeedbackParams) {
  const { interviewId, userId, transcript, feedbackId } = params;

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
    } = await generateObject({
      model: google(GEMINI_MODEL, {
        structuredOutputs: false,
      }),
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
    });

    const feedbackData = {
      interviewId,
      userId,
      totalScore,
      categoryScores,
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
    console.log("Error Saving Feedback", error);

    return {
      success: false,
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
