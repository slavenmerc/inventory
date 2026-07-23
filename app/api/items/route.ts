import { assertSameOrigin } from "@/lib/auth";
import { query, transaction } from "@/lib/db";
import { apiError, json, readJson, requireAdmin, requireUser } from "@/lib/http";

function optionalLocation(value: unknown) {
  if (value === null || value === "" || value === undefined) return null;
  const id = Number(value);
  if (!Number.isInteger(id)) throw new Error("INVALID_LOCATION");
  return id;
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin(request);
    const body = await readJson(request);
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const locationId = optionalLocation(body.locationId);
    if (!name) return json({ error: "Введите название предмета" }, 400);

    const result = await query(
      `INSERT INTO items (name, description, location_id)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [name, description, locationId],
    );
    return json({ id: result.rows[0].id }, 201);
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_LOCATION") {
      return json({ error: "Некорректная локация" }, 400);
    }
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireUser(request);
    const body = await readJson(request);
    const id = Number(body.id);
    const locationId = optionalLocation(body.locationId);
    if (!Number.isInteger(id)) return json({ error: "Некорректный предмет" }, 400);

    const moveOnly = Object.keys(body).every((key) => ["id", "locationId"].includes(key));
    if (moveOnly) {
      await moveItem(id, locationId, user.id);
      return json({ ok: true });
    }

    if (user.role === "employee") {
      return json({ error: "Сотрудник может менять только расположение" }, 403);
    }

    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    if (!name) return json({ error: "Введите название предмета" }, 400);

    await transaction(async (client) => {
      const current = await client.query<{ location_id: number | null }>(
        "SELECT location_id FROM items WHERE id = $1 AND active = TRUE FOR UPDATE",
        [id],
      );
      if (!current.rows[0]) throw new Error("ITEM_NOT_FOUND");
      await client.query(
        `UPDATE items
         SET name = $1, description = $2,
             location_id = $3, updated_at = NOW()
         WHERE id = $4`,
        [name, description, locationId, id],
      );
      if (current.rows[0].location_id !== locationId) {
        await client.query(
          `INSERT INTO movements (item_id, from_location_id, to_location_id, moved_by)
           VALUES ($1, $2, $3, $4)`,
          [id, current.rows[0].location_id, locationId, user.id],
        );
      }
    });
    return json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "ITEM_NOT_FOUND") {
      return json({ error: "Предмет не найден" }, 404);
    }
    if (error instanceof Error && error.message === "INVALID_LOCATION") {
      return json({ error: "Некорректная локация" }, 400);
    }
    return apiError(error);
  }
}

async function moveItem(id: number, locationId: number | null, userId: number) {
  await transaction(async (client) => {
    const current = await client.query<{ location_id: number | null }>(
      "SELECT location_id FROM items WHERE id = $1 AND active = TRUE FOR UPDATE",
      [id],
    );
    if (!current.rows[0]) throw new Error("ITEM_NOT_FOUND");
    if (current.rows[0].location_id === locationId) return;
    await client.query(
      "UPDATE items SET location_id = $1, updated_at = NOW() WHERE id = $2",
      [locationId, id],
    );
    await client.query(
      `INSERT INTO movements (item_id, from_location_id, to_location_id, moved_by)
       VALUES ($1, $2, $3, $4)`,
      [id, current.rows[0].location_id, locationId, userId],
    );
  });
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    await requireAdmin(request);
    const body = await readJson(request);
    const id = Number(body.id);
    if (!Number.isInteger(id)) return json({ error: "Некорректный предмет" }, 400);
    const result = await query("UPDATE items SET active = FALSE WHERE id = $1 AND active = TRUE", [id]);
    if (result.rowCount === 0) return json({ error: "Предмет не найден" }, 404);
    return json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
