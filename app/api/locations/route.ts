import { assertSameOrigin } from "@/lib/auth";
import { query } from "@/lib/db";
import { apiError, json, readJson, requireAdmin } from "@/lib/http";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin(request);
    const body = await readJson(request);
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    if (name.length < 2) return json({ error: "Введите название локации" }, 400);

    const result = await query<{ id: number; name: string; description: string }>(
      `INSERT INTO locations (name, description) VALUES ($1, $2)
       RETURNING id, name, description`,
      [name, description],
    );
    return json({ location: result.rows[0] }, 201);
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin(request);
    const body = await readJson(request);
    const id = Number(body.id);
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    if (!Number.isInteger(id) || name.length < 2) return json({ error: "Проверьте данные" }, 400);
    const result = await query(
      "UPDATE locations SET name = $1, description = $2 WHERE id = $3 AND active = TRUE",
      [name, description, id],
    );
    if (result.rowCount === 0) return json({ error: "Локация не найдена" }, 404);
    return json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin(request);
    const body = await readJson(request);
    const id = Number(body.id);
    if (!Number.isInteger(id)) return json({ error: "Некорректная локация" }, 400);
    const result = await query("UPDATE locations SET active = FALSE WHERE id = $1 AND active = TRUE", [id]);
    if (result.rowCount === 0) return json({ error: "Локация не найдена" }, 404);
    return json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
