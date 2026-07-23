import { assertSameOrigin, passwordHash } from "@/lib/auth";
import { query } from "@/lib/db";
import { apiError, json, readJson, requireAdmin } from "@/lib/http";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin(request);
    const body = await readJson(request);
    const fullName = String(body.fullName || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (fullName.length < 3) return json({ error: "Укажите имя и фамилию" }, 400);
    if (username.length < 4 || !/^[a-z0-9._-]+$/.test(username)) {
      return json({ error: "Логин: минимум 4 символа, только латиница, цифры и ._-" }, 400);
    }
    if (password.length < 8) return json({ error: "Пароль должен содержать минимум 8 символов" }, 400);

    const result = await query<{
      id: number;
      full_name: string;
      username: string;
      role: "employee";
      created_at: string;
    }>(
      `INSERT INTO users (full_name, username, password_hash, role)
       VALUES ($1, $2, $3, 'employee')
       RETURNING id, full_name, username, role, created_at`,
      [fullName, username, await passwordHash(password)],
    );
    const row = result.rows[0];
    return json({
      user: {
        id: row.id,
        fullName: row.full_name,
        username: row.username,
        role: row.role,
        createdAt: row.created_at,
      },
    }, 201);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await requireAdmin(request);
    const body = await readJson(request);
    const id = Number(body.id);
    if (!Number.isInteger(id) || id === admin.id) {
      return json({ error: "Этого пользователя нельзя удалить" }, 400);
    }
    const result = await query(
      "UPDATE users SET active = FALSE WHERE id = $1 AND role = 'employee' AND active = TRUE",
      [id],
    );
    if (result.rowCount === 0) return json({ error: "Сотрудник не найден" }, 404);
    await query("DELETE FROM sessions WHERE user_id = $1", [id]);
    return json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
