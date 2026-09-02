import { z } from "zod";

import { getCurrentUser } from "@/lib/actions/auth.action";
import { createCheckup } from "@/lib/actions/checkup.action";

const requestSchema = z.object({
  type: z.string().min(1).max(200),
  role: z.string().min(1).max(200),
  level: z.string().min(1).max(200),
  techstack: z.string().max(500).default(""),
});

export async function POST(request: Request) {
  // Rejected before the body is even parsed: this endpoint writes to Firestore
  // and spends model quota, so it must belong to a signed-in user.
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

    // createCheckup resolves the user from the session cookie, so the caller
    // cannot pick which account the checkup is written to.
    const result = await createCheckup(parsed.data);

    if (!result.success) {
      const unauthorized = result.message === "Unauthorized";
      return Response.json(
        { success: false, error: result.message },
        { status: unauthorized ? 401 : 500 }
      );
    }

    return Response.json(
      { success: true, checkupId: result.checkupId },
      { status: 200 }
    );
  } catch (error) {
    // Log the detail server-side; don't return it to the caller.
    console.error("Error generating checkup questions:", error);
    return Response.json(
      { success: false, error: "Failed to generate checkup questions" },
      { status: 500 }
    );
  }
}
