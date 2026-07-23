import { assertSameOrigin, authenticate, createSession, sessionCookie } from "@/lib/auth";
import { apiError, json, readJson } from "@/lib/http";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    if (!username || !password) return json({ error: "Введите логин и пароль" }, 400);

    const user = await authenticate(username, password);
    if (!user) return json({ error: "Неверный логин или пароль" }, 401);

    const token = await createSession(user.id);
    return json(
      { user },
      200,
      { "Set-Cookie": sessionCookie(token), "Cache-Control": "no-store" },
    );
  } catch (error) {
    return apiError(error);
  }
}
