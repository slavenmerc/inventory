import { assertSameOrigin, passwordHash, verifyCurrentPassword } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { apiError, json, readJson, requireUser } from "@/lib/http";

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser(request);
    const body = await readJson(request);
    const currentPassword = String(body.currentPassword || "");
    const newUsername = String(body.newUsername || "").trim().toLowerCase();
    const newPassword = String(body.newPassword || "");

    if (!(await verifyCurrentPassword(user.id, currentPassword))) {
      return json({ error: "Текущий пароль указан неверно" }, 400);
    }
    if (!newUsername && !newPassword) return json({ error: "Нет изменений" }, 400);
    if (newUsername && newUsername.length < 4) {
      return json({ error: "Логин должен содержать минимум 4 символа" }, 400);
    }
    if (newUsername && !/^[a-z0-9._-]+$/.test(newUsername)) {
      return json({ error: "В логине допустимы латинские буквы, цифры, точка, дефис и подчёркивание" }, 400);
    }
    if (newPassword && newPassword.length < 8) {
      return json({ error: "Пароль должен содержать минимум 8 символов" }, 400);
    }

    await transaction(async (client) => {
      if (newUsername) {
        await client.query("UPDATE users SET username = $1 WHERE id = $2", [newUsername, user.id]);
      }
      if (newPassword) {
        await client.query("UPDATE users SET password_hash = $1 WHERE id = $2", [
          await passwordHash(newPassword),
          user.id,
        ]);
      }
      await client.query("DELETE FROM sessions WHERE user_id = $1", [user.id]);
    });

    return json({ ok: true, relogin: true });
  } catch (error) {
    return apiError(error);
  }
}

export async function GET(request: Request) {
  try {
    return json({ user: await requireUser(request) }, 200, { "Cache-Control": "no-store" });
  } catch (error) {
    return apiError(error);
  }
}
