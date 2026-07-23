import { assertSameOrigin, deleteCurrentSession, expiredSessionCookie } from "@/lib/auth";
import { apiError, json } from "@/lib/http";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await deleteCurrentSession(request);
    return json(
      { ok: true },
      200,
      { "Set-Cookie": expiredSessionCookie(), "Cache-Control": "no-store" },
    );
  } catch (error) {
    return apiError(error);
  }
}
